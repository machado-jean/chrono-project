# Release operational runbook

This is the authoritative procedure for preparing Chrono Project release artefacts. Follow it with [release process](release-process.en.md) and the current `docs/releases/next.md` checklist.

## 1. Authorisation boundaries

The agent may inspect, implement, test, build local candidates, stage, and verify them. Without explicit user authorisation it must not push, force-push, merge, tag, publish a release, delete remote branches, alter GitHub settings, or reveal/copy/commit/publish updater private keys, databases, backups, logs, installers, `.local`, or real exports. Never replace published assets or move published tags. Candidate artefacts are not public releases until rebuilt and verified from exact merged `main` commit.

## 2. Long-running-step protocol

The project agent is Claude Code, which is notified when a background command ends; waiting consumes no tokens (ADR 036). For any step expected to exceed two minutes (or with a recent median of 90 s or more): explain the command and artefact, start it in the background (`run_in_background`), tell the user the expected success signal and any interactive prompt, end the turn without polling or `sleep` loops, read the output once when the completion notice arrives, and validate the artefact before continuing. For CI, run `gh run watch <id> --exit-status` in the background. A background command cannot take keyboard input: for the documented local updater key without passphrase, set `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` to an empty string in the build process; if the key has a passphrase, the signing step runs in the user's own terminal. The PowerShell process monitor is optional, for the user only. Never guess, request, or enter a secret in chat.

Ordinary JS/Rust gates usually take less than two minutes; standard installer often nears a minute; offline installer can exceed two minutes due to NSIS/WebView2 cache and interactive signing. These are references, not stop conditions.

## 3. Required artefacts

For `vX.Y.Z`, staging contains `chrono-project.exe`, standard/offline x64 NSIS installers, both updater signatures, `latest.json`, `SHA256SUMS.txt`, `BUILD_RECORD.json`, and version-aligned PT-BR/English release notes. Standard installer uses existing/bootstrapped WebView2; offline installer supports disconnected official-runtime installation. Neither contains production data.

## 4. Preparation and quality gates

On a clean thematic release branch:

```powershell
git status --short --branch
git branch --show-current
git log --oneline -n 10
npm ci
npm run check
npm run test:e2e
npm run test:performance
npm audit --audit-level=low
```

Then run Cargo fmt/check/test/Clippy with locked targets and, from repository root:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\Test-DocumentationIndex.ps1
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\Test-DocumentationIndex.ps1 -RequireEnglishPairs
git diff --check
```

Before building any artefact, run the full QA described in [environment](environment.en.md#full-qa-before-a-release): `npm ci` then `npm run qa:full`. It takes more than two minutes and follows the long-step protocol. The release only proceeds with **APROVADO** (approved). With **REVISAR VISUAL** (review visuals), review `visual-review.html`: if every change is expected for the version, run `npm run visual:approve` and repeat with `npm run qa:full -- --only=visual`; any unexpected change is a regression and blocks the release. With **REPROVADO** (failed), fix and repeat. Record the `.local/qa/<date>/report.md` path in the final report. `qa:full` already runs the commands above and the narrow-window scroll regression at four widths and both themes; run them individually only to reproduce a failure, and keep the manual narrow-window check in the real app.

Confirm package/Cargo/Tauri versions agree, `.local` is ignored, and no real database/export/key is staged. Do not blind-edit lockfiles, migrations, or checksums to mask failure; preserve evidence, fix narrowly, then rerun gates.

## 5. Build and local finalisation

Build production executable without `shared-dev-data`; `npm run tauri:build:test` and `npm run audit:build` are local audit only and must not be published. Build standard NSIS bundle, preserve native Tauri cache, and confirm executable, installer, updater signature, and SHA-256. Build offline bundle only with official cached/downloaded WebView2 payload; if unavailable, report exact error and request authority before an official download—never substitute third-party payload.

Use project scripts to assemble versioned staging and generate hashes, signatures, manifest, and build record. Verify:

```powershell
.\.local\distribution\vX.Y.Z-staging\PUBLISH_RELEASE.ps1 -VerifyOnly
```

Right after signing, prepare the WinGet update in the same release commit, following [WinGet](winget.en.md): create `packaging/winget/manifests/c/ChronoProject/ChronoProject/X.Y.Z/` from the previous version, with the versioned `InstallerUrl` of tag `vX.Y.Z`, the signed standard installer `InstallerSha256`, `ReleaseNotes` and `ReleaseNotesUrl` in both locales, and `PrivacyUrl`, plus `ReleaseDate` with the planned publication date; do not include `Icons`, which is reserved for verified publishers (rejected for 0.4.0); run `winget validate --manifest`. The `winget install --manifest` test only runs after publication, when the installer URL exists.

It must approve version, manifest, both signatures, hashes, and required files. Report staging path/sizes/SHA-256. Retain prior local releases under documented policy; never delete workspace, source, profiles, real data, secrets, or broad computed paths. Keep latest three local published releases, current candidate, needed caches, and backups whenever possible.

## 6. Documentation before publication

Read [documentation index](README.en.md) and audit every entry as Updated, Reviewed unchanged, or Not applicable. Record counts and named updates. Current release notes must be complete before commit in PT-BR and English: scope, compatibility, installation, limitations, sizes/hashes, and equivalent links. GitHub body presents PT-BR first then English. Historical notes remain immutable unless correcting a specific fact. English-pair command must pass.

## 7. Remote publication

After local approval, user creates coherent commit on `release/vX.Y.Z`, pushes, opens PR to `main`, waits for updated **Windows quality gate**, resolves reviews, and squash-merges. Delete branch only after merge. Then:

```powershell
git fetch --prune
git switch main
git pull --ff-only origin main
git status --short --branch
```

Proceed only with clean `## main...origin/main`. Rebuild and VerifyOnly exact main commit, then user runs versioned publication script. Tag is immutable and points to CI-approved main commit.

## 8. Final report

After authorised publication:

```powershell
.\scripts\Check-ReleaseCi.ps1 -Tag vX.Y.Z
```

Then update WinGet: run `winget install --manifest <X.Y.Z directory> --silent --force`, confirm version, name, and publisher in Installed apps and `winget list`, and, with the user's authorisation, open the version Pull Request in `microsoft/winget-pkgs` from the fork using the versioned manifests.

Report tag, exact commit, reused successful main-CI URL, absence of duplicate tag CI, Release URL, installer names/sizes/hashes, signature verification, update-test result, and remaining clean-VM evidence. A release is not complete if post-publication verification fails.
