<#
.SYNOPSIS
Decides whether a push to main can reuse the approval of its Pull Request CI (ADR 035).

.DESCRIPTION
Runs in the `push` event of the CI workflow. The quality gate on main is reused
only when every condition holds:

- the commit is the merge commit of a Pull Request merged into main;
- the latest completed `pull_request` run of the CI workflow for the final PR
  head succeeded;
- that run uploaded the `ci-tested-tree` artifact for the same Pull Request;
- the tree recorded by that run is identical to the tree of the main commit.

Any missing evidence, divergence or error falls back to the full quality gate.
Writes `reuse=true|false` to GITHUB_OUTPUT and a short report to the job summary.
#>
[CmdletBinding()]
param(
    [string]$Repository = $env:GITHUB_REPOSITORY,
    [string]$Sha = $env:GITHUB_SHA,
    [string]$Workflow = 'ci.yml',
    [string]$ArtifactName = 'ci-tested-tree'
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

function Write-Decision {
    param([bool]$Reuse, [string]$Reason, [string[]]$Details = @())

    $value = if ($Reuse) { 'true' } else { 'false' }
    if ($env:GITHUB_OUTPUT) { "reuse=$value" | Add-Content -LiteralPath $env:GITHUB_OUTPUT }

    $title = if ($Reuse) { 'Aprovação do Pull Request reaproveitada (ADR 035)' } else { 'Quality gate completo (ADR 035)' }
    $lines = @("### $title", '', $Reason) + ($Details | ForEach-Object { "- $_" })
    if ($env:GITHUB_STEP_SUMMARY) { $lines -join "`n" | Add-Content -LiteralPath $env:GITHUB_STEP_SUMMARY }
    Write-Host ($lines -join [Environment]::NewLine)
}

function Invoke-Decision {
    if (-not $Repository -or -not $Sha) { throw 'GITHUB_REPOSITORY e GITHUB_SHA são obrigatórios.' }

    $tree = (git rev-parse "$Sha^{tree}").Trim()

    $pulls = @(gh api "repos/$Repository/commits/$Sha/pulls" | ConvertFrom-Json)
    $pr = $pulls | Where-Object { $_.merged_at -and $_.base.ref -eq 'main' -and $_.merge_commit_sha -eq $Sha } | Select-Object -First 1
    if (-not $pr) {
        Write-Decision $false 'O commit não é o merge de um Pull Request para `main`.' @("commit: $Sha")
        return
    }

    $runs = @(gh run list -R $Repository --workflow $Workflow --event pull_request --branch $pr.head.ref --limit 30 `
            --json databaseId,headSha,status,conclusion,url | ConvertFrom-Json)
    $run = $runs | Where-Object { $_.headSha -eq $pr.head.sha -and $_.status -eq 'completed' } | Select-Object -First 1
    if (-not $run -or $run.conclusion -ne 'success') {
        Write-Decision $false "Sem execução ``pull_request`` aprovada para o head final do PR #$($pr.number)." @("head: $($pr.head.sha)")
        return
    }

    $dir = Join-Path ([IO.Path]::GetTempPath()) "chrono-pr-approval-$($run.databaseId)"
    if (Test-Path $dir) { Remove-Item -Recurse -Force $dir }
    try {
        gh run download $run.databaseId -R $Repository -n $ArtifactName -D $dir 2>&1 | Out-Null
    } catch {
        Write-Decision $false "A execução do PR #$($pr.number) não tem o artefato ``$ArtifactName`` (ausente ou expirado)." @("execução: $($run.url)")
        return
    }

    $record = Get-Content -Raw -LiteralPath (Join-Path $dir 'tested-tree.json') | ConvertFrom-Json
    $details = @(
        "Pull Request: #$($pr.number)",
        "execução do PR: $($run.url)",
        "árvore testada no PR: $($record.tree)",
        "árvore do commit em main: $tree"
    )
    if ([int]$record.pullRequest -ne [int]$pr.number -or $record.headSha -ne $pr.head.sha) {
        Write-Decision $false 'O registro do artefato não corresponde ao head final do Pull Request.' $details
        return
    }
    if ($record.tree -ne $tree) {
        Write-Decision $false 'A árvore do commit em `main` difere da testada no Pull Request.' $details
        return
    }

    Write-Decision $true 'A árvore é idêntica à aprovada no Pull Request; build, testes e E2E não são repetidos. A auditoria npm e o índice documental rodam normalmente.' $details
}

try {
    Invoke-Decision
} catch {
    Write-Decision $false "Não foi possível confirmar a aprovação do Pull Request: $($_.Exception.Message)"
}

# The decision is reported through GITHUB_OUTPUT; a failed lookup must not fail the job.
exit 0
