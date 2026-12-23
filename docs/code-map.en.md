# Code map

Map of content for the Chrono Project code: where each area lives and which
tests, documents, ADRs, and Claude Code rules go with it. Use it to find
something without scanning folders. Architecture and responsibilities are in
[`architecture.en.md`](architecture.en.md).

## Area vocabulary

The same word identifies the area everywhere:

| Where | Form | Example |
| --- | --- | --- |
| This map | `## <area>` section | `## data-portability` |
| New file header | `@area <area>` | `rg "@area scheduler"` |
| Commit scope | `type(<area>): summary` | `refactor(data-portability): split portability into modules` |
| GitHub label | `area: <area>` | `area: scheduler` |
| Obsidian tag | `#chrono/area/<area>` | `#chrono/area/gantt` |

Labels follow the format already described in [`github-governance.en.md`](github-governance.en.md).
`accessibility` is cross-cutting and has no section of its own: the rules are in
[`ux-accessibility.en.md`](ux-accessibility.en.md) and the check is `npm run qa:ui`.

## Module header

Files created by the modularization (ADR 037) start with a header of one line
per field, in English like the other code comments. `@summary` is at most one
sentence; history, authorship, and dates stay in Git.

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

## Large files

Files above ~400 lines should be located with search and read by range. The
modularization order and rules are in
[ADR 037](decisions/037-large-file-modularization.en.md).

| File | Lines | Area |
| --- | ---: | --- |
| `src/state/use-workspace.ts` | 1,556 | state |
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

Counts after the December 2026 modularization (ADR 037); update when a listed
file changes size significantly.

## scheduler

- Modules: `src/domain/scheduling/` (`scheduler`, `graph`, `dependency`,
  `dependency-impact`, `critical-path`, `schedule-edit`, `gantt-edit`, `summary`).
- Tests: `tests/unit/domain/{scheduling,critical-path,dependency-impact,gantt-edit}.test.ts`,
  `tests/performance/workspace.performance.test.ts`.
- Docs: [`scheduling.en.md`](scheduling.en.md) · ADR 009, 025, 029.
- Claude Code rules: `.claude/rules/scheduler.md`.

## calendar

- Modules: `src/domain/calendars/` (`calendar`, `working-calendar`, `date-only`,
  `official-holidays`), `src/features/projects/CalendarSettings.tsx`.
- Tests: `tests/unit/domain/{calendar,official-holidays}.test.ts`,
  `tests/unit/features/calendar-settings.test.tsx`.
- Docs: [`scheduling.en.md`](scheduling.en.md) · ADR 004, 008, 010, 016, 033.
- Claude Code rules: `.claude/rules/scheduler.md`.

## planning

- Modules: `src/domain/planning/baseline.ts`, `src/features/planning/`
  (`ProjectBaselineControl`, `CriticalPathControl`).
- Tests: `tests/unit/domain/baseline.test.ts`.
- Docs: [`scheduling.en.md`](scheduling.en.md) · ADR 022, 028, 029.
- Claude Code rules: `.claude/rules/scheduler.md`.

## tasks

- Modules: `src/domain/tasks/` (`task`, `hierarchy`, `outline-number`,
  `task-save`), `src/domain/shared/validation.ts`.
- Tests: `tests/unit/domain/core.test.ts`.
- Docs: [`data-model.en.md`](data-model.en.md) · ADR 003, 028.

## projects

- Modules: `src/domain/projects/project.ts`, `src/features/projects/`
  (`ProjectSidebar`, `ProjectHeader`, `ProjectActionsMenu`).
- Tests: `tests/unit/domain/core.test.ts`, `tests/unit/app/app-shell.test.tsx`.
- Docs: [`data-model.en.md`](data-model.en.md).

## state

- Modules: `src/state/use-workspace.ts` (`useWorkspace`, `WorkspaceController`), `src/state/workspace-types.ts` (inputs and `WorkspaceController`), `src/state/workspace-helpers.ts` (pure helpers).
- Tests: `tests/unit/app/app-*.test.tsx` (fixtures in `tests/unit/app/support/`), `tests/e2e/chronoproject.application.e2e.test.tsx`,
  `tests/fixtures/memory-workspace-repository.ts`.
- Docs: [`architecture.en.md`](architecture.en.md).
- Claude Code rules: `.claude/rules/state.md`.

## persistence

- Modules: `src-tauri/src/` (`persistence/` with `records`, `workspace`, `projects`, `tasks`, `baselines`, `reuse` and `gantt_history`, `database`, `commands`,
  `migration_compatibility`, `development_root`, `lib`),
  `src-tauri/migrations/`, `src/repositories/`.
- Tests: `#[cfg(test)]` modules of each Rust file, in `src-tauri/src/<module>/tests.rs` for `persistence` and `migration_compatibility` (`npm run test:e2e:native`).
- Docs: [`data-model.en.md`](data-model.en.md) · ADR 002, 005, 011, 012, 026.
- Claude Code rules: `.claude/rules/database.md`, `.claude/rules/rust.md`.

## data-portability

- Modules: `src-tauri/src/portability/` (`mod.rs` public API and limits, `types`, `export`, `import`, `backup`, `validation`, `remap`, `io`), `src/features/import-export/`
  (`PortabilityPanel`, `safe-filename`).
- Tests: `src-tauri/src/portability/tests.rs`, application E2E journey.
- Docs: [`import-export.en.md`](import-export.en.md) · ADR 015.
- Claude Code rules: `.claude/rules/import-export.md`.

## reuse

