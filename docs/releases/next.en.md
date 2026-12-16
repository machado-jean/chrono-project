# Chrono Project — next version

This is the living draft for the version after v0.4.0. Do not reuse published
items; the historical note is [v0.4.0.en.md](v0.4.0.en.md).

## Fixes

- Table: deleting the task chosen as parent in the quick-create form now returns
  the form to top-level tasks. Previously the selector showed "No parent task"
  while the field still read "New subtask" and creation failed because it
  pointed at a task that no longer existed.

## Scope not yet confirmed

- UX improvements prioritised from reproducible friction in real use;
- WinGet catalogue update to 0.4.0, including the package icon;
- test instrumentation and synthetic data to measure performance without
  telemetry or sending personal data.

The prioritisation plan, criteria, and limits are in the
[post-v0.3.0 improvement plan](../post-v0.3.0-improvement-plan.en.md).

## Expected compatibility

No SQLite schema change, `.chronoproject` format change, data-directory change,
or approved migration exists yet. Record any decision before implementation.

## Gates to run once scope exists

- [ ] PT-BR/English documentation updated and index validated;
- [ ] lint, typecheck, TypeScript/React tests, and performance budget;
- [ ] Rust tests, Cargo fmt/check/Clippy, and npm audit;
- [ ] manual validation proportional to the UX, distribution, or performance
  change;
- [ ] updated Pull Request, approved **Windows quality gate**, and release
  processed through the runbook.
