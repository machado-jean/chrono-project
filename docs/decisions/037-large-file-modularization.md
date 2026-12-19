# ADR 037 — Modularização de arquivos grandes

## Status

Proposto em 2026-12-19 e aceito na mesma data pelo mantenedor. Implementação
progressiva, um Pull Request por arquivo.

## Contexto

Oito arquivos de código somam cerca de 13.300 linhas (lista em
[`code-map.md`](../code-map.md)). Cada leitura integral custa de 10 mil a 30 mil
tokens para um agente e dificulta revisão humana. O `AGENTS.md` §56 já pede
arquivos pequenos e coesos.

## Decisão

- Meta de até ~400 linhas por arquivo de código.
- A divisão é estritamente mecânica: mover código e ajustar importações e
  visibilidade, sem mudar lógica, nomes públicos, classes CSS, chaves de i18n
  ou chaves de `localStorage`.
- O caminho original continua existindo como fachada que reexporta a mesma API;
  importadores não mudam no mesmo Pull Request.
- Um arquivo por Pull Request, branch `refactor/<módulo>`, commit
  `refactor(<área>): split <arquivo> into modules`.
- O gate completo roda antes e depois; os totais de testes precisam ser iguais.
  O diff é revisado com `git diff --color-moved=zebra` e pelo subagente
  `revisor-codigo`.
- Cada arquivo novo recebe o cabeçalho `@module`/`@area`/`@summary` descrito em
  `code-map.md`, que é atualizado no mesmo Pull Request.
- Rust: `mod.rs` substitui o arquivo original, `pub(super)` é o padrão para o que
  antes era privado, e módulos de teste podem ir para `tests.rs`.
- CSS: a primeira divisão preserva a ordem exata da cascata (fatias
  cronológicas); consolidar sobrescritas é outro Pull Request, com comparação
  visual aprovada.

Ordem, do menor para o maior risco: `language.tsx`, módulos de teste dos
arquivos Rust, `App.css`, `TaskTable.tsx`, `use-workspace.ts`,
`portability.rs`, `persistence.rs`. `TaskGantt.tsx`,
`migration_compatibility.rs` e `App.test.tsx` formam uma segunda onda opcional.

## Compatibilidade e dados

Sem impacto. Nenhum schema, migration, formato `.chronoproject`, chave de
preferência ou comportamento muda.

## Consequências

- Leituras menores e revisões mais simples.
- `git log --follow` perde o rastro na divisão; usar `git blame -C -C`.
- Fachadas acrescentam uma camada de reexportação até uma eventual limpeza de
  importadores.

## Alternativas consideradas

- **Dividir tudo em um único Pull Request:** diff grande demais para revisar com
  segurança.
- **Reescrever enquanto divide:** mistura refactor e mudança de comportamento,
  contrariando o `AGENTS.md` §12.4 e §57.

## Validação

`npm run qa:full` antes e depois com totais iguais, `cargo clippy -D warnings`,
comparação visual nos dois temas para CSS e interface, e revisão do
`revisor-codigo` sem mudança de comportamento.

## Referências

- [Mapa do código](../code-map.md)
- [ADR 036](036-claude-code-configuration.md)
