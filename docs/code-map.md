# Mapa do código

Mapa de conteúdo do código do Chrono Project: onde cada área vive, quais testes,
documentos, ADRs e regras do Claude Code a acompanham. Serve para localizar algo
sem varrer pastas. A arquitetura e as responsabilidades estão em
[`architecture.md`](architecture.md).

## Vocabulário de áreas

A mesma palavra identifica a área em todos os lugares:

| Onde | Forma | Exemplo |
| --- | --- | --- |
| Este mapa | seção `## <área>` | `## data-portability` |
| Cabeçalho de arquivo novo | `@area <área>` | `rg "@area scheduler"` |
| Escopo de commit | `tipo(<área>): resumo` | `refactor(data-portability): split portability into modules` |
| Label do GitHub | `area: <área>` | `area: scheduler` |
| Tag no Obsidian | `#chrono/area/<área>` | `#chrono/area/gantt` |

As labels seguem o formato já descrito em [`github-governance.md`](github-governance.md).
`accessibility` é transversal e não tem seção própria: as regras estão em
[`ux-accessibility.md`](ux-accessibility.md) e a verificação em `npm run qa:ui`.

## Cabeçalho de módulo

Arquivos criados pela modularização (ADR 037) começam com um cabeçalho de uma
linha por campo, em inglês como os demais comentários do código. `@summary` tem
no máximo uma frase; histórico, autoria e data ficam no Git.

```ts
/**
 * @module state/workspace/task-actions
 * @area tasks
 * @summary Task creation, editing, history, and removal use cases.
 */
```

```rust
//! @module portability::import
//! @area data-portability
//! @summary Inspection and staged import of .chronoproject packages.
```

## Arquivos grandes

Arquivos acima de ~400 linhas devem ser localizados com busca e lidos por
intervalo. A ordem de modularização e as regras estão na
[ADR 037](decisions/037-large-file-modularization.md).

| Arquivo | Linhas | Área |
| --- | ---: | --- |
| `src/state/use-workspace.ts` | 1.556 | state |
| `src/features/gantt/TaskGantt.tsx` | 954 | gantt |
| `src-tauri/src/portability/tests.rs` | 720 | data-portability |
| `src-tauri/src/persistence/tests.rs` | 714 | persistence |
| `src-tauri/src/database.rs` | 697 | persistence |
| `src-tauri/src/migration_compatibility.rs` | 670 | persistence |
| `tests/unit/app/app-scheduling.test.tsx` | 668 | table |
| `src/app/App.tsx` | 596 | ui |
| `src/features/table/TaskRow.tsx` | 570 | table |
| `src/domain/reporting/project-report-pdf.ts` | 525 | reporting |
| `tests/unit/app/app-gantt.test.tsx` | 506 | gantt |
| `tests/e2e/chronoproject.e2e.test.ts` | 496 | ci |
| `src/features/table/TaskTable.tsx` | 495 | table |
| `src-tauri/src/commands.rs` | 493 | persistence |
| `tests/unit/domain/scheduling.test.ts` | 473 | scheduler |
| `src/features/table/PredecessorCell.tsx` | 470 | table |
| `src-tauri/src/portability/validation.rs` | 446 | data-portability |
| `src/app/styles/50-desktop-frame.css` | 439 | theme |
| `tests/unit/app/support/app-fixtures.tsx` | 405 | state |

Contagem após a modularização de dez/2026 (ADR 037); atualizar quando um
arquivo da lista mudar de tamanho de forma relevante.

## scheduler

- Módulos: `src/domain/scheduling/` (`scheduler`, `graph`, `dependency`,
  `dependency-impact`, `critical-path`, `schedule-edit`, `gantt-edit`, `summary`).
- Testes: `tests/unit/domain/{scheduling,critical-path,dependency-impact,gantt-edit}.test.ts`,
  `tests/performance/workspace.performance.test.ts`.
- Docs: [`scheduling.md`](scheduling.md) · ADR 009, 025, 029.
- Regras Claude Code: `.claude/rules/scheduler.md`.

## calendar

- Módulos: `src/domain/calendars/` (`calendar`, `working-calendar`, `date-only`,
  `official-holidays`), `src/features/projects/CalendarSettings.tsx`.
- Testes: `tests/unit/domain/{calendar,official-holidays}.test.ts`,
  `tests/unit/features/calendar-settings.test.tsx`.
