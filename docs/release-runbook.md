# Runbook operacional de release

Este documento é o procedimento obrigatório quando o usuário pedir para
**gerar**, **preparar** ou **publicar** um novo release do Chrono Project. Ele
complementa `AGENTS.md` e `docs/release-process.md`.

## 1. Limites de autorização

- **Gerar/preparar o release** autoriza validações, builds e criação de
  artefatos locais sob o repositório e `.local/distribution/`.
- Criar commit, executar push, criar/mover tag ou publicar GitHub Release exige
  autorização explícita para a ação remota.
- Se o usuário disser também **publique o release**, essa frase autoriza tag e
  GitHub Release somente depois de todos os gates locais e do CI de `main`.
- Nunca fazer force-push, mover tag publicada ou substituir release pública sem
  autorização específica.

## 2. Protocolo obrigatório para etapas demoradas

Toda etapa com duração prevista superior a dois minutos deve seguir este fluxo:

1. explicar qual comando será iniciado e qual artefato ele produzirá;
2. iniciar o comando em sessão persistente, com retorno rápido;
3. informar ao usuário:
   - ID da sessão;
   - comando independente para acompanhar o status;
   - sinal esperado de sucesso;
   - possível prompt interativo, como `Password:`;
4. encerrar o turno e não consultar a sessão repetidamente;
5. aguardar o usuário dizer **pode continuar**, **terminou** ou equivalente;
6. consultar a sessão uma única vez;
7. validar o artefato antes de avançar;
8. em caso de falha, explicar a causa, corrigir somente o necessário e repetir
   o mesmo protocolo.

Comando geral de acompanhamento no Windows:

```powershell
while ($true) {
    Clear-Host

    $releaseProcesses = @(
        Get-CimInstance Win32_Process |
            Where-Object {
                ($_.Name -match '^(cargo|rustc|makensis)\.exe$') -or
                (
                    $_.Name -match '^(node|cmd)\.exe$' -and
                    $_.CommandLine -match (
                        'npm run (check|test|build|tauri)|' +
                        'tauri build|cargo (build|check|test|clippy)|' +
                        'eslint|typescript.*tsc|vitest'
                    )
                )
            } |
            Select-Object ProcessId, Name, CommandLine
    )

    if ($releaseProcesses.Count -eq 0) {
        Write-Host 'PROCESSO FINALIZADO — avise o agente para validar o resultado.' -ForegroundColor Green
        break
    }

    $releaseProcesses | Format-Table -AutoSize -Wrap

    $hasBuildWorker = @(
        $releaseProcesses |
            Where-Object { $_.Name -match '^(cargo|rustc|makensis)\.exe$' }
    ).Count -gt 0

    $hasTauriHost = @(
        $releaseProcesses |
            Where-Object { $_.CommandLine -match 'tauri build' }
    ).Count -gt 0

    if ($hasTauriHost -and -not $hasBuildWorker) {
        Write-Host ''
        Write-Host 'POSSÍVEL ESPERA INTERATIVA (Password:) — avise o agente para consultar a sessão.' -ForegroundColor Cyan
    }

    Write-Host ''
    Write-Host 'Build em andamento. Nova verificação em 30 segundos; use Ctrl+C para sair.' -ForegroundColor Yellow
    Start-Sleep -Seconds 30
}
```

O loop usa uma lista restrita de executáveis e mostra somente gates npm, Cargo,
Rust, Tauri e NSIS relacionados ao release. A restrição pelo nome do processo é
obrigatória: procurar apenas `tsc` na linha de comando produz falsos positivos
em `msSmartScreenProtection`, exibindo processos normais do WebView2 e do
SmartScreen.

Quando nenhum processo for encontrado, o loop limpa a listagem, exibe a mensagem
final e encerra sozinho. Essa mensagem significa apenas que o processo deixou de
executar; sucesso, falha ou prompt de assinatura ainda devem ser confirmados pelo
agente numa única consulta à sessão. O monitor é executado pelo usuário e não
autoriza polling do agente.

