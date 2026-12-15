# ADR 034 — Dark theme and appearance preference

## Status

Accepted on 2026-12-15, for v0.4.0.

## Context

The interface only had a light theme, with 639 hard-coded colours spread across
the CSS. The v0.4.0 consolidation (PR #51) replaced them with 161 role-based
tokens (`--bg-*`, `--text-*`, `--line-*`, `--graphic-*`), so the whole palette
can be redefined without touching the rules. Windows already offers a dark
mode, and some people use it all day.

The Gantt uses the SVAR library, which ships its own themes (`Willow` and
`WillowDark`). The PDF report is produced by pdfmake with its own colours and is
meant for printing.

## Decision

- **Appearance preference** with three values: **System** (default), **Light**,
  and **Dark**. System follows the Windows/WebView2 `prefers-color-scheme`,
  including changes while the application is open.
- The choice lives in the **Preferences** menu, which replaces the former
  **Language** menu and groups the Language and Theme sections.
- The preference is stored in WebView2 `localStorage` under
  `chrono-project.theme`, like the language. A missing or invalid value, or
  unavailable storage, results in System.
- The effective theme is applied as `data-theme="dark"` on the document root
  before the first render, avoiding a light flash on start-up.
- `src/app/theme-dark.css` redefines the tokens under
  `:root[data-theme="dark"]`. Values are derived per role from the light theme:
  backgrounds invert lightness into a dark band; text keeps at least 4.5:1 on
  the lightest dark surface; borders keep a perceptible minimum. Manual
  adjustments (Gantt bars, placeholders, disabled items, brass accents, Gantt
  weekends and holidays) sit at the end of the file.
- The Gantt switches between `Willow` and `WillowDark` with the effective theme.
- The PDF stays light in every theme.
- New rules must use tokens; literal colours only in documented dark-theme
  adjustments.

## Compatibility and data

No impact on the SQLite schema, migrations, `.chronoproject`, backups, data
directories, or updater. Existing installations open in System; people using
Windows dark mode will see the dark theme on the first v0.4.0 start. Works
offline.

## Consequences

- The application follows Windows dark mode without configuration.
- Every new colour needs a token with a value in both themes; the visual
  harness and the contrast audit must cover both.
- The same review fixed low contrast that already existed in the light theme
  (secondary text, thin borders, disabled items, and Gantt labels).
- The **View** menu was removed; Table, Kanban, and Gantt are switched from the
  side rail.

## Alternatives considered

- **Light/Dark only, without System:** would make people repeat in the app a
  choice already made in Windows.
- **Toggle button in the top bar:** faster, but the current state is less
  explicit and it takes title-bar space.
- **Colour inversion (`filter: invert`)** or unreviewed automatic generation:
  distorts the brand, semantic colours, and the Gantt.
- **Dark PDF:** wastes ink and does not fit printing.

## Validation

- unit tests for the preference (default, invalid value, unavailable storage,
  following Windows) and for the Preferences menu;
- contrast audit on every visual-harness screen in both themes, with no text
  below 4.5:1, disabled items below 3:1, or borders below the minimum;
- visual comparison of the light theme against `main`;
- manual validation in the application: immediate switch, persistence after
  reopening, and following Windows on System.

## References

- [ADR 032 — Interface localisation](032-interface-localization.en.md), same
  local-preference model;
- `docs/branding.en.md`, role-based token convention;
- PR #51 (tokens) and the v0.4.0 dark-theme PR.
