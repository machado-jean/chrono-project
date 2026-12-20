# ADR 036 — Configuração versionada do Claude Code

## Status

Proposto em 2026-12-19 e aceito na mesma data pelo mantenedor.

Atualizado em 2026-12-19: o mantenedor passou a usar só o Claude Code no
projeto. O `AGENTS.md` deixou de citar o Codex, e o §67, o §69.1 e o
`docs/release-runbook.md` descrevem apenas a espera em segundo plano; a pausa
manual com confirmação do usuário foi removida.

Atualizado em 2026-12-20: o `CLAUDE.md` define o ciclo PDCA para mudanças não
triviais (Plan com aprovação do usuário, Do na sessão principal, Check com
`executor-testes` e `revisor-codigo` em paralelo, Act). O revisor classifica
itens em `[BLOQUEANTE]` ou `[SUGESTÃO]`, e o executor confere o diff contra o
plano. Não foram criados subagentes novos, porque Plan e Do perderiam o
contexto da sessão principal. Cada tarefa começa classificada em três níveis
de dificuldade, que definem a profundidade do ciclo e a recomendação de modelo
(`/model` mais forte ou `opusplan` no nível 3). O Act registra falhas em
`.local/agent-failures.md`, acha a causa com os 5 Porquês e prioriza por
Pareto. O hook `.claude/hooks/lint-edited.mjs` roda o ESLint no arquivo
TypeScript recém-editado (PostToolUse de Edit e Write).

## Contexto

O Claude Code lê o `AGENTS.md` só quando não existe `CLAUDE.md`. Nesse modo, o
arquivo inteiro (cerca de 2.200 linhas e 46 mil caracteres) entra em toda
sessão, acima do limite de 40 mil caracteres a partir do qual a ferramenta
avisa sobre perda de aderência. A maior parte do conteúdo (bootstrap, roadmap,
release) não se aplica à tarefa do momento.

No Windows, o Claude Code usa a ferramenta PowerShell como shell principal;
regras e hooks escritos só para a ferramenta Bash não valem para ela.

O protocolo de espera longa do `AGENTS.md` §67 e §69.1 manda o agente parar e
esperar a confirmação do usuário, para não gastar tokens com polling. O Claude
Code executa comandos em segundo plano e avisa quando eles terminam; durante a
espera não há processamento do modelo.

## Decisão

- Versionar `CLAUDE.md` e `.claude/` (`rules/`, `agents/`, `hooks/`,
  `settings.json`) como regras do projeto. Estado pessoal fica local e ignorado:
  `.claude/settings.local.json`, `.claude/worktrees/`,
  `.claude/agent-memory-local/` e `CLAUDE.local.md`.
- O `CLAUDE.md` é um resumo operacional com menos de 200 linhas; o `AGENTS.md`
  continua canônico e prevalece em conflito.
- Regras por área ficam em `.claude/rules/` com `paths` e carregam só quando um
  arquivo correspondente é lido.
- Subagentes: `revisor-codigo` (somente leitura, garantido pelo hook
  `.claude/hooks/readonly-git.mjs` nas ferramentas Bash e PowerShell),
  `executor-testes`, `consultor-spec` e `modularizador`.
- Permissões em `.claude/settings.json` com regras equivalentes para `Bash(...)`
  e `PowerShell(...)`: gates e inspeção liberados; push, merge, tag, release,
  commit, limpeza e edição de migrations exigem confirmação; force-push e leitura
  de segredos negados.
- Agentes que executam comandos em segundo plano com aviso de término podem
  usar esse mecanismo no lugar da pausa manual do §67 e do §69.1, desde que não
  façam polling nem consultas repetidas. Prompts interativos e segredos
  continuam com o usuário.
- `CLAUDE.md` e `.claude/` são configuração de ferramenta interna e ficam só em
  PT-BR, sem par `.en.md`; continuam catalogados em `docs/README.md`.

## Compatibilidade e dados

Sem impacto. Nenhum arquivo do aplicativo, schema, pacote `.chronoproject`,
instalador ou dado do usuário muda.

## Consequências

- Sessões do Claude Code começam com uma fração do contexto atual e carregam
  regras de área só quando necessárias.
- O revisor não altera arquivos, e os gates rodam fora do contexto principal.
- O `CLAUDE.md` pode divergir do `AGENTS.md`; mudanças permanentes no
  `AGENTS.md` exigem revisar o `CLAUDE.md` e as regras correspondentes no mesmo
  Pull Request.
- Regras de permissão comparam o texto do comando e não são uma barreira de
  segurança; o fluxo de Pull Request continua sendo o controle real.

## Alternativas consideradas

- **Importar o `AGENTS.md` no `CLAUDE.md`:** importação não reduz o contexto.
- **Manter `.claude/` só local:** cada máquina divergiria e o hook do revisor
  não seria reproduzível.
- **Regras só para Bash:** não cobrem o PowerShell, shell principal no Windows.

## Validação

- `npm run check` e `scripts/Test-DocumentationIndex.ps1` com e sem
  `-RequireEnglishPairs`.
- Hook do revisor testado com comandos permitidos e bloqueados.
- Primeira sessão no PC de desenvolvimento: `/memory` lista o `CLAUDE.md`,
  `/agents` lista os quatro subagentes e `/permissions` mostra as regras.

## Referências

- [Claude Code — memória e regras](https://code.claude.com/docs/en/memory)
- [Claude Code — subagentes](https://code.claude.com/docs/en/sub-agents)
- [Claude Code — permissões](https://code.claude.com/docs/en/permissions)
- [Claude Code — ferramentas e comandos em segundo plano](https://code.claude.com/docs/en/tools-reference)
- [Mapa do código](../code-map.md)