O monitor não consegue ler o texto do terminal persistente. Durante um build
Tauri, se o host continuar ativo mas não houver `cargo`, `rustc` ou `makensis`,
ele exibe **POSSÍVEL ESPERA INTERATIVA (Password:)**. A mensagem é uma heurística,
não uma confirmação: o usuário deve avisar o agente, que consultará a sessão uma
única vez e enviará Enter somente quando a chave sem passphrase estiver
confirmada.

Senhas e chaves nunca devem ser enviadas no chat. Se o assinador solicitar
`Password:` e a chave local for sabidamente sem passphrase, enviar apenas Enter.
Caso contrário, abrir o terminal para entrada direta do usuário.

### Decisão baseada no histórico de duração

Registrar no release corrente as durações informadas pelas próprias ferramentas.
Antes de cada comando, usar a mediana recente daquele mesmo gate como referência:

- mediana abaixo de 90 segundos: executar normalmente, com retorno inicial curto;
- mediana entre 90 e 120 segundos: iniciar em sessão persistente e acompanhar
  enquanto houver progresso, interrompendo o turno se permanecer ativa ao
  completar dois minutos;
- mediana acima de 120 segundos, ou etapa sem histórico confiável: iniciar em
  sessão persistente e acompanhar normalmente até completar dois minutos;
  pausar somente se continuar ativa após esse limite ou se houver espera
  interativa confirmada;
- instaladores padrão/offline com cache aquecido podem ser acompanhados até o
  limite de dois minutos; uma espera confirmada em `Password:` deve ser
  comunicada imediatamente. Publicação remota continua sendo executada pelo
  usuário, conforme a seção 11.

O gate `npm run test:e2e` pode ser acompanhado pelo agente até o término quando
o cache estiver aquecido e o histórico recente permanecer abaixo de dois
minutos. Se ultrapassar 120 segundos, ficar sem progresso aparente ou voltar a
durações de vários minutos, aplicar imediatamente o protocolo de sessão
persistente e entregar o monitor ao usuário.

Uma execução rápida não elimina a regra principal: se houver expectativa razoável
de ultrapassar dois minutos, o agente deve pausar. O histórico serve para evitar
pausas desnecessárias em gates comprovadamente curtos, não para acompanhar uma
sessão longa por polling.

As próximas execuções devem registrar também o tempo total de parede do comando,
do início ao código de saída, além dos tempos internos exibidos por Cargo, Vite
ou Vitest. Para instaladores, registrar separadamente build Rust, NSIS, espera
interativa e total. Sem essa medição, não inferir a duração total a partir da
linha `Finished ... profile` do Cargo.

### Referências de duração e acompanhamento

O relatório de cada candidato deve registrar a duração total de todos os gates.
Antes do candidato seguinte, atualizar a tabela abaixo com a **mediana das três
execuções mais recentes** do mesmo gate. A referência orienta o acompanhamento;
nunca substitui o limite máximo de dois minutos.

| Gate | Referência inicial | Conduta |
| --- | ---: | --- |
| `npm ci` | 10 s | executar normalmente; confirmar o lockfile instalado. |
| `npm run check` | 30 s | executar normalmente; registrar a contagem de testes. |
| `npm run test:e2e` | 40 s | executar normalmente com cache aquecido. |
| `npm run test:performance` | 1 s | executar normalmente. |
| `npm audit --audit-level=low` | 2 s | registrar separadamente vulnerabilidades sem correção segura. |
| Cargo fmt | 1 s | executar normalmente. |
| Cargo check/test/Clippy com cache aquecido | até 15 s | executar normalmente; primeiro build de worktree pode ultrapassar dois minutos. |
| Executável sem bundle | 60 s | iniciar em sessão persistente e fazer uma verificação ao terminar. |
| Instalador padrão | 80 s | iniciar em sessão persistente; checar também a assinatura. |
| Instalador offline | acima de 120 s | iniciar em sessão persistente; acompanhar por até dois minutos e só então pausar se ainda estiver ativo. |

