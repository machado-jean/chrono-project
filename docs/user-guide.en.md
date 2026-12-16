# User guide

This guide presents Chrono Project’s primary flow. The application works
locally on Windows and requires neither an account nor a remote server.

## 1. Install and locate data

Download standard setup from Releases; use offline setup without internet.
Executable and data are separate, so update or reinstallation must not erase
the user database. Paths, silent mode, and earlier-version precautions are in
[Windows installation and maintenance](installation-windows.en.md).

## 2. Understand the workspace

The window has an integrated title bar and **File**, **Edit**,
**Calendar**, **Templates**, **Preferences**, and **Help** menus; a side rail
that switches Table, Kanban, and Gantt;
collapsible project bar; project header with status, baseline, critical path,
and PDF; shared filters; and **Table**, **Kanban**, or **Gantt** main area.
All three views use the same tasks: a saved change in one appears in the others.

On first launch, the **getting started guide** highlights each area of the app
in seven steps. It can be skipped and reviewed at any time under **Help >
Getting started guide**.

## 3. Create the first project

1. Use **Create first project** on the start screen or the “+” beside
   **Recent**.
2. Enter a name and optional description.
3. Configure working days, holidays, and exceptions in **Calendar**.
4. Type the title in the **New task** field above the Table and press Enter or
   click **+ Add task**. In an empty project, **Create first task** takes you to
   that field; in Kanban and Gantt, the **+ New task** button does the same.

Right-clicking a project offers archive, deletion, and export. Deletion is
destructive; create a backup first.

## 4. Organise tasks and subtasks

Tasks can record title, description, status, priority, progress, assignee,
tags, dates, duration, deadline, and notes. Use **+ Subtask** or context menu
to build hierarchy. The current limit is five levels including root. Tasks with
descendants become summaries: start and finish derive from subtasks and are not
directly editable.

Valid Table fields save automatically. **Save** appears only for a pending
draft, required validation, or retry after error.

## 5. Plan dates

Fill any two of start, finish, and duration for the third to calculate.
Duration is inclusive working days: a one-day task starts and finishes on the
same working day. The lock selects `AUTO`, movable by scheduler, or `MANUAL`,
whose dates are not moved automatically. Summary dates reflect descendants.
Deadline is a health reference and does not move schedule.

## 6. Add predecessors

In **Predecessors**, use `+` to search number or title and select many tasks in
one operation. Invalid, duplicate, or cyclic relations are not offered. Current
relations are Finish-to-Start (`FS`); working-day interval is lag. Before batch
confirmation, the app shows dates that will change. Undo the whole operation
with `Ctrl+Z` and redo it with `Ctrl+Shift+Z`.

A summary task can be predecessor but never successor. Descendant changes
recalculate summary finish and can propagate to automatic successors.

## 7. Use views

### Table

Primary editing surface: inline editing, hierarchy, multiple selection,
filters, predecessors, and resizing **Task** and **Predecessors** columns.

### Kanban

Groups tasks by status. Drag a card or use its status selector. Context menu
offers key actions without returning to Table.

### Gantt

Shows bars, summaries, progress, calendars, and relations. Its compact legend
stays in the header. **Options** opens scroll help and dependency selector.
**Inspect task** is the accessible alternative to gestures. Manual tasks and
summaries block movements incompatible with their rules. The horizontal bar is
always visible at the timeline base.

## 8. Filters and analysis

Filters cover text, status, priority, criticality, assignee, dates, and tags;
they remain active across views and can limit PDF. Text search is always
visible; the other filters open from **+ Filters**, which shows how many are
active even while collapsed, and the app remembers on this computer whether the
panel stays open. **Clear filters** appears when any filter applies. Selecting
tasks in the Table shows **Lock dates**, **Unlock dates**, and **Clear
selection** on the line below the title without shifting the table. On small screens, project
header scrolls away while filter bar stays fixed below application menu.

Critical path is optional per project. When enabled it shows the completion-
controlling task sequence, working-day float, and near-critical tasks. Final
target is the greatest deadline among non-cancelled tasks; its margin is
informative and does not determine criticality.

## 9. Baseline and health

**Create baseline** snapshots approved planning. Table and Gantt can then
compare it to current dates and display variance. Health uses deadline, current
state, and factual completion date to distinguish no deadline, on track, at
risk, late, completed late, and cancelled. Review data in the shared completion
dialog when completing a task.

## 10. Reuse and transport

- **Duplicate task/tree/project** creates UUIDs and preserves only valid
  internal relations.
- **Templates** reuse trees, durations, priorities, tags, and relations.
- **Export project/workspace** creates a `.chronoproject` package.
- **Create backup** creates a complete recovery SQLite copy.
- **Generate PDF** creates a local, non-importable report.

Restoration replaces the whole workspace; import allows project selection and
copying.

## 11. Essential shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Z` | Undo last compatible operation |
| `Ctrl+Shift+Z` | Redo |
| `Ctrl+Shift+L` | Lock/unlock selected task dates |
| `Ctrl+/` | Open shortcut list |
| `Esc` | Close allowed menu/modal or collapse details |

Text fields retain editor-specific undo.

## 12. Safe practices

- retain old and current backups before major upgrades;
- never edit SQLite or migration files manually;
- test restoration before relying on one backup;
- do not share real projects, databases, or logs without sanitising them;
- read [Troubleshooting](troubleshooting.en.md) before removing data.

## Interface language

In the menu bar, open **Preferences** and, under **Language**, choose
**System**, **Português (Brasil)**, or **English**. Change is immediate and saved only on this computer. It translates
controls, menus, windows, messages, and labels; data you entered, such as task
names and tags, remains unchanged. **System** is the default:
Chrono Project uses Portuguese (Brazil) or English according to the
Windows/WebView2 language and falls back to English for any other language.

## Light or dark theme

In **Preferences > Theme**, choose **System**, **Light**, or **Dark**. System is
the default and follows the Windows light/dark mode, including changes while the
application is open. The switch is immediate and saved only on this computer.
The PDF report stays light in every theme, as it is meant for printing.
PDF reports follow the selected language at generation without translating
project-entered data.
