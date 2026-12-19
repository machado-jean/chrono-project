# ADR 037 — Large-file modularization

## Status

Proposed on 2026-12-19 and accepted on the same date by the maintainer.
Implemented progressively, one Pull Request per file.

## Context

Eight code files add up to about 13,300 lines (list in
[`code-map.en.md`](../code-map.en.md)). Each full read costs an agent 10 to 30
thousand tokens and makes human review harder. `AGENTS.md` §56 already asks for
small, cohesive files.

## Decision

- Target of up to ~400 lines per code file.
- The split is strictly mechanical: move code and adjust imports and
  visibility, without changing logic, public names, CSS classes, i18n keys, or
  `localStorage` keys.
- The original path remains as a facade that re-exports the same API; importers
  do not change in the same Pull Request.
- One file per Pull Request, branch `refactor/<module>`, commit
  `refactor(<area>): split <file> into modules`.
- The full gate runs before and after; test totals must match. The diff is
  reviewed with `git diff --color-moved=zebra` and by the `revisor-codigo`
  subagent.
- Each new file gets the `@module`/`@area`/`@summary` header described in
  `code-map.en.md`, which is updated in the same Pull Request.
- Rust: `mod.rs` replaces the original file, `pub(super)` is the default for
  what used to be private, and test modules may move to `tests.rs`.
- CSS: the first split preserves the exact cascade order (chronological
  slices); consolidating overrides is a separate Pull Request with an approved
  visual comparison.

Order, from lowest to highest risk: `language.tsx`, test modules of the Rust
files, `App.css`, `TaskTable.tsx`, `use-workspace.ts`, `portability.rs`,
`persistence.rs`. `TaskGantt.tsx`, `migration_compatibility.rs`, and
`App.test.tsx` form an optional second wave.

## Compatibility and data

No impact. No schema, migration, `.chronoproject` format, preference key, or
behaviour changes.

## Consequences

- Smaller reads and simpler reviews.
- `git log --follow` loses track across the split; use `git blame -C -C`.
- Facades add a re-export layer until importers are eventually cleaned up.

## Alternatives considered

- **Split everything in one Pull Request:** too large a diff to review safely.
- **Rewrite while splitting:** mixes refactor and behaviour change, against
  `AGENTS.md` §12.4 and §57.

## Validation

`npm run qa:full` before and after with matching totals,
`cargo clippy -D warnings`, visual comparison in both themes for CSS and
interface, and a `revisor-codigo` review with no behaviour change.

## References

- [Code map](../code-map.en.md)
- [ADR 036](036-claude-code-configuration.en.md)