Depois de iniciar uma etapa, evitar consultas repetidas: a primeira verificação
deve ocorrer quando o comando terminar, quando o usuário avisar uma espera
interativa ou quando se aproximar de dois minutos. Toda verificação de término
deve confirmar os dois lados abaixo antes de marcar o item como aprovado:

1. **Processo:** não há `cargo`, `rustc`, `makensis` ou host `cmd`/`node` ligado
   ao comando de build.
2. **Resultado:** o arquivo esperado existe, tem versão/tamanho coerentes e,
   quando aplicável, a assinatura `.sig` foi gerada. Em seguida, calcular o
   SHA-256 e copiar o resultado para o staging.

Se o host `cmd`/`node` permanecer ativo sem `cargo`, `rustc` ou `makensis`, não
tratar como término: inspecionar a sessão, pois isso normalmente indica espera
interativa de assinatura. Para uma chave conhecida sem passphrase, usar
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` como string vazia no processo do build em
vez de depender de um Enter encaminhado por pipe.

Pausar o turno do agente não reduz CPU, memória ou I/O consumidos pelo comando
já iniciado. A pausa existe para não manter o agente consultando repetidamente
uma etapa longa; decisões de otimização de recursos devem ser baseadas em cache,
paralelismo e medições do build, não na pausa conversacional.

## 3. Artefatos obrigatórios

Cada release `vX.Y.Z` deve terminar em `.local/distribution/vX.Y.Z/` com:

```text
chrono-project.exe
Chrono-Project-Windows-x64-Setup.exe
Chrono-Project-Windows-x64-Setup.exe.sig
Chrono-Project-Windows-x64-Offline-Setup.exe
Chrono-Project-Windows-x64-Offline-Setup.exe.sig
latest.json
SHA256SUMS.txt
RELEASE_NOTES.md
RELEASE_NOTES.en.md
BUILD_RECORD.json
VERIFY_SIGNATURES.mjs
SIGN_AND_FINALIZE.ps1
PUBLISH_RELEASE.ps1
```

`BUILD_RECORD.json` deve registrar versão, commit, branch, data UTC, versões de
Node/npm/Rust/Cargo/Tauri, tamanho e SHA-256 de cada binário. Nenhuma chave ou
senha pode aparecer nesse arquivo.

## 4. Preparação e inspeção

1. Ler `AGENTS.md`, este runbook, `docs/release-process.md` e
   `docs/releases/next.md`.

2. Em janela reduzida, executar a regressão de rolagem descrita em
   `docs/views.md`: barra horizontal do Gantt visível; cabeçalho do projeto
   rolando até os filtros fixos; e rolagem de Tabela, Kanban e Gantt preservada
   abaixo dos filtros, com os títulos de coluna da Tabela também visíveis. No
   Gantt, repetir antes e depois da rolagem inicial para confirmar que ele ocupa
   a área livre e mantém a barra horizontal.
   Repetir o mesmo na Tabela e confirmar que a transição de altura é suave, os
   títulos de colunas continuam fixos e a barra horizontal permanece acessível.
2. Executar:

   ```powershell
   git status --short
   git branch --show-current
   git log --oneline -n 10
   git remote -v
   ```

3. Confirmar que não há alterações inesperadas. O trabalho do release deve ser
   preparado em branch temática, preferencialmente `release/vX.Y.Z`; a `main`
   protegida recebe mudanças somente por Pull Request.
4. Confirmar a mesma versão em:
   - `package.json`;
   - `package-lock.json`;
   - `src-tauri/Cargo.toml`;
   - pacote `chrono-project` em `src-tauri/Cargo.lock`;
   - `src-tauri/tauri.conf.json`.
5. Verificar, sem exibir conteúdo, a existência de
   `.local/secrets/chronoproject-updater.key`.
6. Criar uma pasta nova `.local/distribution/vX.Y.Z-staging/`. Não sobrescrever
   a pasta final ou artefatos históricos antes de validar integralmente o novo
   conjunto.

## 5. Gates de qualidade

Antes de gerar qualquer artefato, executar o QA completo descrito em
[environment.md](environment.md#qa-completo-antes-do-release):

```powershell
npm ci
npm run qa:full
```

Ele leva mais de dois minutos e segue o protocolo da seção 2. O release só
avança com resultado **APROVADO**. Com **REVISAR VISUAL**, revisar
`visual-review.html`: se todas as mudanças forem esperadas para a versão,
executar `npm run visual:approve` e repetir com `npm run qa:full -- --only=visual`;
qualquer mudança inesperada é regressão e bloqueia o release. Com
**REPROVADO**, corrigir e repetir. Registrar no relatório final o caminho de
`.local/qa/<data>/report.md`. O `qa:full` cobre a regressão de rolagem do item
4.2 nas quatro larguras e nos dois temas; a conferência manual em janela
reduzida continua para o app real.

O `qa:full` já inclui os comandos abaixo; executá-los isoladamente só para
reproduzir ou investigar uma falha:

```powershell
npm ci
npm run check
npm run test:e2e
npm run test:performance
npm audit --audit-level=low
cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo check --manifest-path src-tauri/Cargo.toml --locked --all-targets
cargo test --manifest-path src-tauri/Cargo.toml --locked --all-targets
cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets -- -D warnings
```

Dividir comandos demorados em etapas e aplicar o protocolo da seção 2. Não
marcar um gate como aprovado sem código de saída zero.

## 6. Executável de distribuição

Gerar sem `shared-dev-data`:

```powershell
npm run tauri:build -- --no-bundle
```

Resultado esperado:

```text
src-tauri\target\release\chrono-project.exe
```

Validar versão `X.Y.Z`, tamanho, data, SHA-256 e ausência de processos de build.
Copiar para a pasta de staging. Não confundir com `npm run tauri:build:test`, que
usa o banco do checkout e não pode ser distribuído.

Antes do primeiro release com o identificador `chronoproject`, confirmar que o
backup de uma instalação até a v0.2.2 pode ser restaurado em uma instalação
limpa e que o banco novo foi criado em:

```text
%APPDATA%\chronoproject\chronoproject.sqlite
```

O release não deve conter a feature `shared-dev-data`, importar silenciosamente
`%APPDATA%\io.github.machadojean.chronoproject` nem sobrescrever esse perfil
anterior. A mudança de identificador também exige conferir se o Windows mantém
duas entradas de instalação; se mantiver, documentar a desinstalação da versão
antiga somente depois do backup.

## 7. Instalador padrão

Configurar a chave apenas no processo atual e iniciar:

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY =
  (Resolve-Path '.local\secrets\chronoproject-updater.key').Path
npm run tauri:build:installer
```

