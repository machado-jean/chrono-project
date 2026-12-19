---
paths:
  - "src/domain/scheduling/**"
  - "src/domain/calendars/**"
  - "src/domain/planning/**"
  - "tests/unit/domain/{scheduling,calendar,critical-path,dependency-impact,gantt-edit,baseline,official-holidays}.test.ts"
---

# Scheduler e calendário

Resumo do `AGENTS.md` §23–§29, §51 e §57; ver também `docs/scheduling.md` e as
ADRs 008, 009, 010, 025 e 029.

- TypeScript puro: sem React, DOM, componentes ou Tauri.
- `AUTO` pode ser deslocada pelo scheduler; `MANUAL` nunca é antecipada nem
  atrasada automaticamente, só gera conflito informativo.
- FS: `início_mínimo_sucessor = próximo_dia_útil(fim_predecessor + lag)`, usando
  o calendário efetivo do sucessor e a restrição mais tardia entre predecessores.
- Propagação: preservar duração, recalcular sucessores `AUTO` em cascata,
  atualizar tarefas-resumo e persistir em transação. Trabalhar sobre o subgrafo
  afetado quando possível.
- Remover a última predecessora mantém a data atual.
- Datas são `date-only` (`YYYY-MM-DD`), sem timezone; duração 1 = início e fim no
  mesmo dia útil.
- Toda mudança cobre os casos obrigatórios do §51: A→B, A→B→C, A e B→C, lag zero
  e positivo, sexta→segunda, feriado, alteração sem impacto, propagação, MANUAL,
  ciclo, auto-dependência, duplicação, resumo e múltiplas alterações em
  transação.
- Refactor nunca altera comportamento do scheduler; os totais de testes antes e
  depois devem ser iguais.
- Validar também com `npm run test:performance`.
