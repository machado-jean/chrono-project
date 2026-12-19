---
paths:
  - "src-tauri/**/*.rs"
  - "src-tauri/Cargo.toml"
---

# Rust

- O código nativo cobre só integração, SQLite, sistema de arquivos e
  portabilidade; regra de domínio fica em TypeScript.
- Comandos rodam em `src-tauri/` (ou com `--manifest-path src-tauri/Cargo.toml`):
  `cargo fmt --all -- --check`, `cargo clippy --locked --all-targets -- -D warnings`
  e `cargo test --locked --all-targets`, iguais ao CI. Atalho:
  `npm run qa:full -- --only=rust`.
- Rodar `cargo fmt --all` antes do commit.
- Visibilidade mínima: `pub(super)`/`pub(crate)` antes de `pub`.
- Erros explícitos com contexto; `unwrap`/`expect` fora de testes só com
  invariante evidente e comentada.
- Não adicionar crate sem a avaliação do `AGENTS.md` §60 e sem atualizar
  `THIRD_PARTY_NOTICES.md` e o par `.en.md`.