Resultado temporário esperado:

```text
src-tauri\target\release\bundle\nsis\Chrono Project_X.Y.Z_x64-setup.exe
src-tauri\target\release\bundle\nsis\Chrono Project_X.Y.Z_x64-setup.exe.sig
```

Copiar imediatamente para o staging com o nome permanente
`Chrono-Project-Windows-x64-Setup.exe` e sua `.sig`, pois o build offline reutiliza
o diretório temporário.

## 8. Instalador offline

Iniciar com acesso de rede quando o Tauri precisar baixar o redistribuível
oficial do WebView2:

```powershell
$env:TAURI_SIGNING_PRIVATE_KEY =
  (Resolve-Path '.local\secrets\chronoproject-updater.key').Path
npm run tauri:build:installer:offline
```

Se ocorrer `os error 10013`, repetir com a permissão de rede apropriada; não
trocar a fonte do download nem desativar a verificação. Copiar o resultado para
`Chrono-Project-Windows-x64-Offline-Setup.exe` e sua `.sig` no staging.

## 9. Finalização local

1. Gerar ou atualizar `RELEASE_NOTES.md` e `RELEASE_NOTES.en.md` a partir das
   notas versionadas. Ambos devem apresentar o mesmo conteúdo factual em
   Português (Brasil) e English, respectivamente. O corpo usado no GitHub
   Release deve ser bilíngue: seção PT-BR seguida da seção English.
