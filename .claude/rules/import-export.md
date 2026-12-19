---
paths:
  - "src-tauri/src/portability.rs"
  - "src-tauri/src/portability/**"
  - "src/features/import-export/**"
---

# Importação, exportação e backup

Resumo do `AGENTS.md` §38–§43, §48 e §59; ver `docs/import-export.md` e a ADR 015.

- Antes de escrever: validar pacote, schema, versão, integridade (hash), tamanho
  e cada entrada do ZIP. Impedir path traversal e nunca executar conteúdo
  importado.
- Importar em staging e transação; nunca sobrescrever silenciosamente; falha
  relevante cancela a operação inteira.
- Backup local antes de operações destrutivas, sem dependência de nuvem.
- Toda mudança testa a ida e volta: workspace A → exportar → workspace vazio →
  importar → comparação semântica.
- Mudança de formato atualiza o `schema_version` do manifest, `docs/import-export.md` e o par
  `.en.md`.
