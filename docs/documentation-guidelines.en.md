# Documentation guidelines

Rules for writing and maintaining Chrono Project documentation so that people
and AI agents find the right information with as little reading as possible.
They complement the
[language policy](documentation-language-policy.en.md), which defines the
PT-BR/English pairs, and the [index](README.en.md), which catalogs every file.

## Contents

- Principles
- Document types
- Size and splitting
- Formatting and line width
- Writing
- Instructions for agents
- Maintenance
- Pre-commit checklist
- Sources

## Principles

1. **Little, and high signal.** Every paragraph must justify its reading cost.
   An agent's context is shared with code and conversation; redundant text
   takes attention away from what matters.
2. **One source per fact.** Each rule lives in a single canonical place
   (usually `AGENTS.md` or a document in `docs/`) and everything else points to
   it. Copies go stale and create contradictions.
3. **Pointers instead of copies.** Prefer a file path, a section, or a command
   the reader opens when needed over pasting the content.
4. **Concrete and verifiable.** “Run `npm run check` before committing” instead
   of “test your changes”; “handlers live in `src-tauri/src/commands.rs`”
   instead of “keep things organized”.
5. **Nothing the reader already knows.** Do not explain Markdown, React, or
   SQLite; document only what is specific to the project.

## Document types

Each file has a single purpose, following the Diátaxis model:

| Type | Answers | Project examples |
| --- | --- | --- |
| How-to guide | How do I do a specific task? | `user-guide.md`, `release-runbook.md`, `troubleshooting.md` |
| Reference | What exactly is it? | `data-model.md`, `code-map.md`, `import-export.md` |
| Explanation | Why is it this way? | `architecture.md`, `scheduling.md`, ADRs |
| Agent instruction | What should the agent do here? | `CLAUDE.md`, `.claude/rules/`, `.claude/agents/` |

Mixing types in one file (for example, a step-by-step procedure inside an ADR)
makes searching harder. When a text grows in another direction, create a new
document and link the two.

## Size and splitting

| File | Limit | Reason |
| --- | --- | --- |
| `CLAUDE.md` | up to 200 lines | Loaded in every session; larger files reduce adherence. |
| `.claude/rules/*.md` | up to ~60 lines | Loaded when files in the area are opened; should be a summary with pointers. |
| `.claude/agents/*.md` | up to ~80 lines | The subagent's system prompt. |
| Document in `docs/` | 400-line target; split past 500 | Cheap full reads and feasible review. |
| ADR | up to ~120 lines | One decision per file. |

- Files longer than 100 lines open with a one- or two-sentence summary and a
  list of sections, so that a partial read already shows the scope.
- Headings are the navigation: they must be unique and descriptive enough for
  `grep -n '^#' file.md` to work as a table of contents.
- When splitting, the original file becomes an overview with direct links to
  the parts. Keep references one level deep: the index points to the detail,
  and the detail does not require opening a third file.
- `AGENTS.md`, `docs/roadmap.md`, and `docs/environment.md` are known
  exceptions. Do not grow them; when editing them, prefer moving whole
  sections into their own documents.

## Formatting and line width

- Wrap prose at **80 columns**. Tables, URLs, code blocks, and lines with long
  markup may exceed the limit.
- When rewriting a paragraph, prefer breaking at the end of sentences or
  clauses (semantic line breaks). The change then shows up in few diff lines.
- Use `#` headings in a continuous hierarchy without skipping levels; a single
  `#` per file.
- Lists for parallel items; numbered lists only when order matters. Prose for
  connected reasoning.
- Tables for comparable data with up to four or five columns.
- Code blocks always name the language (`powershell`, `ts`, `rust`, `text`)
  and hold complete commands that can be copied as they are.
- Paths use forward slashes (`src/domain/tasks/task.ts`), even in documents
  about Windows, except when the text shows an actual Windows path.
- Link text describes the target: “see the
  [language policy](documentation-language-policy.en.md)”, never “click
  here”.