2. Gerar `latest.json` com:
   - versão;
   - notas curtas;
   - `pub_date` UTC;
   - assinatura do instalador padrão;
   - URL imutável da tag no repositório `machado-jean/chrono-project`.
3. Gerar `SHA256SUMS.txt` para executável, instaladores, assinaturas, manifesto,
   notas e scripts distribuídos.
4. Gerar `BUILD_RECORD.json`.
5. Gerar scripts específicos da versão:
   - `VERIFY_SIGNATURES.mjs`: valida as duas assinaturas contra a chave pública
     incorporada;
   - `SIGN_AND_FINALIZE.ps1`: assina os dois instaladores, gera `latest.json`,
     hashes e executa a verificação;
   - `PUBLISH_RELEASE.ps1`: suporta `-VerifyOnly`, valida versão, arquivos,
     hashes, assinaturas, Git limpo, commit remoto e CI de `main` antes de criar
     tag/release; depois chama `scripts/Check-ReleaseCi.ps1`.
6. Executar `PUBLISH_RELEASE.ps1 -VerifyOnly`.
6.1. Logo depois da assinatura, preparar a atualização do WinGet no mesmo
   commit do release, conforme [WinGet](winget.md):
   - criar `packaging/winget/manifests/c/ChronoProject/ChronoProject/X.Y.Z/` a
     partir da versão anterior;
   - `InstallerUrl` versionada da tag `vX.Y.Z` e `InstallerSha256` do
     instalador padrão já assinado;
   - `ReleaseNotes` e `ReleaseNotesUrl` nos dois locales e `PrivacyUrl`; não
     incluir `Icons`, reservado a editores verificados (recusado na 0.4.0);
   - `ReleaseDate` com a data prevista da publicação;
   - executar `winget validate --manifest` no diretório da versão.
   O teste com `winget install --manifest` só é possível depois da publicação,
   porque a URL do instalador ainda não existe.
7. Somente depois da aprovação, promover o staging para
   `.local/distribution/vX.Y.Z/` por operação recuperável. Preservar qualquer
   pasta anterior até confirmar o novo conjunto.
8. Depois da promoção e da validação, aplicar a retenção local:

   ```powershell
   npm run releases:status
   npm run releases:clean
   ```

   Preservar os três releases versionados mais recentes. Pastas `-staging` e
   `-new` nunca são removidas por padrão; `-CleanStaging` só pode ser usado após
   confirmar que nenhuma compilação ou finalização está ativa.

## 9.1 Política de espaço local

- preservar os três releases locais versionados mais recentes;
- releases publicados continuam recuperáveis pelo GitHub;
- manter somente `.local/inspection/Chrono-Project-Inspection.exe`, sempre
  substituído pelo build de auditoria mais recente;
- nunca atualizar o executável de inspeção sem recompilar explicitamente com
  `shared-dev-data`;
- manter `src-tauri/target` para aproveitar compilação incremental;
- considerar 30 GiB o limite do cache Cargo;
- depois de atualizar o executável fixo de inspeção, remover automaticamente
  apenas `src-tauri/target/debug/incremental` quando o limite for atingido;
- preservar dependências, builds de release e instaladores durante essa
  limpeza;
- preservar o cache nativo e versionado do Tauri em
  `%LOCALAPPDATA%/tauri/x64/<GUID>/`; o bundler valida a versão indicada pela
  Microsoft e reutiliza o redistribuível existente, baixando novamente somente
  quando o fornecedor publicar outro arquivo;
- não duplicar o redistribuível em `.local/tools/webview2/`: o modo
  `offlineInstaller` não aceita caminho customizado e uma cópia paralela não é
  consultada pelo bundler;
