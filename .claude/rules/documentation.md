---
paths:
  - "**/*.md"
  - "**/*.txt"
---

# Documentação

Resumo de `docs/documentation-guidelines.md`; a paridade PT-BR/English está em
`docs/documentation-language-policy.md`.

- Prosa quebrada em 80 colunas; tabelas, URLs e código podem passar. Ao
  reescrever, quebrar no fim de frases ou orações.
- Limites: `CLAUDE.md` até 200 linhas, regras até ~60, agentes até ~80,
  documentos de `docs/` com meta de 400 e divisão ao passar de 500.
- Acima de 100 linhas, abrir com resumo e lista de seções; títulos únicos que
  funcionem como sumário em `grep -n '^#'`.
- Um propósito por arquivo e uma fonte por fato: apontar para o canônico em vez
  de copiar.
- Instruções concretas e verificáveis, com o motivo quando não for óbvio; sem
  caixa alta ou ênfase agressiva.
- Um termo por conceito; sem “recentemente” ou prazos relativos, usar versão ou
  data explícita.
- Atualizar o par English, `docs/README.md` (e `docs/code-map.md` se houver
  módulo) e rodar `npm run qa:full -- --only=docs`.
- Não reescrever registros históricos (notas de release, ADRs aceitas).
