<div align="center">
  <img src="src/assets/chrono-mark.png" alt="Marca do Chrono Project" width="150" />
  <h1>Chrono Project</h1>
  <p><strong>Planejamento de projetos desktop, local-first e feito para Windows.</strong></p>
  <p>Tabela, Kanban, Gantt, predecessoras, caminho crítico e dados sob seu controle.</p>
  <p>
    <strong>Português (Brasil)</strong> ·
    <a href="README.en.md">English</a>
  </p>
  <p>
    <a href="https://github.com/machado-jean/chrono-project/releases/latest"><img src="https://img.shields.io/github/v/release/machado-jean/chrono-project?display_name=tag&sort=semver&label=release&color=087f8c" alt="Última versão" /></a>
    <a href="https://github.com/machado-jean/chrono-project/releases"><img src="https://img.shields.io/github/downloads/machado-jean/chrono-project/total?label=downloads&color=087f8c" alt="Total de downloads dos releases no GitHub" /></a>
    <a href="https://github.com/microsoft/winget-pkgs/tree/master/manifests/c/ChronoProject/ChronoProject"><img src="https://img.shields.io/winget/v/ChronoProject.ChronoProject?label=winget&color=087f8c" alt="Versão disponível no WinGet" /></a>
    <a href="https://github.com/machado-jean/chrono-project/actions/workflows/ci.yml"><img src="https://github.com/machado-jean/chrono-project/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
    <img src="https://img.shields.io/badge/Windows-11%20x64-2563eb" alt="Windows 11 x64" />
    <img src="https://img.shields.io/badge/opera%C3%A7%C3%A3o-offline-087a52" alt="Operação offline" />
    <img src="https://img.shields.io/badge/Tauri-2-24c8db" alt="Tauri 2" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-c79221" alt="Licença MIT" /></a>
  </p>
  <p>
    <a href="https://github.com/machado-jean/chrono-project/releases/latest/download/Chrono-Project-Windows-x64-Setup.exe"><strong>Baixar para Windows</strong></a>
    ·
    <a href="https://github.com/machado-jean/chrono-project/releases/latest/download/Chrono-Project-Windows-x64-Offline-Setup.exe">Instalador offline</a>
    ·
    <a href="https://github.com/machado-jean/chrono-project/releases/latest">Notas da versão</a>
    ·
    <a href="#instalação">WinGet</a>
  </p>
</div>

> [!NOTE]
> Chrono Project é um projeto independente de gestão de projetos e não possui
> vínculo com o Project Chrono, plataforma de simulação física.

## O que é

Chrono Project é uma aplicação desktop para planejar projetos sem depender de
contas, servidor remoto ou assinatura. Projetos, tarefas, calendários e backups
permanecem na máquina do usuário. Depois de instalado, o uso normal funciona
integralmente offline.

Foi desenhado para oferecer densidade e produtividade de software desktop sem
virar uma planilha genérica ou um painel SaaS.

## Destaques

| Área | Recursos |
| --- | --- |
| Planejamento | Tarefas, subtarefas, cinco níveis, prioridades, responsáveis, tags, datas, duração e progresso |
| Cronograma | Dependências Término–Início, múltiplas predecessoras, lag, dias úteis, feriados e propagação automática |
| Análise | Plano de referência, desvios, prazo-limite, saúde, caminho crítico, folga e margem da meta |
| Visualizações | Tabela editável, Kanban por status e Gantt hierárquico sincronizados sobre os mesmos dados |
| Idioma | Interface em Português (Brasil) e inglês, com seleção local persistente e sem traduzir os dados do projeto |
| Aparência | Tema claro, escuro ou acompanhando o Windows, em **Preferências** |
| Produtividade | Edição inline, ações em massa, menus de contexto, histórico, `Ctrl+Z` e `Ctrl+Shift+Z` |
| Reutilização | Duplicação de tarefas e projetos, templates de árvores e preservação de relações internas |
| Portabilidade | Exportação `.chronoproject`, importação seletiva, backup verificado e relatórios PDF locais |
| Privacidade | SQLite local, sem telemetria e sem envio automático de dados |

## Instalação

O alvo atual é **Windows 11 x64**.

- **Instalador padrão — recomendado:** usa o WebView2 disponível no Windows e
  baixa o bootstrapper oficial da Microsoft somente quando necessário.
- **Instalador offline:** inclui o redistribuível do WebView2 para instalação sem
  internet.
- **WinGet:** o pacote `ChronoProject.ChronoProject` está no catálogo oficial do
  Gerenciador de Pacotes do Windows. Ele usa o mesmo instalador padrão do GitHub
  Release, com hash verificado pelo WinGet:

```powershell
winget install --id ChronoProject.ChronoProject --exact
winget upgrade --id ChronoProject.ChronoProject --exact
```

