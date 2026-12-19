# Chrono Project — next version

This is the living draft for the version after v0.4.1. Do not reuse published
items; the historical note is [v0.4.1.en.md](v0.4.1.en.md).

## Fixes

- Getting started guide: the card now sits on whole pixels, so its text is
  always sharp; previously fractional measurements could blur it slightly
  depending on its position.
- Empty Table: the **Create first task** button shows its `+` on the same line
  as the text again, and the message is centred on the visible part of the
  table instead of shifted to the right.
- Project header: the "Add a project description" placeholder now has at least
  4.5:1 contrast in the light theme.

## Quality and maintenance

- The `qa:full` visual comparison no longer reports false differences: the
  guide card position is stable and variations of up to 64 pixels in corner
  anti-aliasing (Gantt bars) count as noise.
- New `25-empty-project` visual scene (project without tasks), also covered by
  the CI layout and contrast checks.
- Versioned Claude Code configuration (ADR 036): short `CLAUDE.md`, area
  rules, review, test, specification, and modularization subagents, and a code
  map in `docs/code-map.en.md`. Project instructions now target Claude Code
  only, with background waits instead of the manual pause. No application
  impact.
- Large files split into smaller modules without behaviour changes (ADR 037):
  language catalog, `App.css`, task table, `useWorkspace`, portability,
  persistence, and the application tests, now one file per area.
- Documentation guidelines (`docs/documentation-guidelines.en.md`): document
  types, size limits, 80-column width, and rules for agent instructions, based
  on Anthropic guidance.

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
