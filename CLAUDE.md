# CLAUDE.md — Chrono Project

Instruções do Claude Code. O [`AGENTS.md`](AGENTS.md) continua sendo a
especificação canônica e prevalece em caso de conflito; este arquivo é um resumo
operacional curto. Regras por área carregam sozinhas a partir de
`.claude/rules/` quando um arquivo correspondente é lido.

## Produto e stack

Aplicação desktop local-first e offline para planejamento de projetos (Tabela,
Kanban, Gantt, scheduler FS com dias úteis, duplicação, templates e
portabilidade `.chronoproject`). Windows 11 x64 é o ambiente e o alvo da V1.

Tauri 2 · React · TypeScript strict · Vite · SQLite · Rust só na camada nativa ·
npm. Sem backend remoto, sync, telemetria ou novas plataformas sem aprovação
(`AGENTS.md` §61).

## Arquitetura

- `src/domain/`: regras em TypeScript puro, sem React, DOM ou Tauri.
- `src/state/`: orquestração de casos de uso (`useWorkspace`).
- `src/repositories/`: fronteira de persistência (`WorkspaceRepository`).
- `src/features/`, `src/components/`, `src/app/`: apresentação. A interface
  nunca executa SQL nem decide regras de agendamento.
- `src-tauri/src/`: comandos nativos, SQLite, migrations e portabilidade.

Para achar onde algo está, abrir [`docs/code-map.md`](docs/code-map.md) (uma
seção por área) antes de varrer pastas.

## Economia de contexto

- Arquivos com mais de 400 linhas: localizar com Grep e ler por intervalo
  (offset/limit), nunca inteiros. Os maiores estão listados em `docs/code-map.md`.
- Não ler `AGENTS.md`, `docs/roadmap.md` nem `docs/environment.md` inteiros:
  usar `grep -n '^#'`, ler só a seção necessária ou delegar ao subagente
  `consultor-spec`.
- Delegar a execução dos gates ao subagente `executor-testes` e a revisão do
  diff ao `revisor-codigo`; eles devolvem só o resumo.

## Ciclo de trabalho (PDCA)

Toda tarefa começa com uma linha de classificação, como "Dificuldade 3: mexe
no scheduler", que o usuário pode corrigir antes do Plan:

| Nível | Critério | Ciclo e modelos |
| --- | --- | --- |
| 1 · Simples | Um arquivo, texto, documentação ou correção pontual | Direto ao Do; Check só com `executor-testes` |
| 2 · Normal | Vários arquivos numa área, sem regra de negócio | PDCA completo, modelos padrão |
| 3 · Complexo | Scheduler, schema ou migration, portabilidade, segurança, mais de uma área ou `[BLOQUEANTE]` repetido | PDCA completo; recomendar `/model` mais forte ou `opusplan` |

A sessão principal orquestra o ciclo. O modelo `opusplan` usa Opus no modo de
plano e Sonnet na execução. Dois erros do mesmo tipo no mesmo agente, em
tarefas parecidas, indicam subir o `model:` dele um nível.

1. **Plan:** investigar em modo somente leitura (modo de plano ou subagente
   `Plan`) e apresentar plano com arquivos, impactos e critérios de aceite.
   Aguardar a aprovação do usuário antes de editar.
2. **Do:** a sessão principal implementa só o que foi aprovado. Mudança de
   escopo volta ao Plan.
3. **Check:** acionar em paralelo o `executor-testes` (gates e conferência do
   diff contra o plano) e o `revisor-codigo` (bugs, segurança, legibilidade).
   Falha de gate ou item `[BLOQUEANTE]` volta ao Do; `[SUGESTÃO]` fica a
   critério do usuário.
4. **Act:** registrar cada falha do Check numa linha de
   `.local/agent-failures.md` (data, agente, categoria, causa raiz). Achar a
   causa com os 5 Porquês, sem parar no sintoma. A cada dez registros, as duas
   categorias mais frequentes (Pareto) viram regra em `.claude/rules/`, teste
   ou hook, sem inflar o `CLAUDE.md`.

Hook à prova de erro: depois de cada Edit ou Write em `.ts`/`.tsx` de `src/`
ou `tests/`, `.claude/hooks/lint-edited.mjs` roda o ESLint só nesse arquivo e
devolve os erros na hora.

## Comandos e Definition of Done

`npm run qa:full` reproduz o **Windows quality gate** do CI e aceita
`--only=<grupos>` ou `--skip=<grupos>` (`deps`, `docs`, `frontend`,
`performance`, `rust`, `layout`, `contrast`, `visual`). Rodar o mínimo que cobre
a mudança e o conjunto completo antes do Pull Request.

| Mudança | Comando mínimo |
| --- | --- |
| Qualquer código | `npm run check` (lint, typecheck, testes unitários) |
| `src-tauri/` | `npm run qa:full -- --only=rust` (fmt, clippy `-D warnings`, `cargo test --all-targets`) |
| Fluxo ou interface | `npm run test:e2e:application` e `npm run qa:ui` |
| CSS ou layout | `npm run qa:full -- --only=layout,contrast,visual` |
| Desempenho, listas, scheduler | `npm run test:performance` |
| Qualquer `.md` ou `.txt` | `npm run qa:full -- --only=docs` |
| Antes do Pull Request | `npm run qa:full` e `git diff --check` |

Os comandos Cargo diretos rodam em `src-tauri/` (não há `Cargo.toml` na raiz).
Feito também exige documentação e pares `.en.md` atualizados, migration nova
quando o schema mudar e nenhuma regressão (`AGENTS.md` §52).

## Git e GitHub

- Fluxo obrigatório do `AGENTS.md` §12.3: `main` limpa e sincronizada, branch
  temática (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`, `test/`), Pull
  Request, `Windows quality gate` verde, squash merge, limpeza da branch.
- Commits no estilo do histórico: `tipo(área): resumo`, com a área de
  `docs/code-map.md` quando ajudar (`refactor(data-portability): ...`).
- Push, merge, tag, release e mudanças no GitHub só com autorização explícita
  (`AGENTS.md` §12.2). Force-push em `main` é proibido.

## Proibições permanentes

- Editar migration publicada em `src-tauri/migrations/` (criar uma nova).
- Ler, exibir ou versionar `.local/secrets/`, `.env`, bancos, backups,
  exportações ou dados reais.
- Mudar comportamento do scheduler incidentalmente em refactor (§57).
- Adicionar dependência sem a avaliação do §60.

## Esperas longas

Etapas demoradas (CI, Cargo, Tauri, instaladores, `qa:full`) rodam como comando
em segundo plano (`run_in_background`). O Claude Code avisa quando o comando
termina, sem polling e sem consumo de tokens durante a espera. Para o CI, usar
`gh run watch <id> --exit-status` em segundo plano e ler o resultado uma vez no
fim. Não usar loops de `sleep` nem consultas repetidas. Prompts interativos
(senha da chave do updater) continuam com o usuário: comunicar na hora e nunca
pedir ou exibir segredos. Detalhes em `AGENTS.md` §67 e §69.1.

## Release

Pedidos de release seguem integralmente `docs/release-runbook.md` (§69).
