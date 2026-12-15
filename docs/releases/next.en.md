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

## Application updates

- new **Help > Check for updates when Chrono Project opens** option, ticked by
  default; when unticked, the application does not query GitHub at start;
- when the startup check finds a new version, an indicator appears on **Help**
  and the menu no longer opens by itself;
- **Help > Check for updates** remains available whenever the user wants;
- the privacy policy, ADR 020, architecture, and troubleshooting now describe
  the startup query.

## Interface and accessibility

- scrolling fixed in narrow or short windows: filters stay pinned below the menu again and, in the Table, column headings sit right below them. Scroll space now follows the real project header height, and screen-reader-only text no longer stretches the page;
- in the Gantt, the **Inspect task** panel moves below the chart when the area is narrow and fits in the visible part without hiding the headings; in very narrow areas the Gantt shows the timeline instead of only the list, and the horizontal bar follows the real timeline width;
- the filter grid adapts to the real area width, without cutting fields or creating page-level horizontal scrolling;
- in the Kanban, each column scrolls its own tasks and the board scrolls only horizontally, so short columns no longer vanish; the **Summary** badge moved next to the priority and no longer clips titles in narrow columns;
- the **View** menu was removed: Table, Kanban, and Gantt are switched from
  the side rail, which already did the same job;
- the **Help > Keyboard shortcuts** button follows the same style as the other
  menu buttons, with a subtle `Ctrl + /` hint;
- light-theme contrast reviewed and verified by an automated audit across all
  reference screens:
  - secondary text (descriptions, counters, filter labels, "Derived dates",
    empty states) now reaches at least 4.5:1;
  - thin borders and dividers (menus, table, history, top bar, and Gantt grid)
    are more visible;
  - disabled items (undo/redo, navigation arrows, lock, calculated progress)
    are easier to read while still looking disabled;
  - in the Gantt, the task bar is slightly darker for its white label, and the
    golden summary bar now uses a dark label;
  - the "OFF" label of the disabled critical-path switch is now dark on the
    grey track;
- **dark mode**: new **Preferences** menu (replacing the Language menu) with
  Language and Theme sections; the theme can be **System** (default, follows
  Windows), **Light**, or **Dark**, switching immediately and saved only on
  this computer. The Gantt uses the SVAR dark variant; the PDF stays light.
  Decision recorded in ADR 034.
- **system language**: **Preferences > Language** gained a **System** option
  (default) that follows the Windows language; when it is neither Portuguese
  nor English, the interface uses English (previously Portuguese). People who
  already chose a language keep their choice. ADR 032 revised.

## Maintenance already integrated

- npm advisories fixed in development tooling: `cross-spawn` 7.1.2,
  `minimatch` 11.0.13, and `typescript-eslint` 8.75.0 (#46);
- consolidated Dependabot updates: `tokio` 1.54.1, `uuid` 1.29.0, and `zip`
  9.4.1 in the native layer; `vite` 8.4.2, `eslint` 10.16.0,
  `@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.3, `playwright-core`
  1.65.1, and the remaining lint tooling (#47). No functional change;
- Vitest 5.1.2 (major, replacing 4.1.12 and Dependabot PR #37): only the test
  runner changes, with no test adjustments and no effect on the application;
- `playwright-core` 1.66.0 (Dependabot #52), used by the desktop E2E;
- SVAR Gantt 2.8.5 and pdfmake 0.3.16 fixes (Dependabot #53) and Vite 8.4.4;
  and
- development: Git worktrees now open the main checkout development database
  (`CHRONO_PROJECT_DEV_DATA=worktree` keeps an isolated one). No effect on the
  installed application.

## Distribution

- `ChronoProject.ChronoProject` published to the WinGet catalogue on 14 December
  2026 (0.2.7); README with WinGet version badge and install/upgrade commands.
  The 0.3.0 manifests were validated and installed locally.

## Optimisation

- The interface now uses `chrono-mark-app.png` (256 px, 87 KB) instead of the
  1254 px brand master (1.5 MB), shrinking the frontend embedded in the
  executable with no visual change.
- The interface stylesheet was trimmed: 568 declarations that never took
  effect were removed and the 639 hard-coded colours now come from 161
  role-based tokens, the foundation for dark mode. The look is unchanged.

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