O catálogo pode trazer uma versão anterior ao último release enquanto a
atualização aguarda revisão da Microsoft; o badge **winget** acima mostra a
versão disponível.

O aplicativo é instalado para o usuário atual em:

```text
%LOCALAPPDATA%\Chrono Project\
```

Os dados ficam separados do executável:

```text
Banco:   %APPDATA%\chronoproject\chronoproject.sqlite
Backups: %APPDATA%\chronoproject\backups\
Logs:    %LOCALAPPDATA%\chronoproject\logs\
```

Consulte [instalação e manutenção no Windows](docs/installation-windows.md)
antes de atualizar uma instalação antiga ou testar o pacote offline.

## Tecnologia

- Tauri 2 e Rust na integração nativa;
- React e TypeScript estrito na aplicação;
- Vite para desenvolvimento e build;
- SQLite como fonte local de verdade;
- npm com lockfile versionado;
- testes unitários, integração, E2E e desempenho no CI para Windows.

## Desenvolvimento

Pré-requisitos e versões homologadas estão em
[docs/environment.md](docs/environment.md).

```powershell
npm ci
npm run tauri:dev
```

Gates principais:

```powershell
npm run check
npm run test:e2e
npm run test:performance
npm run build

cargo fmt --manifest-path src-tauri/Cargo.toml --all -- --check
cargo check --manifest-path src-tauri/Cargo.toml --locked --all-targets
cargo test --manifest-path src-tauri/Cargo.toml --locked --all-targets
cargo clippy --manifest-path src-tauri/Cargo.toml --locked --all-targets -- -D warnings
```

Os dados de desenvolvimento ficam em `.local/`, que é ignorado pelo Git. O
executável de auditoria usa intencionalmente essa base; builds distribuídos usam
o perfil normal do Windows. Veja o
[ADR 012](docs/decisions/012-shared-development-database.md).

## Documentação

- [Índice completo e gate documental](docs/README.md)
- [Guia do usuário](docs/user-guide.md)
- [Solução de problemas](docs/troubleshooting.md)
- [Roadmap e histórico](docs/roadmap.md)
- [Changelog](CHANGELOG.md)
- [Privacidade](PRIVACY.md)
- [Decisões arquiteturais](docs/decisions/README.md)
- [Arquitetura](docs/architecture.md)
- [Modelo de dados](docs/data-model.md)
- [Scheduler, dependências e calendário](docs/scheduling.md)
- [Tabela, Kanban e Gantt](docs/views.md)
- [Importação, exportação e backup](docs/import-export.md)
- [Relatórios PDF](docs/pdf-reports.md)
- [UX e acessibilidade](docs/ux-accessibility.md)
- [Identidade visual](docs/branding.md)
- [Organização pública do GitHub](docs/github-governance.md)
- [Processo de release](docs/release-process.md)
- [Publicação no WinGet](docs/winget.md)
- [Notas da v0.4.1](docs/releases/v0.4.1.md) · [English release notes](docs/releases/v0.4.1.en.md)
- [Decisões arquiteturais](docs/decisions/)

## Estado do projeto

A versão atual é a
[v0.4.1](https://github.com/machado-jean/chrono-project/releases/tag/v0.4.1).
O pacote `ChronoProject.ChronoProject` foi publicado no catálogo WinGet em 14 de
dezembro de 2026, começando pela 0.2.7
([PR #450697](https://github.com/microsoft/winget-pkgs/pull/450697)), e a 0.4.0
chegou ao catálogo em 16 de dezembro de 2026
([PR #507735](https://github.com/microsoft/winget-pkgs/pull/507735)).
O produto já cobre o fluxo principal de planejamento local. A validação em uma
máquina Windows limpa e totalmente offline continua sendo o principal gate de
distribuição pendente. Os próximos incrementos planejados incluem marcos,
progresso consolidado, visões salvas, edição em massa e interoperabilidade
CSV/XLSX.

## Contribuição e licença

Relatos de problemas e propostas podem ser enviados pelas
[Issues](https://github.com/machado-jean/chrono-project/issues/new/choose), que
possuem formulários próprios para bugs e melhorias. Antes de uma mudança
estrutural, consulte `AGENTS.md` e as decisões em `docs/decisions/`.

Consulte também [como contribuir](.github/CONTRIBUTING.md), o
[código de conduta](.github/CODE_OF_CONDUCT.md), as opções de [suporte](.github/SUPPORT.md), a
[política de privacidade](PRIVACY.md) e a [política de segurança](.github/SECURITY.md).

O Chrono Project é distribuído sob a [licença MIT](LICENSE). Ao contribuir, você
concorda que sua contribuição seja disponibilizada sob a mesma licença.

As atribuições das dependências incorporadas estão em
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
