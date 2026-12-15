# ADR 032 — Interface localisation

- **Status:** Accepted; revised on 2026-12-15 (System option and English fallback)
- **Date:** 2026-10-29

## Context

Chrono Project began with its entire interface in Brazilian Portuguese. The
application is also distributed to users who work in English; mixing fixed text
inside components made this evolution inconsistent and difficult to test.

## Decision

The interface uses a local message catalog, initially for `pt-BR` and `en`.
Brazilian Portuguese is the default. Selection exists only in local browser
storage (`chrono-project.language`), applies immediately, and updates the
document `lang` attribute. No project data is translated: titles, descriptions,
assignees, tags, and other data entered by users remain unchanged.

The preference has three values, chosen in **Preferences > Language**:
**System** (default), **Português (Brasil)**, or **English**. On System, the
application uses the first language in the Windows/WebView2 list that is
Portuguese (any region, shown as `pt-BR`) or English, and follows changes to
that list while open; with neither Portuguese nor English, it uses `en`. The
preference lives in `localStorage` (`chrono-project.language`); a missing or
invalid value means System.

**Revision of 2026-12-15 (v0.4.0):** previously, the first opening saved the
detected language as a fixed choice and unsupported languages used `pt-BR`.
Existing installations keep the language already saved; System can be chosen
at any time.

There is no remote service, telemetry, or translation download. New UI text
must enter the typed catalog; statuses, priorities, project states, and view
names use the same mappers in every view.

PDF is an extension of the exported interface: when generated, it receives the
selected language and translates its headings, metrics, statuses, priorities,
Gantt legend, metadata, and pagination. User-written data remains intact.

## Consequences

- The interface remains fully offline.
- Preference is specific to the machine/profile and does not alter SQLite.
- Tests must preserve the `pt-BR` default and cover language switching and
  restoration.
- ADR 007 no longer represents language exclusivity and remains historical
  context for the initial choice.

## Validation

- Selecting English from the **Language** menu updates menus and labels without
  restart.
- Closing and opening the application retains the choice.
- Switching back to Portuguese (Brazil) restores PT-BR text.
- Generating PDF in English produces English headings, legend, and pagination.
- `npm run typecheck` and language-component tests pass.