- remover staging somente após promoção e validação do release correspondente.

## 10. Documentação antes da publicação

Em todo release, sem exceção, toda documentação interna e todo conteúdo externo
destinado ao GitHub devem ser revisados e atualizados antes do handoff para
commit e push. Toda documentação versionada deve chegar ao commit final pronta para permanecer
imutável durante a publicação. Release notes não podem conter `PENDENTE`, texto
provisório, hashes ausentes ou campos reservados para preenchimento posterior.
Se uma informação só passa a existir depois da criação da tag ou do GitHub
Release, ela deve ser omitida do documento versionado e registrada nos
artefatos/serviços de publicação, sem exigir novo commit.

A revisão começa obrigatoriamente por [`docs/README.md`](README.md). O agente
deve percorrer todas as linhas do índice, abrir cada documento e classificá-lo
como **Atualizado**, **Revisado sem mudança** ou **Não aplicável**. Não basta
pesquisar somente os arquivos que parecem relacionados ao release. ADRs e notas
históricas podem receber **Não aplicável**, mas precisam ser lidos o suficiente
para confirmar que o release não contradiz suas decisões ou registros.

Depois da leitura integral, executar:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/Test-DocumentationIndex.ps1
```

Para um release, executar também a cobertura bilíngue obrigatória:

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/Test-DocumentationIndex.ps1 -RequireEnglishPairs
```

O handoff fica bloqueado se um documento versionado não estiver catalogado, se
qualquer link interno estiver quebrado, se versões ou ADRs divergirem ou se
alguma entrada não tiver sido revisada. O resultado da auditoria deve informar
o total catalogado, os totais **Atualizado**, **Revisado sem mudança** e **Não
aplicável**, cuja soma deve ser
idêntica ao total do script, além da lista nominal dos arquivos alterados.

Atualizar:

- `docs/README.md`: incluir, mover ou remover entradas quando a coleção mudar;
- `docs/releases/vX.Y.Z.md`: novidades, compatibilidade, instalação, validação,
  tamanhos e hashes;
- `docs/releases/next.md`: marcar somente gates comprovados;
- `docs/environment.md`: versões, comandos e evidências;
- `docs/roadmap.md`: marco e pendências reais;
- `README.md` e documentação funcional quando o comportamento público mudar.
- versões PT-BR e English de toda documentação aplicável, conforme
  `docs/documentation-language-policy.md`.

Executar `git diff --check`. Commit e push somente quando autorizados. Depois do
push, confirmar que a branch local coincide com sua branch remota e abrir o
Pull Request. Somente depois do CI obrigatório e do merge, atualizar a `main` e
confirmar que `HEAD` coincide com `origin/main`. O merge padrão é squash; depois
dele, excluir a branch temática local e remota e executar `git fetch --prune`
antes da verificação final.

Antes de entregar ao usuário as etapas finais, o agente deve atualizar os dois
conjuntos de documentação:

### Documentação interna do repositório

- índice completo `docs/README.md`, percorrido sem itens ignorados;
- contagem de documentos por resultado da auditoria, fechando com o total do
  verificador automático;
- README e documentos funcionais afetados;
- `docs/releases/vX.Y.Z.md`;
- `docs/releases/next.md`;
- `docs/environment.md`;
- `docs/roadmap.md`;
- ADRs e runbooks aplicáveis;
- tamanhos, SHA-256, resultados de testes e pendências reais.

### Conteúdo externo para a tela do GitHub

- `.local/distribution/vX.Y.Z/RELEASE_NOTES.md` e
  `.local/distribution/vX.Y.Z/RELEASE_NOTES.en.md` completos, equivalentes e
  prontos para consulta local; o corpo do GitHub Release deve conter ambas as
  versões, primeiro PT-BR e depois English;
- título sugerido `Chrono Project vX.Y.Z`;
- lista final dos assets públicos;
- observações de instalação, atualização, compatibilidade e limitações;
- links e nomes permanentes dos instaladores;
- `latest.json` apontando para a URL imutável da tag correta.