- Docs: [`scheduling.md`](scheduling.md) · ADR 004, 008, 010, 016, 033.
- Regras Claude Code: `.claude/rules/scheduler.md`.

## planning

- Módulos: `src/domain/planning/baseline.ts`, `src/features/planning/`
  (`ProjectBaselineControl`, `CriticalPathControl`).
- Testes: `tests/unit/domain/baseline.test.ts`.
- Docs: [`scheduling.md`](scheduling.md) · ADR 022, 028, 029.
- Regras Claude Code: `.claude/rules/scheduler.md`.

## tasks

- Módulos: `src/domain/tasks/` (`task`, `hierarchy`, `outline-number`,
  `task-save`), `src/domain/shared/validation.ts`.
- Testes: `tests/unit/domain/core.test.ts`.
- Docs: [`data-model.md`](data-model.md) · ADR 003, 028.

## projects

- Módulos: `src/domain/projects/project.ts`, `src/features/projects/`
  (`ProjectSidebar`, `ProjectHeader`, `ProjectActionsMenu`).
- Testes: `tests/unit/domain/core.test.ts`, `tests/unit/app/app-shell.test.tsx`.
- Docs: [`data-model.md`](data-model.md).

## state

- Módulos: `src/state/use-workspace.ts` (`useWorkspace`, `WorkspaceController`), `src/state/workspace-types.ts` (entradas e `WorkspaceController`), `src/state/workspace-helpers.ts` (funções puras).
- Testes: `tests/unit/app/app-*.test.tsx` (fixtures em `tests/unit/app/support/`), `tests/e2e/chronoproject.application.e2e.test.tsx`,
  `tests/fixtures/memory-workspace-repository.ts`.
- Docs: [`architecture.md`](architecture.md).
- Regras Claude Code: `.claude/rules/state.md`.

## persistence

- Módulos: `src-tauri/src/` (`persistence/` com `records`, `workspace`, `projects`, `tasks`, `baselines`, `reuse` e `gantt_history`, `database`, `commands`,
  `migration_compatibility`, `development_root`, `lib`),
  `src-tauri/migrations/`, `src/repositories/`.
- Testes: módulos `#[cfg(test)]` de cada arquivo Rust, em `src-tauri/src/<módulo>/tests.rs` para `persistence` e `migration_compatibility` (`npm run test:e2e:native`).
- Docs: [`data-model.md`](data-model.md) · ADR 002, 005, 011, 012, 026.
- Regras Claude Code: `.claude/rules/database.md`, `.claude/rules/rust.md`.

## data-portability

- Módulos: `src-tauri/src/portability/` (`mod.rs` com a API pública e os limites, `types`, `export`, `import`, `backup`, `validation`, `remap`, `io`), `src/features/import-export/`
  (`PortabilityPanel`, `safe-filename`).
- Testes: `src-tauri/src/portability/tests.rs`, jornada E2E de aplicação.
- Docs: [`import-export.md`](import-export.md) · ADR 015.
- Regras Claude Code: `.claude/rules/import-export.md`.

## reuse

- Módulos: `src/domain/duplication/reuse.ts`, `src/domain/templates/template.ts`,
  `src/features/templates/TemplateLibrary.tsx`.
- Testes: `tests/unit/domain/reuse.test.ts`.
- Docs: [`reuse.md`](reuse.md) · ADR 014.
- Regras Claude Code: `.claude/rules/reuse.md`.

## reporting

- Módulos: `src/domain/reporting/` (`project-report`, `project-report-pdf`,
  `project-report-gantt-svg`), `src/features/reporting/ProjectPdfExport.tsx`.
- Testes: `tests/unit/domain/project-report.test.ts`.
- Docs: [`pdf-reports.md`](pdf-reports.md) · ADR 021.

## views

- Módulos: `src/features/views/` (`ProjectViews`, `TaskFilterBar`,
  `ViewErrorBoundary`, `project-view`, `task-filters`, `scroll-layout`).
- Testes: `tests/unit/features/{views,scroll-layout}.test.ts`,
  `tests/unit/features/ViewErrorBoundary.test.tsx`.
- Docs: [`views.md`](views.md).

## table

