# Post-v0.3.0 improvement plan

## Purpose

This plan orders the next Chrono Project cycle after the v0.3.0 publication:

1. improve the experience with real data and workflows;
2. bring WinGet distribution up to date; and
3. measure and improve performance once a broader group is using the product.

It is not a fixed scope commitment and does not authorise direct changes to
`main`. Every increment still requires a thematic branch, documentation, tests,
a Pull Request, and the **Windows quality gate**.

## Cycle principles

- Preserve local-first operation: no telemetry, account, backend, or automatic
  data transmission is introduced to measure usage.
- Prefer observable friction in real work to a broad redesign or visual trends.
- Keep Table, Kanban, and Gantt as projections of the same source of truth.
- Treat accessibility, keyboard navigation, Windows scaling, long titles, and
  dense projects as UX criteria rather than late polish.
- Optimise from a profile and measurable budget; do not replace dependencies or
  rewrite renderers based only on a hypothesis.

## Priority 1 — UX and productivity

**Status:** recommended next increment.

### Discovery before implementation

1. Gather real-project observations: attempted action, context, expected result,
   observed result, and impact.
2. Classify each finding as navigation, editing, feedback, density,
   accessibility, or cross-view consistency.
3. Reproduce it with representative data: five levels of hierarchy, long titles,
   many predecessors, dates, and active filters.
4. Turn only reproducible problems into Issues or small increments.

Do not place personal project data in public Issues. Reports must omit names,
assignees, and confidential content, as required by `SECURITY.md` and the
repository forms.

### First review round

- **Table:** column readability, fixed headers/filters, inline editing, row
  height, selection, and visible edit feedback.
- **Gantt:** useful area, scale, scrolling, discreet legend, inspection, and
  readable dependency/criticality information without hiding bars.
- **Kanban:** density, task ordering, keyboard alternative to drag-and-drop, and
  matching shared filters.
- **Navigation and dialogs:** predictable closing, restored focus, `Esc`,
  context menus, and specific error messages.
- **Windows environment:** 100%, 125%, and 150% scaling; reduced window;
  contrast, visible focus, and keyboard-only navigation.

### UX increment exit criteria

- every change resolves a described, reproducible workflow or issue;
- Table, Kanban, and Gantt preserve the same task, filter, and edit outcome;
- stable/testable behaviour has automated coverage and layout/scaling has a
  manual script;
- no regression in shortcuts, focus, contrast, scrolling, or minimum width;
- `docs/user-guide.md`, `docs/views.md`, and `docs/ux-accessibility.md` are
  reviewed according to the change scope.

### Initial proposals for triage

These proposals are not confirmed scope. The first one to advance should have
the greatest demonstrated impact and the smallest regression risk.

| Proposal | Problem addressed | Minimum form | Validation |
| --- | --- | --- | --- |
| Controlled Table density | Large projects compete for vertical and horizontal space. | Compact/Comfortable presentation preference without hiding data. | Compare reading, editing, and focus at 100%, 125%, and 150%. |
| Persistent columns | Each project may need a different width, but manual adjustments should not disappear. | Resizable columns with safe limits and per-view local preference. | Reopen project/app, switch views, test long titles. |
| Gantt contextual strip | Scale, legend, and actions can compete with the bar area. | Group secondary controls under **Options**, retaining visible scale and help. | Reduced window, keyboard, scrolling, dependency inspection. |
| Discreet edit feedback | Autosave must be understandable without moving controls or producing noisy notifications. | Temporary text indicator, persistent error, intact focus. | Edit text, date, predecessor, and status; simulate save failure. |
| Hierarchy navigation | Deep trees require returning to parent rows and quickly understanding context. | Readable path/level and expand/collapse actions that preserve selection. | Five levels, long titles, multi-selection, keyboard navigation. |
| Filters as context | Users should know when a list is reduced and restore state without searching. | Count, active-filter summary, and clear action without a large new area. | Apply combinations in Table, Kanban, Gantt, then switch view. |