O conteúdo interno e o externo devem descrever a mesma versão e os mesmos
artefatos. Não entregar release notes genéricas ou desatualizadas.

Antes do handoff para commit/push, pesquisar nas notas e documentos do release:

```powershell
rg -n 'PENDENTE|TODO|TBD|preencher depois|preencher após' docs/releases README.md
```

Qualquer ocorrência relacionada ao release corrente deve ser resolvida ou
removida. Registros históricos não devem ser reescritos apenas por usarem um
formato antigo.

## 11. Publicação remota

As etapas remotas finais pertencem obrigatoriamente ao usuário:

1. revisar as alterações, criar ou usar a branch `release/vX.Y.Z`, executar o
   commit e fazer push dessa branch;
2. abrir o Pull Request para `main`, aguardar `Windows quality gate`, resolver
   todas as conversas e executar o squash merge;
3. excluir a branch temática local e remota;
4. executar `git fetch --prune`, trocar para `main` e atualizá-la exclusivamente
   por fast-forward com `git pull --ff-only origin main`;
5. confirmar que `git status --short --branch` mostra apenas
   `## main...origin/main` e então publicar o release executando o
   `PUBLISH_RELEASE.ps1` preparado pelo agente.

O agente deve parar antes de cada uma delas, fornecer comandos e critérios de
verificação e aguardar a confirmação do usuário. Não executar commit, push,
merge ou o `PUBLISH_RELEASE.ps1` em nome do usuário enquanto esta regra estiver
vigente.

Depois que o usuário confirmar o merge e atualizar a `main`:

1. confirmar que a branch temática não existe local nem remotamente;
2. confirmar que a branch atual é `main`, que `HEAD` coincide com `origin/main`
   e que não há mudanças rastreadas ou não rastreadas;
3. confirmar o CI de `main` do commit exato gerado pelo merge;
4. orientar o usuário a executar `PUBLISH_RELEASE.ps1 -VerifyOnly`;
5. após a validação, orientar o usuário a executar `PUBLISH_RELEASE.ps1`;
6. o script deve aguardar por até cinco minutos o CI do commit aparecer e, se
   estiver `queued` ou `in_progress`, acompanhar a mesma execução com
   `gh run watch --exit-status`; somente `success` libera a publicação;
7. timeout, falha ou cancelamento do CI devem encerrar o script antes da criação
   da tag;
8. o script deve publicar tag `vX.Y.Z` sem movê-la posteriormente;
9. o script deve anexar executáveis, `.sig`, `latest.json` e
   `SHA256SUMS.txt` ao GitHub Release;
10. o script deve usar `RELEASE_NOTES.md` como corpo da release;
11. confirmar que a tag aponta para o mesmo commit aprovado pelo CI de `main`;
12. confirmar que a tag não iniciou uma execução duplicada do workflow `CI` com:

   ```powershell
   .\scripts\Check-ReleaseCi.ps1 -Tag vX.Y.Z
   ```

13. informar a URL do CI de `main` reutilizado e a URL do release;
14. atualizar o WinGet: executar `winget install --manifest <diretório X.Y.Z>
    --silent --force`, confirmar versão, nome e publisher em Aplicativos
    instalados e no `winget list`, e então, com autorização do usuário, abrir o
    Pull Request da versão no `microsoft/winget-pkgs` a partir do fork, com os
    manifests versionados no passo 6.1 da seção 9.

O workflow principal `CI` não deve responder a tags. Se houver automação por tag,
ela deve usar um workflow dedicado de release e não repetir o quality gate.

## 12. Relatório final

Informar:

- versão, tag e commit;
- caminho local e URL pública;
- tamanho e SHA-256 do executável e dos dois instaladores;
- resultado das assinaturas;
- resultado dos gates locais;
- resultado separado do CI de `main` e da tag;
- teste de atualização e preservação de dados;
- pendências que ainda impedem considerar o release validado.
