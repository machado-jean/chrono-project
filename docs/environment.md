# Ambiente de desenvolvimento

Inspeção e bootstrap executados em 26 de agosto de 2026, no Windows 11 Pro x64 25H2, build `26200.9168`. O campo legado `ProductName` do Registro ainda reporta “Windows 10 Pro”; arquitetura e build confirmam o ambiente Windows 11 x64 informado para o projeto.

## Critério de versões

A seleção seguiu a ordem definida em `AGENTS.md`: compatibilidade, estabilidade, manutenção e atualidade.

- Tauri requer Microsoft C++ Build Tools, WebView2, Rust MSVC e Node LTS no Windows ([pré-requisitos oficiais](https://v2.tauri.app/start/prerequisites/)).
- O scaffold foi criado com o utilitário oficial `create-tauri-app` ([guia oficial](https://v2.tauri.app/start/create-project/)).
- Node 26.13.0 é a linha LTS escolhida; foi validado no Windows x64 e é a
  versão reproduzida pelo CI ([releases do Node](https://nodejs.org/en/about/previous-releases), [release 26.13.0](https://nodejs.org/en/blog/release/v26.13.0/)).
- Rust 1.98.0 é stable e foi instalado pelo Rustup oficial com o host MSVC x64 ([anúncio 1.98.0](https://blog.rust-lang.org/2026/08/20/Rust-1.98.0/), [instalação](https://www.rust-lang.org/tools/install)).
- Vite 8.3 é suportado e aceita Node `^20.19 || >=22.12` ([política de releases](https://vite.dev/releases)).
- React 19.3 é a linha estável resolvida no candidato ([versões do React](https://react.dev/versions)).
- TypeScript 6.0.3 permanece compatível com `typescript-eslint` 8.72.0.

## Ferramentas-base

| Ferramenta | Versão validada | Escopo | Situação/origem | Verificação |
| --- | --- | --- | --- | --- |
| Windows | 11 Pro x64 25H2, build 26200.9168 | sistema | existente | Registro `CurrentVersion` |
| Git for Windows | 2.55.0.windows.3 | máquina | existente; não reinstalado | `git --version` |
| Node.js | 26.13.0 LTS x64 | máquina | instalado pelo MSI oficial | `node --version` |
| npm | 11.20.0 | máquina, fornecido pelo Node | instalado com Node; não atualizado separadamente | `npm --version` |
| Rustup | 1.29.0 | usuário | instalador oficial x64 | `rustup --version` |
| Rust | 1.98.0 stable MSVC | usuário | alias `stable` e toolchain exato `1.98.0-x86_64-pc-windows-msvc`, selecionado por `rust-toolchain.toml` | `rustc --version` e `rustup toolchain list -v` |
| Cargo | 1.98.0 | usuário | fornecido pelo toolchain Rust | `cargo --version` |
| Visual Studio Build Tools | 2026 Stable 18.9.2 (`18.9.12120.119`) | máquina | canal oficial Stable | `vswhere` |
| MSVC x64/x86 | toolset 14.51.36231; `cl` 19.51.36256.0 | máquina | workload `Microsoft.VisualStudio.Workload.VCTools` | `vswhere` e versão de `cl.exe` |
| Windows 11 SDK | 10.0.26100.0 | máquina | componente recomendado do workload C++ | `vswhere` e `Windows Kits` |
| WebView2 Runtime | 151.0.4129.107 | máquina | existente; não reinstalado | Registro `EdgeUpdate` |

O Build Tools foi instalado pelo canal Stable oficial, com o workload “Desktop development with C++” e componentes recomendados ([componentes oficiais](https://learn.microsoft.com/en-us/visualstudio/install/workload-component-id-vs-build-tools?view=visualstudio)). O WebView2 existente já atendia ao requisito e foi preservado.

VBSCRIPT é necessário somente para gerar MSI. A Fase 7 escolheu NSIS para a V1,
portanto o recurso não foi habilitado nem alterado.

## Dependências locais principais

| Pacote/componente | Versão resolvida | Licença | Uso |
| --- | --- | --- | --- |
| create-tauri-app | 4.6.2 | MIT/Apache-2.0 | scaffold temporário via npm; não instalado globalmente |
| @tauri-apps/cli | 2.11.4 | MIT/Apache-2.0 | CLI local |
| Tauri (crate) | 2.11.5 | MIT/Apache-2.0 | shell desktop |
| tauri-build | 2.6.3 | MIT/Apache-2.0 | build nativo |
| React / React DOM | 19.3.1 | MIT | apresentação |
| TypeScript | 6.0.3 | Apache-2.0 | linguagem e typecheck |
| Vite | 8.4.4 | MIT | servidor e build frontend |
| @vitejs/plugin-react | 6.3.1 | MIT | integração React/Vite |
| ESLint / typescript-eslint | 10.16.0 / 8.75.0 | MIT | lint estrito e type-aware |
| Vitest | 5.1.2 | MIT | testes TypeScript |
| Tauri SQL plugin | 2.4.0 | MIT/Apache-2.0 | SQLite e migrations |
| SQLx | 0.8.6 | MIT/Apache-2.0 | teste nativo da migration |
| SQLite runtime | 3.46.0 | domínio público | persistência embarcada |
| Tauri Log plugin | 2.9.0 | MIT/Apache-2.0 | logs locais |
| SVAR React Gantt | 2.8.5 | MIT | renderer local do Gantt, carregado sob demanda |
| Catálogo brasileiro interno | — | código autoral | feriados nacionais, estaduais e móveis, calculados localmente sob demanda |
| Tauri Dialog plugin | 2.7.2 | MIT/Apache-2.0 | seletores nativos de exportação/importação |
| Tauri Opener plugin | 2.5.4 | MIT/Apache-2.0 | abertura restrita dos instaladores publicados no navegador padrão |
| Playwright Core | 1.66.0 | Apache-2.0 | diagnóstico CDP local da janela Tauri; sem navegador incorporado |
| pdfmake / @types/pdfmake | 0.3.16 / 0.3.6 | MIT | relatórios PDF locais com tabelas e gráficos vetoriais, carregados sob demanda |
| zip (crate) | 9.4.1 | MIT | leitura e escrita estrita de `.chronoproject` |
| sha2 (crate) | 0.11.0 | MIT/Apache-2.0 | integridade SHA-256 dos pacotes |
| uuid (crate) | 1.29.0 | MIT/Apache-2.0 | remapeamento na importação como cópia |
| chrono (crate) | 0.4.45 | MIT/Apache-2.0 | timestamps e nomes de backup |

O renderer PDF e as fontes Roboto ficam em chunks carregados somente ao gerar
um documento. No build da v0.1.7, eles somam aproximadamente 815 KB compactados
(`pdfmake`: 346 KB; fontes: 469 KB), sem aumentar o custo da abertura inicial.

Versões JavaScript ficam em `package.json`/`package-lock.json`; versões Rust ficam em `Cargo.toml`/`Cargo.lock`. `rust-toolchain.toml` fixa Rust 1.98.0. Não há Tauri CLI, React, TypeScript, Vite ou bibliotecas de teste instalados globalmente.

## Integridade dos instaladores

- Node MSI SHA-256: `28b69132c35ccc033bf8f2a67cd10c9d75ef5822593363309da448f2afff2d8a`, igual ao `SHASUMS256.txt` oficial.
- Rustup SHA-256: `86478e53f769379d7f0ebfa7c9aa97cb76ca92233f79aa2cc0dbee2efaac73c7`, igual ao `.sha256` oficial.
- Bootstrapper do Build Tools: assinatura Authenticode válida da Microsoft Corporation; versão de arquivo 18.9.12120.119.

## Comandos usados

Inspeção:

```powershell
git --version
node --version
npm --version
rustc --version
cargo --version
rustup --version
```

Scaffold e dependências locais:

```powershell
npm create tauri-app@latest . -- --manager npm --template react-ts --identifier io.github.machadojean.chronoproject --tauri-version 2 --force --yes
npm install
npm run tauri add sql
cargo add tauri-plugin-sql --features sqlite
npm run tauri add log
npm install @svar-ui/react-gantt@2.8.1 --save-exact
npm install --save-dev --save-exact playwright-core@1.64.1
npm install --save-exact pdfmake@0.3.12
npm install --save-dev --save-exact @types/pdfmake@0.3.3
cd src-tauri
cargo add tauri-plugin-dialog@2.7.2
cargo add zip@8.6.0 --no-default-features
cargo add sha2@0.11.0
cargo add uuid@1.26.0 --features v4
cargo add chrono@0.4.45 --features clock,std
```

O Gantt foi instalado localmente após avaliação de licença, manutenção,
TypeScript, React, hierarquia, dependências, acessibilidade e bundle. A decisão
e as alternativas estão no [ADR 013](decisions/013-svar-react-gantt.md). A
instalação adicionou 35 pacotes ao lockfile e a auditoria npm não encontrou
vulnerabilidades conhecidas nessa resolução.

O identificador vigente é `chronoproject`. A decisão e o procedimento de
transição estão no [ADR 027](decisions/027-simplified-application-identifier.md).
O identificador anterior, `io.github.machadojean.chronoproject`, permanece
registrado apenas no histórico das versões até 0.2.2.

## Validação local da identidade 0.2.0

Em 24/09/2026, o símbolo aprovado foi salvo em
`src/assets/chrono-mark.png` e usado para regenerar os PNGs, `icon.ico`,
`icon.icns`, `StoreLogo.png` e tiles `Square*Logo.png` do Tauri. Os tamanhos de
32 e 128 px foram inspecionados visualmente.

Depois da atualização da barra lateral, passaram:

```text
npm run check    # ESLint, TypeScript e 140 testes
npm run build    # build Vite de produção
```

Essa evidência não substitui o build Tauri, os instaladores, a assinatura do
updater ou a inspeção do ícone nos pontos de integração do Windows. Esses gates
permanecem pendentes em `docs/releases/next.md`.

O executável de distribuição foi gerado em 24/09/2026, sem a feature
`shared-dev-data`, em `src-tauri/target/release/chrono-project.exe`:

| Versão | Tamanho | SHA-256 |
| --- | ---: | --- |
| `0.2.0` | 21.396.992 bytes | `629EB190F9DF7DCB034AEFBB8DED61476AEAF597AD0003238B7D34F85E6763A8` |

A inspeção manual do executável e a geração dos novos instaladores permanecem
separadas desse registro.

Esse binário `0.2.0` foi produzido apenas para validar o pipeline local e foi
substituído pelo candidato `0.2.1`. Ele não deve ser publicado nem reutilizado
como artefato do novo release.

## Validação local do candidato 0.2.1

Em 25/09/2026, os gates executados para o candidato `0.2.1` produziram as
seguintes durações observadas. Os tempos internos são os informados pelas
ferramentas e servem somente para decidir se uma etapa futura requer pausa; não
são metas de desempenho do produto.

| Gate | Duração observada | Resultado |
| --- | ---: | --- |
| `npm ci` | 8 s | aprovado |
| testes TypeScript/React | 21,10 s | 140 aprovados |
| E2E da aplicação | 2,53 s | 1 aprovado |
| compilação + testes Rust do E2E | 1 min 02 s | 37 aprovados |
| testes de desempenho | 217 ms | 2 aprovados |
| `cargo check --all-targets` | 34,94 s | aprovado |
| `cargo test --all-targets` | 7,48 s | 37 aprovados |
| Clippy com `-D warnings` | 4,54 s | aprovado |
| build Vite | 775 ms | aprovado |
| perfil Rust release do executável | 34,56 s | aprovado |
| perfil Rust release do instalador padrão | 30,50 s | aprovado |
| perfil Rust release do instalador offline | 30,48 s | aprovado |

Executável `0.2.1` copiado para o staging:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.396.992 bytes | `05EB289518C638CA2D310716B255B5D8027A9D966F53A9A12BD2D61A6E8CE1E6` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.296.987 bytes | `B294BA43A141187BF94072E473675A5F390B55F17A144454F8931390008A4516` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 222.269.544 bytes | `99934312DD3CF727661486EDA5DD085818CC550E3223B1A8BFFD9F42127DEB5F` |

As assinaturas dos instaladores padrão e offline foram geradas com sucesso e
possuem 428 bytes cada.

O conjunto foi finalizado em `.local/distribution/v0.2.1/`. A validação
`PUBLISH_RELEASE.ps1 -VerifyOnly` aprovou versão, manifesto, hashes e assinaturas
em 0,74 s. A retenção local preservou `v0.2.1`, `v0.2.0` e `v0.1.8` e removeu
`v0.1.7`, liberando 0,25 GiB; o release removido permanece recuperável no
GitHub.

O instalador padrão `0.2.1` também foi executado manualmente com sucesso no
Windows 11 x64 em 25/09/2026. O usuário confirmou a preservação dos dados da
versão `0.2.0` e a presença correta do novo ícone nos pontos de integração do
Windows verificados.

Os tempos da tabela são durações internas reportadas pelas ferramentas, não o
tempo total de parede de todos os comandos. Em particular, a compilação e os
testes Rust do E2E levaram 1 min 02 s. Nos instaladores, os valores de 30,50 s e
30,48 s representam somente o perfil Rust release; o NSIS e a espera pelo prompt
de assinatura não emitiram uma duração total. Portanto, não há evidência para
afirmar que todos os comandos completos ficaram abaixo de um minuto.

Instalação global:

- Node: MSI oficial x64, instalação por máquina.
- Rust: `rustup-init.exe -y --default-host x86_64-pc-windows-msvc --default-toolchain stable --profile default`.
- Build Tools: bootstrapper Stable com `--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended`.

## Harness visual

Para revisar mudanças de CSS, tema ou layout sem compilar o Rust, o harness em
`tests/visual/` abre a interface React real no Microsoft Edge via
`playwright-core`, com um workspace fictício e determinístico em memória
(`tests/visual/fixture-workspace.ts`) e os comandos Tauri simulados pelo módulo
oficial `@tauri-apps/api/mocks`. Nada desse harness entra no executável.

```powershell
npm run visual:capture -- antes
# ... alteração ...
npm run visual:capture -- depois
npm run visual:compare -- antes depois
```

As capturas ficam em `.local/visual/<rótulo>/` e as diferenças, com pixels
alterados em vermelho, em `.local/visual/diff-<base>-vs-<candidato>/`. A data é
fixada em 15/09/2026, animações e transições são desativadas e o viewport é
1600×1000 em escala 1. Duas execuções seguidas sem alteração produzem capturas
idênticas. A tolerância por canal é 6 e pode ser ajustada com
`VISUAL_TOLERANCE`. Uma cena com até 64 pixels diferentes é marcada como
ruído (`~`) e não reprova, porque a suavização de cantos arredondados, como os
das barras do Gantt SVAR, varia entre capturas; o piso pode ser ajustado com
`VISUAL_NOISE_PIXELS`. O repositório em memória é compartilhado com a jornada
`test:e2e:application` em `tests/fixtures/memory-workspace-repository.ts`. O
parâmetro `?update=available` simula uma versão nova na verificação ao abrir,
usado pelas cenas `15-update-available` e `16-update-available-menu`.
As cenas ficam em `tests/visual/scenes.mjs`, compartilhadas pela captura e pela
auditoria de contraste; `visual:compare` grava `summary.json` e termina com
código 1 quando alguma cena muda.

### Verificações automáticas de interface

Sobre o mesmo harness, dois testes versionados dão resultado de passa/falha:

- `npm run qa:layout` (`tests/visual/layout-check.mjs`): em 947×950,
  1294×800, 1600×1000 e 1920×1000, nos temas claro e escuro, confirma em
  Tabela, Kanban e Gantt os contratos de rolagem de [views.md](views.md) — sem
  rolagem horizontal na página, cabeçalho saindo até os filtros fixos, página
  sem rolar além disso, títulos de coluna sob os filtros, rolagem própria de
  cada view, barra horizontal do Gantt visível e alinhada — e que selecionar uma
  tarefa não desloca a tabela;
- `npm run qa:contrast` (`tests/visual/contrast-check.mjs`): percorre todas as
  cenas nos dois temas e falha com texto abaixo de 4,5:1 (3:1 para texto grande
  ou controle desativado) ou borda presente mas quase invisível (entre 1,02:1 e
  1,3:1), conforme [ux-accessibility.md](ux-accessibility.md).

`npm run qa:ui` executa os dois e roda também no **Windows quality gate**. Os
relatórios JSON ficam em `.local/visual/checks/`.

### QA completo antes do release

`npm run qa:full` (`scripts/qa-full.mjs`) executa, em sequência e sem parar na
primeira falha, todos os gates do CI (auditoria npm, índice de documentação,
lint, typecheck, testes, jornada E2E de aplicação, desempenho, build do
frontend, `cargo fmt`, Clippy e testes Rust com o E2E nativo), as verificações
de interface e a regressão visual: captura todas as cenas nos dois temas e
compara com a referência aprovada neste computador. Leva cerca de 8 a 12
minutos; `--skip=rust,performance` e `--only=layout,contrast` restringem os
grupos.

O relatório fica em `.local/qa/<data>/`: `report.md` com o resultado de cada
etapa e o fim do log das que falharam, `logs/` com a saída completa e
`visual-review.html` com referência, captura atual e diferença lado a lado.
O resultado é **APROVADO** (código 0), **REPROVADO** (1) ou **REVISAR VISUAL** (2,
quando só a aparência mudou). Mudança visual esperada é aprovada com
`npm run visual:approve`, que copia as capturas da última execução para
`.local/visual/approved-light` e `approved-dark`; mudança inesperada é tratada
como regressão. A referência é local e nunca versionada, porque fontes e escala
do Windows alteram pixels entre máquinas. O `qa:full` não substitui a validação
manual no app real: janela nativa, diálogos do Windows, instalador e atualização
continuam fora do harness.

## Observações operacionais

- O host do Codex foi aberto antes das instalações e manteve um `PATH` antigo em alguns subprocessos. O `PATH` persistente do usuário contém `C:\Users\jeanm\.cargo\bin`; abrir um novo terminal elimina essa particularidade.
- `winget` não estava disponível, por isso foram usados diretamente os instaladores oficiais.
- O runtime SQLite é incorporado à aplicação; não foi instalado um SQLite CLI global.
- `.gitattributes` força `LF` em `src-tauri/migrations/*.sql`. O SQLx calcula o
  checksum das migrations byte a byte; sem essa regra, um checkout Windows com
  `core.autocrlf=true` convertia os arquivos para `CRLF` e fazia o CI rejeitar
  uma migration canônica mesmo sem alteração semântica.
- O scaffold oficial removeu `AGENTS.md` ao usar `--force`; o arquivo foi restaurado imediatamente e seu hash voltou a coincidir exatamente com `HEAD`.

## Validação final

Em 08/09/2026, o E2E desktop passou fora do sandbox após isolamento do perfil
WebView2, porta e dados por execução. Nenhuma ferramenta global ou dependência
foi instalada. O build modificado é `debug` com feature `e2e`; instaladores e
executáveis release não foram regenerados. Ver evidências e pendências em
[webview2-testing.md](webview2-testing.md).

## Artefatos da v0.1.5

Gerados em 08/09/2026, sem novas ferramentas globais ou dependências:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 4.979.158 bytes | `F84D2DDDA743E4201C407A552AA776586B5DA07268DB1F12780D0412CC54C59C` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 266.986.020 bytes | `821B80F60367125A9432616FB6E06A0558ED05B0F0296FA65011613A1E7B2EFD` |

As duas assinaturas Minisign do updater foram verificadas contra a chave pública
incorporada. O `latest.json` referencia o instalador padrão pela URL da tag
v0.1.5. Os pacotes continuam sem Authenticode.

```powershell
npm ci
npm run check
npm run test:e2e
npm run test:performance
npm audit --audit-level=low
npm run tauri:build -- --no-bundle
npm run tauri:build:test

cd src-tauri
cargo fmt --all -- --check
cargo check --locked --all-targets
cargo test --locked --all-targets
cargo clippy --locked --all-targets -- -D warnings
```

Durante a investigação da automação da janela, o driver oficial foi instalado
e retirado do perfil global Cargo:

```powershell
cargo install tauri-driver --version 2.0.6 --locked
cargo uninstall tauri-driver
```

O build de distribuição sem feature mantém dados no perfil do usuário. O comando
`npm run tauri:build:test` ativa a feature Cargo `shared-dev-data` e gera, no
mesmo caminho, um executável estritamente local que compartilha
`.local/data/chronoproject.sqlite` com `tauri dev`. Internamente ele usa
`tauri build --no-bundle --features shared-dev-data`, garantindo que o
`beforeBuildCommand` seja executado e que `frontendDist` seja incorporado ao
executável; executar apenas `cargo build` deixaria a janela dependente do
`devUrl` em `localhost`. Cargo features são mecanismo
estável [documentado pelo Rust](https://doc.rust-lang.org/stable/cargo/reference/features.html),
e o [plugin SQL oficial](https://v2.tauri.app/plugin/sql/) resolve por padrão
caminhos relativos contra `AppConfig`; por isso o modo local fornece uma URL
absoluta e deliberada. Os instaladores NSIS foram gerados na Fase 7; a validação
em uma máquina Windows limpa permanece reservada ao Checkpoint E.

Os modos de distribuição e teste escrevem no mesmo
`src-tauri/target/release/chrono-project.exe`; o último build vence. Depois de
reproduzir localmente o passo de distribuição do CI, executar novamente
`npm run tauri:build:test` antes de entregar o executável para auditoria. Isso
troca apenas o destino compilado do banco; não copia, apaga ou mistura os dois
arquivos SQLite.

Em um worktree Git vinculado (por exemplo `.local/worktrees/<nome>`), o modo de
desenvolvimento usa o banco e os backups do checkout principal
(`<checkout principal>/.local/data` e `.local/backups`). Assim
`npm run tauri dev`, `npm run audit:build` e os seeds abrem os mesmos
projetos e tarefas em qualquer worktree. A raiz é lida do arquivo `.git` do
worktree (`gitdir: <principal>/.git/worktrees/<nome>`). Em uma branch que
acrescenta migration, isolar o banco com
`$env:CHRONO_PROJECT_DEV_DATA = "worktree"` antes do comando, para não aplicar
a migration no banco compartilhado antes do merge. Os bancos de E2E continuam
isolados por worktree.

`npm run audit:build` copia esse resultado para um único caminho estável,
`.local/inspection/Chrono-Project-Inspection.exe`, sobrescrevendo a inspeção
anterior. Não criar cópias datadas ou identificadas pela quantidade de tarefas.
O script sempre recompila com `shared-dev-data`; não existe modo de copiar às
cegas o último executável de `target/release`.

A massa local de 205 tarefas pode receber novamente o cronograma artificial
determinístico, sem criar uma segunda base, com:

```powershell
npm run dev:seed-schedule
```

O comando exige exatamente a hierarquia esperada, recusa execução implícita sem
`--apply`, opera em transação e valida a integridade antes de escrever. Ele
preenche 205 cronogramas e recria 119 predecessoras FS com identificadores
determinísticos. O Chrono Project deve permanecer fechado durante a execução.

Os recursos avançados possuem uma massa complementar idempotente em um projeto
separado, sem alterar os demais projetos:

```powershell
npm run dev:seed-advanced-audit
```

Ela recria somente **Auditoria — planejamento avançado** e cobre cinco níveis,
quatro predecessoras na mesma sucessora, predecessora-resumo, lag, tarefas
críticas e quase críticas, tarefa manual, quatro responsáveis e tarefas sem
responsável. O comando valida o SQLite antes e depois e deve ser executado com o
Chrono Project fechado.
Depois de uma mudança de schema, abra a versão nova do aplicativo uma vez antes
do seed. O utilitário recusa bancos antigos em vez de aplicar migrations fora do
fluxo oficial do Tauri.

No fechamento da Fase 5, todos esses gates voltaram a ser executados: lint e
typecheck aprovados, 78 testes TypeScript/React e 23 testes Rust/SQLite
aprovados, build web concluído, Cargo fmt/check e Clippy sem erros, auditoria
npm sem vulnerabilidades conhecidas e release local de teste gerado com o
frontend incorporado. A abertura nativa aplicou a migration 4 ao banco
compartilhado e registrou `database schema 4` no log. Antes da migração foi
criado o backup verificado
`.local/backups/chronoproject-before-schema4-20260829-1018.sqlite`, com o mesmo
SHA-256 da origem (`4ACF477596010BD7D0BA8E23AE2271194BC631609B5C99E782D0DB0BEA1CDDB7`).
Nenhuma ferramenta global, dependência npm ou crate foi instalada ou atualizada
na Fase 5.

Na Fase 6 nenhuma ferramenta global ou dependência npm foi adicionada. Os cinco
crates acima foram instalados somente no `src-tauri`. O plugin de diálogo usa a
API nativa do Windows; `zip` foi fixado na linha estável 8.6 e sem features de
compressão, pois o formato 1 aceita somente entradas `Stored`.

No fechamento da Fase 6, lint, typecheck, build web, Cargo fmt/check, Clippy,
auditoria npm, build Tauri de distribuição e release local de teste foram
aprovados. Passaram 80 testes TypeScript/React e 29 testes Rust/SQLite; seis dos
testes nativos cobrem especificamente portabilidade, integridade, rollback e
restauração. O release de teste foi gerado por último e o log confirmou schema
4 usando `.local/data/chronoproject.sqlite`.

O catálogo brasileiro interno é mantido somente no projeto, sem
instalação global. O chunk do catálogo é carregado quando a prévia de feriados é
solicitada; atribuição e licença estão em `THIRD_PARTY_NOTICES.md`. Foram
aprovados 84 testes TypeScript/React, 29 testes Rust/SQLite, lint, typecheck,
build web, Cargo fmt/check/test/Clippy e auditoria npm sem vulnerabilidades.

## Fase 7 — primeiro checkpoint de hardening e distribuição

Nenhuma ferramenta global foi instalada ou atualizada. O Tauri reutilizou o
toolchain já validado e baixou para seu cache de build o NSIS 3.11 e
`nsis_tauri_utils` 0.5.3 a partir dos repositórios oficiais do projeto Tauri.

Comandos adicionados e validados:

```powershell
npm run test:performance
npm run tauri:build:installer
npm run tauri:build:installer:offline
```

Artefatos locais de 30/08/2026, preservados fora do Git em
`.local/distribution/`:

| Variante | Tamanho | SHA-256 |
| --- | ---: | --- |
| NSIS padrão | 3.916.872 bytes | `C47E1C6233D64BD21C816F7C7D0D8286B69C7AFFF9EB8425479546A643FB1827` |
| NSIS offline | 265.739.077 bytes | `2652669E39C9FA60708895C23FA4E2777C01255473B58B8538426712063C1D6D` |

O pacote offline incorpora o WebView2 redistribuível obtido pela URL oficial da
Microsoft usada pelo Tauri. A diferença de tamanho observada é compatível com a
estratégia documentada no ADR 017.

A combinação recomendada pelo Tauri foi reavaliada em 31/08/2026 com
`@wdio/tauri-service` 1.3.0 e WebdriverIO 9.31.5. A resolução continuou trazendo
15 alertas npm de severidade alta e não foi incorporada. O `tauri-driver` 2.0.6
foi instalado provisoriamente no perfil Cargo durante a investigação e removido
com `cargo uninstall tauri-driver`; nenhuma ferramenta E2E permaneceu global.
Ele não é requisito para compilar, testar, instalar ou executar o produto.

Também foi avaliado `playwright-core` 1.64.1 como cliente CDP. Ele não possui
dependências transitivas, não baixa navegador e manteve `npm audit` limpo. No
WebView2 151 deste host, contudo, a ativação da automação provoca
`HRESULT 0x800700AA` ao criar a janela. O mesmo sintoma está registrado a partir
do WebView2 150 no issue upstream `webdriverio/desktop-mobile#542`; portanto o
harness desktop ficou diagnóstico e fora do gate de release. Nenhum plugin
WDIO, servidor WebDriver ou porta CDP faz parte do binário de produção.

Comandos do fluxo E2E obrigatório:

```powershell
npm run test:e2e
```

O comando executa a jornada React/domínio com repositório isolado e, depois, os
testes Rust reais de SQLite, migrations, transações e portabilidade. O cenário
aprova criação de projeto, cinco tarefas com subtarefa, cadeia A → B → C,
propagação, Tabela/Kanban/Gantt, duplicação, exportação, workspace vazio,
importação e comparação semântica. Ele também é executado pelo CI Windows.

O diagnóstico não bloqueante da janela real é executado com
`npm run test:e2e:desktop`; seus dados ficam isolados em `.local/e2e/`.

O WebView2 Evergreen permanece a estratégia recomendada para produção. O
harness desktop agora isola User Data Folder, porta CDP e dados em cada
execução, aguarda o encerramento dos processos filhos e foi repetido cinco vezes
com sucesso no host. Ele permanece fora do gate até a validação em VM limpa e
duas execuções remotas consecutivas. A matriz e as fontes oficiais estão em
[Diretrizes de validação do WebView2](webview2-testing.md).

Gates atuais: 92 testes TypeScript/React regulares, 1 jornada E2E de aplicação,
2 testes de desempenho e 30 testes Rust/SQLite aprovados; lint, typecheck, build
web, Cargo fmt/check/test/Clippy, build NSIS de produção e auditoria npm sem
vulnerabilidades também aprovados.

A auditoria final de UX e acessibilidade de 01/09/2026 elevou a suíte regular
para 94 testes TypeScript/React. Foram repetidos com sucesso `npm run check`,
`npm run test:e2e`, `npm run test:performance`, Cargo fmt/check/test/Clippy,
`npm audit --audit-level=high` e o build NSIS padrão. A auditoria npm encontrou
zero vulnerabilidades. O executável de teste foi gerado novamente por último
com `npm run tauri:build:test`, portanto
`src-tauri/target/release/chrono-project.exe` continua usando o banco
compartilhado `.local/data/chronoproject.sqlite`.

Após a publicação da `v0.1.0`, `@tauri-apps/plugin-opener` e
`tauri-plugin-opener` 2.5.4 foram adicionados somente ao projeto. A capability
permite os dois links permanentes do GitHub e a CSP permite consulta somente à
API de releases. A validação passou em 92 testes TypeScript/React e a
auditoria npm permaneceu sem vulnerabilidades.

Artefatos da `v0.1.1` gerados em 31/08/2026 e preservados em
`.local/distribution/v0.1.1/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 3.951.599 bytes | `F172B2EE584E2E6B4AF52B671044BA2BA08BA98327AF4879EB3DE5239E134C5C` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 265.777.280 bytes | `58A51FACA3AC7C789CDD29A42EB7B62120BE7ABC57673B674E68793CFCA74E06` |

Os dois arquivos informam versão `0.1.1`, tiveram os hashes novamente
comparados com `SHA256SUMS.txt` e permanecem sem assinatura Authenticode. O
download realizado durante o build offline foi apenas o redistribuível oficial
do WebView2 usado pelo empacotador Tauri; nenhuma ferramenta global foi
instalada ou atualizada.

Artefatos da `v0.1.2` gerados em 01/09/2026 e preservados em
`.local/distribution/v0.1.2/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 3.957.527 bytes | `9AE414D773C083784F2CE8CE7EF93F3D5BD876D9C6F6AD32C7BC7245ED410C7A` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 265.780.006 bytes | `DD8AF202650CE9139062DEA08BE133824168784D2FC95AFBC80C56CB35C61F87` |

Antes da recompilação, o run `33470898672` do GitHub Actions revelou um
bloqueio transitório de arquivo (`os error 32`) na segunda execução consecutiva
da suíte Rust. A publicação atômica do backup passou a tolerar, por tempo
limitado, somente os erros Windows 5 e 32. O workflow também deixou de repetir a
suíte nativa dentro da jornada E2E. O teste de restauração passou cinco vezes
seguidas e o gate equivalente ao CI aprovou 94 testes TypeScript/React, 30
testes Rust/SQLite, 2 testes de desempenho e 1 jornada E2E. Nenhuma ferramenta
global foi instalada ou atualizada.

Para a `v0.1.3`, os plugins oficiais Tauri Updater 2.10.1 e Process 2.3.1 foram
adicionados somente ao projeto, com versões exatas nos manifests e lockfiles.
Nenhuma ferramenta global foi instalada. O updater usa `latest.json` no GitHub
Releases, assinatura Minisign obrigatória e instalação NSIS `passive`.

A chave privada foi gerada em `.local/secrets/chronoproject-updater.key`, área
ignorada pelo Git; seu conteúdo não foi registrado na documentação. A chave
pública está incorporada em `tauri.conf.json`. Antes da publicação, a chave
privada precisa ser copiada para armazenamento seguro e para um GitHub Secret.

Artefatos locais da `v0.1.3` em `.local/distribution/v0.1.3/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 4.977.832 bytes | `AE06B8B1E3A73582C4F391CF7CA2E43679338B93B8C1EB8CC707DDFC98B04AF5` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 266.799.404 bytes | `6E8795451F105B7C94A6FF36A56C951513552B93AA326DE9D6DC3921A32BCA2C` |

Ambos possuem uma assinatura `.sig` do updater, mas continuam sem Authenticode.
O `latest.json` referencia o instalador padrão e incorpora sua assinatura. O CI
usa `--no-sign` para validar o NSIS sem expor segredos; builds de release exigem
`TAURI_SIGNING_PRIVATE_KEY`.

Para a `v0.1.4`, nenhuma ferramenta global ou dependência externa foi
adicionada. Os manifests do frontend, Rust e Tauri foram atualizados em conjunto
para `0.1.4`. Os instaladores foram assinados com a mesma chave permanente do
updater, mantida em `.local/secrets/`.

Artefatos locais da `v0.1.4` em `.local/distribution/v0.1.4/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 4.979.480 bytes | `8082CE2EEACB0F2FCADE7C72B484577DF59D662D48DCB94D3B453C44A89B9E82` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 266.807.341 bytes | `8D5403220DC718DED7F7DC2EBB2C83754605FD8A2802EE688CCA7C7A2FA8C50D` |

Os dois instaladores possuem arquivos `.sig`; `latest.json` referencia o
instalador padrão pelo endereço permanente da última release. O E2E desktop não
iniciou neste host porque o WebView2 retornou `Recurso solicitado em uso` antes
de expor o CDP. O gate regular, 30 testes Rust/SQLite, a jornada E2E da aplicação
e os testes de desempenho foram aprovados; a atualização instalada deve ser
validada novamente na VM limpa.

## Artefatos da v0.1.6

Nenhuma ferramenta global ou dependência externa foi adicionada. Os manifests
do frontend, Rust e Tauri foram atualizados em conjunto para `0.1.6`; o schema
SQLite permanece na versão 4.

Artefatos locais em `.local/distribution/v0.1.6/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 4.980.434 bytes | `3CEAA1CE9B5328F3B5E0B6E558B8360D7FF4C84CA67FEDBC9C103C308DA9C408` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 266.981.897 bytes | `EDE80D7899BB608B0EC3C0CD992CB0451CE97FCE6E4714C34E66DDE5FE33324F` |

Os hashes integrais ficam em `SHA256SUMS.txt`. Os dois instaladores foram
assinados com a chave permanente do updater; `latest.json` referencia a URL
imutável da tag `v0.1.6`. Os pacotes continuam sem Authenticode.

## Artefatos da v0.1.7

A dependência local `pdfmake` 0.3.11 e seus tipos 0.3.3 foram adicionados para
relatórios PDF inteiramente locais. Nenhuma ferramenta global foi instalada ou
atualizada. Os manifests do frontend, Rust e Tauri estão alinhados em `0.1.7`;
o schema SQLite permanece na versão 4.

Artefatos locais em `.local/distribution/v0.1.7/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 5.647.401 bytes | `2A01B69C97785E75C06E0538553CEEEF5B559CC3A89DD7F9777D7C3951C770C7` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 267.645.683 bytes | `72D2F721F4DE9A823E13ABBBD0DA0C1A96A86B4F7DAB5A6F872F6B2765A8FC2C` |

Os dois instaladores e o manifesto do updater foram validados contra a chave
pública incorporada. O script de publicação verifica hashes, assinaturas, CI de
`main` e, após criar a release, aguarda obrigatoriamente o CI da tag `v0.1.7`.

## Artefatos históricos da v0.1.8

Nenhuma ferramenta global ou dependência externa foi adicionada. Os manifests
do frontend, Rust e Tauri estão alinhados em `0.1.8`; a migration
`0005_plan_control.sql` elevou o schema SQLite para 5.

Os instaladores NSIS de produção foram gerados em
`.local/distribution/v0.1.8/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `ProjectFlow-Windows-x64-Setup.exe` | 5.683.264 bytes | `151535872C85A8487978E587C3F2FF25602DDFF9A7561B6F801E3776E9155B22` |
| `ProjectFlow-Windows-x64-Offline-Setup.exe` | 221.190.643 bytes | `899E15B636F7BCC05A4557AE8764C8351295C8BAA05DCE1B94607DBF4D83DB56` |

O pacote padrão usa o WebView2 disponível no Windows. O pacote offline inclui
o bootstrapper oficial necessário para uma instalação sem rede. Ambos foram
gerados com `--no-sign`. A finalização procura a chave privada permanente em
`.local/secrets/chronoproject-updater.key`, diretório ignorado pelo Git, e gera os
arquivos `.sig` e o `latest.json` sem copiar a chave para a distribuição.

Antes da abertura foi preservada uma cópia em
`.local/backups/chronoproject-before-phase8-audit-20260910.sqlite`. O processo
iniciou responsivo e o log confirmou explicitamente a feature de dados
compartilhados; nenhum banco do perfil Windows foi substituído.

Antes de popular o projeto inicial de auditoria de UX, o banco foi preservado em
`.local/backups/chronoproject-before-phase8-ux-seed-20260911.sqlite`. O projeto
foi escrito atomicamente pelas rotinas de persistência do aplicativo, sem SQL
manual. A auditoria final usou uma estrutura completa de 205 tarefas, quatro
níveis, datas e predecessoras. No Gantt real, uma janela de 590 px percorreu o
conteúdo de 8.682 px até `scrollTop` 8.092 e a tarefa `5.4.3.2`.

Validações: 136 testes TypeScript/React, 37 testes Rust/SQLite, 1 jornada E2E em
camadas e 2 testes de desempenho aprovados; lint, typecheck, build web, Cargo
fmt/check/Clippy e auditoria npm aprovados. O harness diagnóstico não obteve a
porta CDP do WebView2 em cinco cenários. Conforme o ADR 019, esse teste continua
não bloqueante; a janela real e sua rolagem integral foram verificadas
separadamente.

## Validação local do candidato 0.2.2

O candidato 0.2.2 foi reproduzido em Windows 11 x64 com Node.js 24.20.0,
npm 11.19.0, Rust/Cargo 1.98.0 e Tauri CLI 2.11.4. `npm audit fix` atualizou
três dependências transitivas; a auditoria final não encontrou vulnerabilidades.
Nenhuma ferramenta global foi instalada ou atualizada.

Tempos observados nesta máquina, usados apenas como referência operacional:

| Gate | Tempo observado |
| --- | ---: |
| `npm ci` | 8,6 s |
| `npm run check` final | 25,9 s |
| jornada E2E da aplicação + testes Rust em cache | 5,7 s |
| testes de desempenho | 1,0 s |
| `cargo check --all-targets` | 6,0 s |
| `cargo test --all-targets` | 8,2 s |
| Clippy com `-D warnings` | 5,1 s |
| auditoria isolada do banco 0.2.1 | 0,8 s |
| build do executável sem bundle | 45,2 s |
| compilação Rust do instalador padrão | 32,9 s |
| compilação Rust do instalador offline | 31,8 s |

O E2E Tauri/WebView2 aprovou cinco cenários reais. A etapa completa ultrapassou
um minuto por incluir preparação e build, embora os testes tenham consumido
18,1 s. Os builds NSIS exigiram somente Enter no prompt da chave sem passphrase.

Artefatos locais validados em `.local/distribution/v0.2.2-staging/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.526.016 bytes | `47946256BDECB1ABC17EBB5F8E8F92771051A9D40DCBE73E6E1A042CDA4EFF0E` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.319.198 bytes | `B20C8370C09713723E689493C8C0CDA42EAE3BFCBDA366EF612D3A31E5A5D9FD` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 222.348.571 bytes | `7C7DFC02CF84A52B805A67306D608FF6655DC10F98B75906FED9E1D7A05CC126` |

As assinaturas, `latest.json`, `BUILD_RECORD.json` e `SHA256SUMS.txt` foram
regenerados e aprovados por `PUBLISH_RELEASE.ps1 -VerifyOnly`. O instalador
padrão atualizou a instalação local em 1,32 s; a aplicação abriu e encerrou com
código 0. Antes da abertura, o banco de 188.416 bytes foi copiado para
`.local/backups/chronoproject-before-v0.2.2-install-20261003-104157.sqlite`.
Depois das migrations, o banco preservado passou a 200.704 bytes.

## Validação local do candidato 0.2.3

O candidato 0.2.3 foi reproduzido em Windows 11 x64 com Node.js 24.20.0,
npm 11.19.0, Rust/Cargo 1.98.0 e Tauri CLI 2.11.4. Nenhuma ferramenta global
foi instalada ou atualizada. `npm audit --audit-level=low` não encontrou
vulnerabilidades.

Foram aprovados 171 testes TypeScript/React, 39 testes Rust, 1 jornada E2E,
2 testes de desempenho, lint, typecheck, Cargo fmt/check/Clippy e as assinaturas
dos dois instaladores. O teste Rust que exige uma base externa v0.2.1 permaneceu
ignorado de forma explícita; a mesma transição já havia sido validada manualmente
com o instalador `0.2.3-alpha.2`.

Tempos observados nesta preparação:

| Etapa | Tempo de processamento |
| --- | ---: |
| `npm ci` | 12,2 s |
| `npm run check` | 26,0 s |
| jornada E2E da aplicação e testes Rust | 27,9 s |
| testes de desempenho | 2,2 s |
| executável sem bundle | 43,6 s |
| compilação Rust do instalador padrão | 48,15 s |
| primeira tentativa offline, encerrada por bloqueio de rede | 33,35 s |
| compilação Rust do instalador offline aprovado | 32,38 s |

Os builds padrão e offline ficaram aguardando o prompt interativo `Password:`
até o envio de Enter para a chave sem passphrase. Essa espera, próxima de uma
hora em cada ocorrência, não correspondeu a uso de CPU nem a compilação. O
primeiro offline falhou com `os error 10013`; a repetição autorizada baixou o
redistribuível oficial e concluiu normalmente.

O Tauri guarda redistribuíveis versionados em
`%LOCALAPPDATA%\tauri\x64\<GUID>\`. O runbook passou a preservar esse cache
nativo. O bundler consulta a versão indicada pela Microsoft e reutiliza o
arquivo existente; somente uma nova versão exige outra transferência.

Artefatos finais em `.local/distribution/v0.2.3-staging/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.540.864 bytes | `DDC3516F836538CB9E57EE7D73B12C5C3387FF040914F6358FE6EE5C034A993C` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.332.597 bytes | `76383BD5BAEBB5360C4A125BE1F0BBF434497B40FC109B6968AE45230B9C988B` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 222.448.020 bytes | `01D34D3BA81056B7AE389D3F9E68FBB35DA997FAFB66E458588B6C20D14D5F5A` |

As duas assinaturas, `latest.json`, `BUILD_RECORD.json` e `SHA256SUMS.txt`
foram validados localmente. A publicação permanece reservada ao usuário depois
do commit, push e CI de `main`.

## Validação local do candidato 0.2.4

O candidato 0.2.4 reutilizou o mesmo toolchain aprovado da v0.2.3: Windows 11
x64, Node.js 24.20.0, npm 11.19.0, Rust/Cargo 1.98.0 e Tauri CLI 2.11.4.
Nenhuma ferramenta global foi instalada ou atualizada.

A auditoria inicial identificou `source-map-js` 1.2.1 como dependência
transitiva vulnerável de Vite/PostCSS e jsdom/css-tree. O lockfile foi atualizado
somente para 1.2.2, `npm ci` foi repetido e `npm audit --audit-level=low`
terminou sem vulnerabilidades conhecidas.

Foram aprovados 173 testes TypeScript/React, 39 testes Rust, 1 jornada E2E,
2 testes de desempenho, lint, typecheck, Cargo fmt/check/Clippy, executável de
distribuição e os instaladores padrão/offline assinados. O teste Rust dependente
de uma base externa v0.2.1 permaneceu ignorado explicitamente.

Tempos totais observados nesta preparação:

| Etapa | Tempo total |
| --- | ---: |
| `npm ci` inicial | 8,71 s |
| `npm ci` após correção do lockfile | 7,51 s |
| `npm run check` final | 47,34 s |
| jornada E2E da aplicação e testes Rust | 12,49 s |
| testes de desempenho | 0,94 s |
| auditoria npm final | 1,54 s |
| Cargo fmt | 0,32 s |
| Cargo check | 9,93 s |
| Cargo test `--all-targets` | 1,86 s |
| Cargo Clippy | 4,85 s |
| executável sem bundle | 43,73 s |
| instalador padrão, NSIS e assinatura | 78,61 s |
| instalador offline, NSIS e assinatura | 155,67 s |

O instalador offline reutilizou o redistribuível WebView2 já presente no cache
nativo do Tauri. Os dois bundles chegaram ao prompt `Password:` e prosseguiram
com Enter, conforme a chave local registrada sem passphrase.

Artefatos promovidos para `.local/distribution/v0.2.4/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.540.864 bytes | `1E2595982A116204000ED8CE5052AA66E70D7FC557929057D2868AA3F11AB1F6` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.332.640 bytes | `9AF24DFD4BA6ABDA97978A2C76EABC09871DF03685794B3C22EB0042579DCB04` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 222.448.397 bytes | `5229DD85CB719A5675B97B09471645F34CD126A1B50EAFBE1C476528A0D8BECD` |

## Validação local do candidato 0.2.5

O candidato 0.2.5 reutilizou o toolchain aprovado: Windows 11 x64, Node.js
24.20.0, npm 11.19.0, Rust/Cargo 1.98.0 e Tauri CLI 2.11.4. Nenhuma ferramenta
global foi instalada ou atualizada.

Foram aprovados 173 testes TypeScript/React, 39 testes Rust, 1 jornada E2E,
2 testes de desempenho, lint, typecheck, Cargo fmt/check/Clippy, build web e
auditoria npm sem vulnerabilidades conhecidas. O teste Rust dependente de uma
base externa v0.2.1 permaneceu explicitamente ignorado.

Tempos totais observados nesta preparação:

| Etapa | Tempo total |
| --- | ---: |
| `npm ci` | 11,33 s |
| `npm run check` | 52,56 s |
| jornada E2E da aplicação e testes Rust | 42,98 s |
| testes de desempenho | 0,92 s |
| auditoria npm final | 1,00 s |
| Cargo fmt | 0,32 s |
| Cargo check | 9,64 s |
| Cargo test `--all-targets` | 8,22 s |
| Cargo Clippy | 4,98 s |
| build web | 4,26 s |
| executável sem bundle | 49,99 s |
| instalador padrão, NSIS e assinatura | 226,32 s |
| primeira tentativa offline, encerrada por bloqueio de rede | 37,05 s |
| instalador offline aprovado, NSIS e assinatura | 1.263,15 s |

O instalador padrão compilou o perfil Rust em 31,40 s e o offline em 30,94 s.
Ambos aguardaram o prompt interativo `Password:` e prosseguiram com Enter para a
chave local sem passphrase. A primeira tentativa offline falhou com `os error
10013`; a repetição autorizada acessou a fonte oficial do WebView2 e concluiu.

Artefatos promovidos para `.local/distribution/v0.2.5/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.544.960 bytes | `803B86F09600BD969CC22841A46D6E6D717AD66D90EC9037E9DFB7EA576722E7` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.337.587 bytes | `506773F13C5A59128635454D11FDA54210A52919440FC802C4A8733A1D2754CA` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 222.449.753 bytes | `0166B4DC1E9C93ACD7CA3199132A203C92E832E2E4912FF06F809DC42CD94215` |

## Validação automatizada do candidato 0.2.6

O candidato 0.2.6 reutiliza o toolchain aprovado: Windows 11 x64, Node.js
24.20.0, npm 11.19.0, Rust/Cargo 1.98.0 e Tauri CLI 2.11.4. Nenhuma ferramenta
global foi instalada ou atualizada.

Em 10 de outubro de 2026 foram aprovados:

- `npm ci`, com 323 pacotes auditados e nenhuma vulnerabilidade;
- `npm run check`, com lint, typecheck e 191 testes TypeScript/React;
- 1 jornada E2E usando o seletor múltiplo de predecessoras;
- 39 testes Rust; o teste que exige uma base v0.2.1 externa permaneceu ignorado;
- 2 testes de desempenho: cadeia de 1.000 tarefas em 31 ms e projeção de 10.000
  tarefas em 6 ms;
- Cargo fmt, check e Clippy com `-D warnings`;
- build web de produção, com 223 módulos transformados.

Os testes que manipulam arquivos temporários foram executados fora do sandbox
restrito do Windows, pois esse isolamento bloqueava operações atômicas de
renomeação com `EPERM`/`os error 5` antes que a lógica fosse exercitada. Fora do
sandbox, todos terminaram com código zero.

A validação manual com dados reais foi aprovada em 10 de outubro de 2026. Ela
cobriu a moldura integrada, menus, predecessoras múltiplas, intervalos por
relação, histórico, filtros, cinco níveis, ações em massa, detalhes, caminho
crítico, Tabela, Kanban, Gantt, persistência, exportação e backup.

Tempos totais observados na finalização do candidato:

| Etapa | Tempo total |
| --- | ---: |
| `npm ci` aprovado | 10,07 s |
| `npm run check` | 64,59 s |
| jornada E2E da aplicação e testes Rust | 32,53 s |
| testes de desempenho | 0,92 s |
| auditoria npm final | 1,04 s |
| Cargo fmt | 0,40 s |
| Cargo check | 15,03 s |
| Cargo test `--all-targets` fora do sandbox | 1,75 s |
| Cargo Clippy | 3,35 s |
| executável de distribuição sem bundle | 59,03 s |
| instalador padrão aprovado, NSIS e assinatura | 67,53 s |
| tentativa offline no sandbox, encerrada por DNS | 48,71 s |
| instalador offline, incluindo espera interativa | 2.621,10 s |
| finalização local e validação criptográfica | 2,63 s |
| `PUBLISH_RELEASE.ps1 -VerifyOnly` no staging | 0,81 s |

O total de 2.621,10 s do instalador offline inclui o período em que o terminal
permaneceu aguardando a confirmação do usuário no prompt `Password:`. Como a
saída do terminal não possui timestamp por linha, esse valor não representa
tempo de CPU nem permite separar com precisão a montagem NSIS da espera. O
monitor confirmou ausência de `cargo`, `rustc` e `makensis` antes de o prompt
ser consultado; Enter concluiu a assinatura da chave local sem passphrase.

O sandbox não enxergou o cache do NSIS 3.11 criado no perfil normal e bloqueou
DNS. A execução autorizada obteve o pacote pela fonte oficial do Tauri. O build
offline resolveu o redistribuível WebView2 pela URL oficial da Microsoft; nenhum
arquivo alternativo ou fonte não oficial foi usado.

Artefatos promovidos para `.local/distribution/v0.2.6/`:

| Arquivo | Tamanho | SHA-256 |
| --- | ---: | --- |
| `chrono-project.exe` | 21.577.216 bytes | `BFA376EFFFFDC1B59CE072B6E080F78D5A69DA0A4DCC8BBDEA5566DCC71CD3C8` |
| `Chrono-Project-Windows-x64-Setup.exe` | 7.355.144 bytes | `F2FD2066617F2D538C45A7CD12211F6D0911A548FE1D7E4C67FD1109F5A3B5A9` |
| `Chrono-Project-Windows-x64-Offline-Setup.exe` | 224.227.093 bytes | `C47CDDE74D73CD5594571E8FCEC286DD188836C715F085A13A8DBDE0479C9DAF` |

O executável de inspeção final com `shared-dev-data` foi substituído no local
fixo `.local/inspection/Chrono-Project-Inspection.exe`. Possui 21.579.776 bytes
e SHA-256 `39D21453896B1CCFA2BDF95CF148174EB33C96A3F0E01464CBDF14626E0E0151`.
Após os builds, o cache Cargo alcançou 30,78 GiB e acionou a política de limpeza
exclusiva dos incrementais de debug. Foram liberados 16,01 GiB; o cache restante
ficou em 14,77 GiB, preservando dependências, release e instaladores.
A retenção local preservou v0.2.6, v0.2.5 e v0.2.4 e removeu somente a cópia
local publicada da v0.2.3, liberando mais 0,23 GiB.

## Validação automatizada do candidato 0.2.7

Em 11 de outubro de 2026, o candidato 0.2.7 reutilizou o toolchain aprovado e
não instalou nem atualizou ferramentas globais.

| Etapa | Resultado | Tempo total |
| --- | --- | ---: |
| `npm ci` | 323 pacotes, 0 vulnerabilidades | 8,2 s |
| `npm run check` | lint, typecheck e 191 testes aprovados | 57,7 s |
| `npm run test:e2e` | 1 jornada E2E e 39 testes Rust; 1 histórico ignorado | 38,9 s |
| `npm run test:performance` | 2 testes aprovados | 0,8 s |
| `npm audit --audit-level=low` | 0 vulnerabilidades | 1,0 s |
| Cargo fmt | aprovado | 0,4 s |
| Cargo check `--all-targets` | aprovado | 11,3 s |
| Cargo test `--all-targets` | 39 aprovados e 1 ignorado | 1,6 s |
| Cargo Clippy com `-D warnings` | aprovado | 6,1 s |
| executável sem bundle | aprovado | 46,7 s |
| instalador padrão, NSIS e assinatura | aprovado | 70,0 s |
| instalador offline, NSIS e assinatura | aprovado | 138,9 s |
| instalação silenciosa | código 0 | 1,3 s |
| desinstalação silenciosa | código 0 | 0,9 s |
| reinstalação silenciosa | código 0 | 0,9 s |

O primeiro teste TypeScript e o primeiro teste Rust que operam arquivos
temporários encontraram somente restrições `EPERM`/`os error 5` do sandbox do
Windows. As mesmas baterias foram repetidas fora desse isolamento e aprovadas.

O instalador padrão foi registrado em escopo de usuário com versão `0.2.7` e
publisher `Jean Machado`. O executável instalado apresentou `ProductVersion`
0.2.7 e `CompanyName` Jean Machado. A desinstalação removeu o diretório do
aplicativo, preservando o banco legado. O backup pré-teste possui 200.704 bytes
e SHA-256 `C60AE652EDFF278D5FC40BA3765B1DC93A7F54FEE3A288B8EA2FFE90DA796491`;
o arquivo original manteve o mesmo hash após o teste.

O build offline reutilizou o runtime WebView2 em cache e não realizou novo
download. Seus 138,9 s ultrapassam o limite operacional de dois minutos; por
isso, builds offline futuros devem ser iniciados já com pausa e acompanhados
pelo monitor documentado no runbook.

A promoção preservou localmente v0.2.7, v0.2.6 e v0.2.5. A cópia local já
publicada da v0.2.4 foi removida pela política de retenção, liberando 0,23 GiB;
seus artefatos permanecem recuperáveis no GitHub.