Proposals requiring a new persistent model, global commands, or changed keyboard
contracts require a scope decision before coding.

## Priority 2 — WinGet

**Status:** distribution is behind; it depends on Microsoft's review queue.

The existing `ChronoProject.ChronoProject` submission is version `0.2.7`. It
does not automatically advance to v0.3.0. Review time is neither an installer
fault nor something the Chrono Project repository can accelerate.

### Proposed flow

1. Monitor the existing `microsoft/winget-pkgs` PR and respond only to concrete
   bot or maintainer requests.
2. Do not open duplicate submissions while version `0.2.7` is active in the
   same queue unless a WinGet maintainer explicitly instructs otherwise.
3. After the first approval/publication, validate on a clean machine with
   `winget show ChronoProject.ChronoProject` and silent install/uninstall.
4. Prepare a separate v0.3.0 submission with the immutable standard-installer
   URL, published SHA-256, and versioned `packaging/winget/` manifests.
5. Record the URL, state, and submission evidence in `docs/winget.md`, without
   promising an external review date.

The offline installer remains the GitHub Releases alternative; the WinGet
manifest continues to use the standard installer under the distribution
decision.

### Exit criteria

- the published-version manifest passes `winget validate`/WingetCreate;
- hash, URL, publisher, and silent uninstall are verified;
- the catalogue displays the expected version after external approval;
- PT-BR/English documentation records the factual state, including a pending
  queue.

## Priority 3 — performance and broader-use validation

**Status:** prepare measurement; make structural optimisations only after
evidence.

A powerful development machine does not represent user computers or large
projects. Conversely, one report is insufficient to decide on virtualisation,
caching, or a library change.

### Responsible evidence collection

- Invite people to use test copies with their own data or project-provided
  synthetic data; participation is voluntary.
- Record manually, without telemetry: version, Windows edition, scaling,
  approximate RAM/CPU, project size, view, action, perceived time, and whether
  the delay is repeatable.
- When needed, request minimised local logs without databases, exports, or task
  names.
- Consolidate findings as Issues labelled `area: performance` and
  `status: needs-reproduction` before prioritising fixes.

### Reference scenarios

| Scenario | Volume | Operations to observe |
| --- | ---: | --- |
| Everyday use | 50–200 tasks | open project, edit, filters, switch views |
| Dense project | 500–1,000 tasks | expand/collapse tree, Table, Gantt, search, selection |
| Broad workspace | up to 10,000 tasks | opening, project switch, persistence, backup |

For each scenario, record perceived response time and, where applicable, the
existing automated-budget duration. Expand performance tests only with a limit
and a concrete regression to protect.

### Hypotheses to verify, not assume

- rendering many inline controls and predecessors in Table;
- recalculation or candidate building triggered by read-only interactions;
- expanding/collapsing large subtrees;
- Gantt temporal scale, dependencies, and layout;
- SQLite queries, serialisation, and state updates beyond the affected subgraph.

### First performance-cycle exit criteria

- a reproducible synthetic baseline exists on at least one mid-range machine;
- every confirmed bottleneck has a trace, scenario, and before/after measurement;
- no optimisation changes scheduler, persistence, or cross-view consistency
  without tests;
- the `AGENTS.md` objectives of 1,000 tasks/project and 10,000/workspace are
  reassessed with evidence rather than assertion.

## Decisions and tracking

| Workstream | Next concrete action | Evidence required to advance |
| --- | --- | --- |
| UX | Open a friction inventory with representative data. | Reproducible issue and acceptance criterion. |
| WinGet | Monitor 0.2.7 submission and prepare 0.3.0 without duplicating the queue. | Public PR state and validated manifest. |
| Performance | Prepare synthetic data and a no-personal-data report form. | Baseline on a non-powerful machine and repeatable bottleneck. |

Any scope change — for example opt-in telemetry, another operating system, or a
new Gantt library — requires its own discussion and, where architecturally
material, an ADR before implementation.
