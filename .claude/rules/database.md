---
paths:
  - "src-tauri/migrations/**"
  - "src-tauri/src/database.rs"
  - "src-tauri/src/persistence.rs"
  - "src-tauri/src/persistence/**"
  - "src-tauri/src/commands.rs"
  - "src-tauri/src/migration_compatibility.rs"
  - "src/repositories/**"
---

# Banco, migrations e persistência

Resumo do `AGENTS.md` §42 e §58; ver `docs/data-model.md` e as ADRs 002, 011 e 012.

- Toda mudança de schema tem migration nova e sequencial em
  `src-tauri/migrations/`. Migration publicada nunca é editada: o checksum é
  verificado (ADR 011).
- Testar banco novo, upgrade a partir do schema anterior, importação de pacote
  antigo e exportação nova.
- Atualizar `DATABASE_SCHEMA_VERSION` e o `schema_version` do manifest
  quando o formato mudar, e revisar import/export no mesmo PR.
- Operações com várias escritas (propagação, duplicação, templates, importação)
  rodam em uma única transação; falha relevante desfaz tudo.
- SQL sempre parametrizado. A interface nunca acessa SQL: o caminho é
  `WorkspaceRepository` → adapter Tauri → comando nativo.
- Em Rust: visibilidade mínima (`pub(super)` antes de `pub`) e erros explícitos.
- Validar com `npm run qa:full -- --only=rust` (roda em `src-tauri/`).