- Bold at most one key term per paragraph; no decorative italics and no
  capitals for emphasis.

## Writing

- Short sentences, active voice, present tense: “the scheduler recalculates
  the successors”.
- Start with what the reader needs to do or know; context comes after.
- Say what to do, not only what to avoid, and explain why when the rule is not
  obvious. The reason lets readers apply the rule to unforeseen cases.
- One term per concept across the project: “summary task”, “predecessor”,
  “working day”, “`.chronoproject` package”. Do not alternate synonyms.
- Avoid information with an expiry date (“starting next month”, “recently”).
  State the explicit version or date, or move history to `CHANGELOG.en.md`,
  the release notes, or the ADRs.
- Numbers, commands, versions, and paths are always checked against the
  repository at the time of writing.

## Instructions for agents

These apply to `CLAUDE.md`, `AGENTS.md`, `.claude/rules/`, and
`.claude/agents/`.

- Write as if for a capable person who just joined the project: if they would
  be unsure, the agent will be too.
- Group rules under headings and short lists; dense paragraphs are followed
  less consistently.
- Use normal language (“run X before Y”). Aggressive emphasis (“CRITICAL”,
  “NEVER UNDER ANY CIRCUMSTANCES”) makes recent models overapply the rule.
- A rule never contradicts another. When a rule changes in `AGENTS.md`, review
  the matching summary in `CLAUDE.md` or `.claude/rules/` in the same commit.
- A rule that only applies to part of the code goes in `.claude/rules/` with
  `paths:`; it only enters the context when that area is opened.
- Rules that must be guaranteed become a hook or a permission in
  `.claude/settings.json`; a text instruction is guidance, not a block.
- HTML comments (`<!-- ... -->`) in `CLAUDE.md` are stripped before reaching
  the model and are useful for maintenance notes at no context cost.
- `@path` imports do not save context: the imported file loads alongside. Use
  a plain-text pointer when the content is only useful sometimes.
- Short, canonical examples teach better than long lists of cases.

## Maintenance

- Documentation and code change in the same Pull Request (`AGENTS.md` §52).
- When creating, moving, or removing a file, update the [index](README.en.md),
  the [code map](code-map.en.md) when a module is involved, and the PT-BR
  counterpart.
- Historical records (release notes, accepted ADRs, validation records) are
  not rewritten to follow these guidelines.
- Periodically review agent instructions for obsolete rules, missing paths, or
  contradictions. In Claude Code, the `/doctor prompt-audit` command performs
  this check.

## Pre-commit checklist

- [ ] The file has a single purpose and is in the right place.
- [ ] The content does not duplicate another source; it points to it when
      needed.
- [ ] It respects its type's size limit and wraps prose at 80 columns.
- [ ] Commands, paths, and versions were checked in the repository.
- [ ] The PT-BR counterpart is updated and the index reviewed.
- [ ] `npm run qa:full -- --only=docs` and `git diff --check` passed.

## Sources

- Anthropic, [How Claude remembers your project](https://code.claude.com/docs/en/memory):
  200-line limit, concrete instructions, structure, and consistency.
- Anthropic, [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents):
  “smallest possible set of high-signal tokens”, just-in-time retrieval, and
  file names as metadata.
- Anthropic, [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices):
  conciseness, 500 lines, table of contents past 100 lines, one-level
  references, consistent terminology, and nothing time-sensitive.
- Anthropic, [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/be-clear-and-direct):
  clarity, the reason behind rules, positive instructions, and moderate
  emphasis.
- Answer.AI (Jeremy Howard), [llms.txt](https://llmstxt.org/): concise
  language, links with descriptions, and no unexplained jargon.
- [Semantic Line Breaks](https://sembr.org/): breaks at the end of sentences
  and clauses and a recommended 80-character width.
- Daniele Procida, [Diátaxis](https://diataxis.fr/): separating how-to guides,
  reference, and explanation.
- Google, [Developer documentation style guide](https://developers.google.com/style/highlights):
  active voice, present tense, and short sentences.