- Modules: `src/domain/duplication/reuse.ts`, `src/domain/templates/template.ts`,
  `src/features/templates/TemplateLibrary.tsx`.
- Tests: `tests/unit/domain/reuse.test.ts`.
- Docs: [`reuse.en.md`](reuse.en.md) · ADR 014.
- Claude Code rules: `.claude/rules/reuse.md`.

## reporting

- Modules: `src/domain/reporting/` (`project-report`, `project-report-pdf`,
  `project-report-gantt-svg`), `src/features/reporting/ProjectPdfExport.tsx`.
- Tests: `tests/unit/domain/project-report.test.ts`.
- Docs: [`pdf-reports.en.md`](pdf-reports.en.md) · ADR 021.

## views

- Modules: `src/features/views/` (`ProjectViews`, `TaskFilterBar`,
  `ViewErrorBoundary`, `project-view`, `task-filters`, `scroll-layout`).
- Tests: `tests/unit/features/{views,scroll-layout}.test.ts`,
  `tests/unit/features/ViewErrorBoundary.test.tsx`.
- Docs: [`views.en.md`](views.en.md).

## table

- Modules: `src/features/table/` (`TaskTable` container, `TaskRow`, `PredecessorCell`, `SafeDateInput`, `TableColumnHeader`, `HealthBadge`, `column-widths`, `table-dates`, `row-autosave`, `task-table-types`, `task-row-types`).
- Tests: `tests/unit/app/app-table-editing.test.tsx`, `tests/unit/app/app-scheduling.test.tsx`,
  `tests/unit/app/layout-contract.test.ts`.
- Docs: [`views.en.md`](views.en.md).
- Claude Code rules: `.claude/rules/interface.md`.

## kanban

- Modules: `src/features/kanban/TaskKanban.tsx`.
- Tests: `tests/unit/app/app-status-and-views.test.tsx`.
- Docs: [`views.en.md`](views.en.md).

## gantt

- Modules: `src/features/gantt/` (`TaskGantt`, `GanttInspector`, `GanttContextMenu`,
  `gantt-config`, `gantt-adapter`),
  `src/domain/history/gantt-history.ts`.
- Tests: `tests/unit/domain/gantt-edit.test.ts`, `tests/unit/app/app-gantt.test.tsx`.
- Docs: [`views.en.md`](views.en.md) · ADR 013, 026.

## ui

- Modules: `src/app/App.tsx`, `src/main.tsx`, `src/components/`,
  `src/features/onboarding/`.
- Tests: `tests/unit/app/{app-shell.test.tsx,layout-contract.test.ts}`,
  `tests/unit/components/`, `tests/unit/features/onboarding.test.ts`,
  `tests/visual/`.
- Docs: [`ux-accessibility.en.md`](ux-accessibility.en.md), [`user-guide.en.md`](user-guide.en.md).
- Claude Code rules: `.claude/rules/interface.md`.

## theme

- Modules: `src/app/App.css` (entry that imports `src/app/styles/NN-*.css` in cascade order; chronological layers, do not reorder), `src/app/theme-dark.css`,
  `src/app/applied-theme.ts`, `src/app/theme-preference.ts`.
- Tests: `tests/unit/app/theme-preference.test.ts`, `npm run qa:ui`,
  `npm run visual:compare`.
- Docs: [`branding.en.md`](branding.en.md) · ADR 024, 034.

## i18n

- Modules: `src/i18n/language.tsx` (provider, `TranslationKey`), `src/i18n/messages/{pt-BR,en}.ts`.
- Tests: `tests/unit/app/app-shell.test.tsx`, `tests/unit/components/PreferencesMenu.test.tsx`.
- Docs: [`documentation-language-policy.en.md`](documentation-language-policy.en.md) · ADR 007, 032.

## updates

- Modules: `src/domain/updates/release.ts`, `src/features/updates/startup-update-check.ts`.
- Tests: `tests/unit/domain/release.test.ts`,
  `tests/unit/features/{startup-update-check.test.ts,update-check.test.tsx}`.
- Docs: [`release-process.en.md`](release-process.en.md) · ADR 018, 020.

## installer

- Modules: `src-tauri/tauri.conf.json`, `src-tauri/tauri.offline.conf.json`,
  `src-tauri/nsis/`, `packaging/winget/`.
- Docs: [`installation-windows.en.md`](installation-windows.en.md), [`winget.en.md`](winget.en.md) · ADR 017, 027, 031.

## release

- Modules: `scripts/` (`Build-Audit.ps1`, `Manage-*.ps1`, `Check-ReleaseCi.ps1`).
- Docs: [`release-process.en.md`](release-process.en.md), [`release-runbook.en.md`](release-runbook.en.md).

## ci

- Modules: `.github/workflows/`, `scripts/qa-full.mjs`,
  `scripts/Test-DocumentationIndex.ps1`, `scripts/Find-ReusablePrApproval.ps1`,
  `tests/e2e/`, `tests/visual/`.
- Docs: [`github-governance.en.md`](github-governance.en.md), [`webview2-testing.en.md`](webview2-testing.en.md) · ADR 019, 035.

## claude-code

- Files: `CLAUDE.md`, `.claude/rules/`, `.claude/agents/`,
  `.claude/hooks/` (`readonly-git.mjs`, `lint-edited.mjs`),
  `.claude/settings.json`.
- Tests: `tests/unit/tooling/claude-code-guards.test.ts`.
- Docs: [`../CLAUDE.md`](../CLAUDE.md),
  [`documentation-guidelines.en.md`](documentation-guidelines.en.md) · ADR 036, 037.
