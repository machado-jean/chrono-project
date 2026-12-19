---
paths:
  - "src/app/**"
  - "src/components/**"
  - "src/features/**"
  - "src/i18n/**"
  - "tests/visual/**"
---

# Interface, acessibilidade e idioma

Resumo do `AGENTS.md` §45, §45.1 e §46; ver `docs/ux-accessibility.md`,
`docs/views.md` e as ADRs 032 (idiomas) e 034 (tema escuro).

- Componentes não contêm regra crítica de domínio; Tabela, Kanban e Gantt
  recebem as mesmas entidades.
- Acessibilidade: teclado, foco visível, labels, contraste, informação que não
  depende só de cor, alternativa a drag-and-drop e equivalentes na Tabela.
- Todo texto visível vem de `src/i18n` com chave em PT-BR e EN; não criar texto
  literal na interface.
- Identidade Chrono: composição desktop densa, tokens próprios, sem aparência de
  painel SaaS, excesso de cartões, pills ou gradientes decorativos.
- Não renomear classes CSS, chaves de i18n nem chaves `chrono-project.*` do
  `localStorage` sem migração explícita.
- CSS: a ordem de `src/app/styles/NN-*.css` (importados por `App.css`) é
  semântica; não reordenar nem mover regras entre camadas. Validar nos dois temas com
  `npm run qa:full -- --only=layout,contrast,visual`.
- Fluxo alterado: `npm run test:e2e:application`.
