# Chrono Project — next version

This is the living draft for the version after v0.4.0. Do not reuse published
items; the historical note is [v0.4.0.en.md](v0.4.0.en.md).

## Fixes

- Table: deleting the task chosen as parent in the quick-create form now returns
  the form to top-level tasks. Previously the selector showed "No parent task"
  while the field still read "New subtask" and creation failed because it
  pointed at a task that no longer existed.
- Table: in medium-width windows (about 1120 to 1450 px), selecting tasks no
  longer wraps the "+ Add task" button onto two lines or moves the table by
  9 px; the quick-create fields shrink and "Clear selection" stays whole. Found
  by the new `qa:layout`.

## New

- **Getting started guide:** on first launch, seven steps highlight projects,
  new task, Table, views, filters, and menus. It can be skipped and reviewed
  under **Help > Getting started guide**. Users updating from an earlier version
  also see it once.
- **Creating tasks is clearer:** the start screen gains **Create first
  project**; an empty project shows **Create first task**; the form button now
  reads **+ Add task**; and Kanban and Gantt gain **+ New task**, which opens
  the Table with the field ready for typing.
- **Clicking outside closes:** dialogs, the Gantt **Options** panel, baseline
  history, and the **Assignee** filter list close on an outside click, as menus
  already did.

## Interface improvements

- Find and filter: text search is always visible and the other filters open
  from **+ Filters**, which shows how many are active. The open/collapsed
  choice is remembered, and the Table gains about 70 px of usable height while
  collapsed. **Clear filters** appears only when a filter applies.
- Table selection: **Lock dates**, **Unlock dates**, and **Clear selection**
  appear on the line below the title. Previously a separate group appeared in
  the toolbar and pushed the table down by 5 to 62 px depending on width.
- The **Assignee** filter label and value now match the size of the other
  fields.
- The "dependencies will be reviewed" note in the parent selector and the
  Kanban task count are now translated when the app is in English.

## Quality and maintenance

- New `npm run qa:full`: one command runs every CI gate, the layout and contrast
  checks and the visual comparison with the approved reference, writing a
  report to `.local/qa/`. The runbook now requires it before building a
  version.
- The scroll, selection and contrast checks in the light and dark themes now
  also run in the **Windows quality gate** (`npm run qa:ui`).
- The `main` CI reuses the Pull Request approval when the merge commit has the
  same tested content, repeating only the npm audit and the documentation index
  (ADR 035). The wait between merge and publication drops from about 11 minutes
  to about 1.

## Scope not yet confirmed

- UX improvements prioritised from reproducible friction in real use;
- test instrumentation and synthetic data to measure performance without
  telemetry or sending personal data.

The prioritisation plan, criteria, and limits are in the
[post-v0.3.0 improvement plan](../post-v0.3.0-improvement-plan.en.md).

## Expected compatibility

No SQLite schema change, `.chronoproject` format change, data-directory change,
or approved migration exists yet. Record any decision before implementation.

## Gates to run once scope exists

- [ ] `npm ci` followed by `npm run qa:full` with an **APROVADO** verdict
  (report in `.local/qa/<date>/report.md`; on REVISAR VISUAL, approve with
  `npm run visual:approve` and rerun `npm run qa:full -- --only=visual`);
- [ ] PT-BR/English documentation updated and index validated;
- [ ] lint, typecheck, TypeScript/React tests, and performance budget;
- [ ] Rust tests, Cargo fmt/check/Clippy, and npm audit;
- [ ] manual validation proportional to the UX, distribution, or performance
  change;
- [ ] updated Pull Request, approved **Windows quality gate**, and release
  processed through the runbook.
