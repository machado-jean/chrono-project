# Chrono Project — next version

This is the living draft for the version after v0.3.0. Do not reuse published
items; the historical note is [v0.3.0.en.md](v0.3.0.en.md).

## Scope not yet confirmed

- UX improvements prioritised from reproducible friction in real use;
- a WinGet catalogue update for a later version, after the current Microsoft
  queue is completed or gives direction; and
- test instrumentation and synthetic data for performance measurement without
  telemetry or personal-data transmission.

The prioritisation, criteria, and limits are in the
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
