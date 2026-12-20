# ADR 036 — Versioned Claude Code configuration

## Status

Proposed on 2026-12-19 and accepted on the same date by the maintainer.

Updated on 2026-12-19: the maintainer now uses only Claude Code in the project.
`AGENTS.md` no longer mentions Codex, and §67, §69.1 and
`docs/release-runbook.md` describe only the background wait; the manual pause
with user confirmation was removed.

Updated on 2026-12-20: `CLAUDE.md` defines a PDCA cycle for non-trivial
changes (Plan with user approval, Do in the main session, Check with
`executor-testes` and `revisor-codigo` in parallel, Act). The reviewer tags
items as `[BLOQUEANTE]` (blocking) or `[SUGESTÃO]` (suggestion), and the test
runner checks the diff against the plan. No new subagents were added, because
Plan and Do would lose the main session's context. Each task starts with one of
three difficulty levels, which sets how much of the cycle runs and which model
is recommended (a stronger `/model` or `opusplan` at level 3). Act logs failures
in `.local/agent-failures.md`, finds the root cause with the 5 Whys and
prioritises by Pareto. The `.claude/hooks/lint-edited.mjs` hook runs ESLint on
the TypeScript file just edited (PostToolUse on Edit and Write).

## Context

Claude Code reads `AGENTS.md` only when there is no `CLAUDE.md`. In that mode
the whole file (about 2,200 lines and 46 thousand characters) enters every
session, above the 40 thousand characters at which the tool warns about reduced
adherence. Most of the content (bootstrap, roadmap, release) does not apply to
the task at hand.

On Windows, Claude Code uses the PowerShell tool as its main shell; rules and
hooks written only for the Bash tool do not apply to it.

The long-wait protocol in `AGENTS.md` §67 and §69.1 tells the agent to stop and
wait for user confirmation, to avoid spending tokens on polling. Claude Code
runs commands in the background and is notified when they finish; there is no
model processing while it waits.

## Decision

- Version `CLAUDE.md` and `.claude/` (`rules/`, `agents/`, `hooks/`,
  `settings.json`) as project rules. Personal state stays local and ignored:
  `.claude/settings.local.json`, `.claude/worktrees/`,
  `.claude/agent-memory-local/`, and `CLAUDE.local.md`.
- `CLAUDE.md` is an operational summary under 200 lines; `AGENTS.md` remains
  canonical and prevails on conflict.
- Area rules live in `.claude/rules/` with `paths` and load only when a matching
  file is read.
- Subagents: `revisor-codigo` (read-only, enforced by the
  `.claude/hooks/readonly-git.mjs` hook on the Bash and PowerShell tools),
  `executor-testes`, `consultor-spec`, and `modularizador`.
- Permissions in `.claude/settings.json` with matching `Bash(...)` and
  `PowerShell(...)` rules: gates and inspection allowed; push, merge, tag,
  release, commit, cleanup, and migration edits require confirmation;
  force-push and reading secrets denied.
- Agents that run commands in the background with a completion notice may use
  that mechanism instead of the manual pause in §67 and §69.1, as long as they
  do not poll or repeat queries. Interactive prompts and secrets stay with the
  user.
- `CLAUDE.md` and `.claude/` are internal tool configuration and stay in PT-BR
  only, without `.en.md` pairs; they remain catalogued in `docs/README.md`.

## Compatibility and data

No impact. No application file, schema, `.chronoproject` package, installer, or
user data changes.

## Consequences

- Claude Code sessions start with a fraction of the current context and load
  area rules only when needed.
- The reviewer does not change files, and gates run outside the main context.
- `CLAUDE.md` may drift from `AGENTS.md`; permanent changes to `AGENTS.md`
  require reviewing `CLAUDE.md` and the matching rules in the same Pull Request.
- Permission rules match command text and are not a security boundary; the Pull
  Request flow remains the real control.

## Alternatives considered

- **Import `AGENTS.md` from `CLAUDE.md`:** an import does not reduce context.
- **Keep `.claude/` local only:** each machine would drift and the reviewer
  hook would not be reproducible.
- **Bash-only rules:** they do not cover PowerShell, the main shell on Windows.

## Validation

- `npm run check` and `scripts/Test-DocumentationIndex.ps1` with and without
  `-RequireEnglishPairs`.
- Reviewer hook tested with allowed and blocked commands.
- First session on the development PC: `/memory` lists `CLAUDE.md`, `/agents`
  lists the four subagents, and `/permissions` shows the rules.

## References

- [Claude Code — memory and rules](https://code.claude.com/docs/en/memory)
- [Claude Code — subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude Code — permissions](https://code.claude.com/docs/en/permissions)
- [Claude Code — tools and background commands](https://code.claude.com/docs/en/tools-reference)
- [Code map](../code-map.en.md)
