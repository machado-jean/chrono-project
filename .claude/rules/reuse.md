---
paths:
  - "src/domain/duplication/**"
  - "src/domain/templates/**"
  - "src/features/templates/**"
  - "tests/unit/domain/reuse.test.ts"
---

# Duplicação e templates

Resumo do `AGENTS.md` §34–§36; ver `docs/reuse.md` e a ADR 014.

- Gerar UUIDs novos e um mapa `old_id → new_id` antes de copiar campos.
- Reconstruir `parent_id` e as dependências internas pelo mapa; dependências
  externas à seleção não são copiadas por padrão.
- Validar o grafo resultante (ciclos, hierarquia) antes de qualquer escrita e
  persistir tudo em uma única transação.
- Templates produzem tarefas independentes: nenhuma identidade compartilhada
  com o template de origem.
- A interface só coleta nome, destino e data; a reconstrução é do domínio.