- Módulos: `src/features/table/` (contêiner `TaskTable`, `TaskRow`, `PredecessorCell`, `SafeDateInput`, `TableColumnHeader`, `HealthBadge`, `column-widths`, `table-dates`, `row-autosave`, `task-table-types`, `task-row-types`).
- Testes: `tests/unit/app/app-table-editing.test.tsx`, `tests/unit/app/app-scheduling.test.tsx`,
  `tests/unit/app/layout-contract.test.ts`.
- Docs: [`views.md`](views.md).
- Regras Claude Code: `.claude/rules/interface.md`.

## kanban

- Módulos: `src/features/kanban/TaskKanban.tsx`.
- Testes: `tests/unit/app/app-status-and-views.test.tsx`.
- Docs: [`views.md`](views.md).

## gantt

- Módulos: `src/features/gantt/` (`TaskGantt`, `GanttInspector`, `GanttContextMenu`,
  `gantt-config`, `gantt-adapter`),
  `src/domain/history/gantt-history.ts`.
- Testes: `tests/unit/domain/gantt-edit.test.ts`, `tests/unit/app/app-gantt.test.tsx`.
- Docs: [`views.md`](views.md) · ADR 013, 026.

## ui

- Módulos: `src/app/App.tsx`, `src/main.tsx`, `src/components/`,
  `src/features/onboarding/`.
- Testes: `tests/unit/app/{app-shell.test.tsx,layout-contract.test.ts}`,
  `tests/unit/components/`, `tests/unit/features/onboarding.test.ts`,
  `tests/visual/`.
- Docs: [`ux-accessibility.md`](ux-accessibility.md), [`user-guide.md`](user-guide.md).
- Regras Claude Code: `.claude/rules/interface.md`.

## theme

- Módulos: `src/app/App.css` (entrada que importa `src/app/styles/NN-*.css` na ordem da cascata; camadas cronológicas, não reordenar), `src/app/theme-dark.css`,
  `src/app/applied-theme.ts`, `src/app/theme-preference.ts`.
- Testes: `tests/unit/app/theme-preference.test.ts`, `npm run qa:ui`,
  `npm run visual:compare`.
- Docs: [`branding.md`](branding.md) · ADR 024, 034.

## i18n

- Módulos: `src/i18n/language.tsx` (provider, `TranslationKey`), `src/i18n/messages/{pt-BR,en}.ts`.
- Testes: `tests/unit/app/app-shell.test.tsx`, `tests/unit/components/PreferencesMenu.test.tsx`.
- Docs: [`documentation-language-policy.md`](documentation-language-policy.md) · ADR 007, 032.

## updates

- Módulos: `src/domain/updates/release.ts`, `src/features/updates/startup-update-check.ts`.
- Testes: `tests/unit/domain/release.test.ts`,
  `tests/unit/features/{startup-update-check.test.ts,update-check.test.tsx}`.
- Docs: [`release-process.md`](release-process.md) · ADR 018, 020.

## installer

- Módulos: `src-tauri/tauri.conf.json`, `src-tauri/tauri.offline.conf.json`,
  `src-tauri/nsis/`, `packaging/winget/`.
- Docs: [`installation-windows.md`](installation-windows.md), [`winget.md`](winget.md) · ADR 017, 027, 031.

## release

- Módulos: `scripts/` (`Build-Audit.ps1`, `Manage-*.ps1`, `Check-ReleaseCi.ps1`).
- Docs: [`release-process.md`](release-process.md), [`release-runbook.md`](release-runbook.md).

## ci

- Módulos: `.github/workflows/`, `scripts/qa-full.mjs`,
  `scripts/Test-DocumentationIndex.ps1`, `scripts/Find-ReusablePrApproval.ps1`,
  `tests/e2e/`, `tests/visual/`.
- Docs: [`github-governance.md`](github-governance.md), [`webview2-testing.md`](webview2-testing.md) · ADR 019, 035.

## claude-code

- Arquivos: `CLAUDE.md`, `.claude/rules/`, `.claude/agents/`,
  `.claude/hooks/` (`readonly-git.mjs`, `lint-edited.mjs`),
  `.claude/settings.json`.
- Testes: `tests/unit/tooling/claude-code-guards.test.ts`.
- Docs: [`../CLAUDE.md`](../CLAUDE.md),
  [`documentation-guidelines.md`](documentation-guidelines.md) · ADR 036, 037.
