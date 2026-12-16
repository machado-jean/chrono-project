# Chrono Project — próxima versão

Este é o rascunho vivo da próxima versão após a v0.4.1. Não reutilizar itens já
publicados; a nota histórica correspondente está em
[v0.4.1.md](v0.4.1.md).

## Correções

- Guia de primeiros passos: o cartão passa a ficar em pixels inteiros, com o
  texto sempre nítido; antes, medidas fracionárias podiam deixá-lo levemente
  borrado conforme a posição.

## Qualidade e manutenção

- A comparação visual do `qa:full` deixou de acusar falsas diferenças: a
  posição do cartão do guia é estável e variações de até 64 pixels na
  suavização de cantos (barras do Gantt) são tratadas como ruído.

## Escopo ainda não confirmado

- melhorias de UX priorizadas a partir de atritos reproduzíveis em uso real;
- instrumentação de testes e massa sintética para medir desempenho sem
  telemetria nem envio de dados pessoais.

O plano de priorização, critérios e limites está em
[post-v0.3.0-improvement-plan.md](../post-v0.3.0-improvement-plan.md).

## Compatibilidade prevista

Ainda não há mudança de schema SQLite, formato `.chronoproject`, diretório de
dados ou migration aprovada. Registrar qualquer decisão antes de implementar.

## Gates a executar quando houver escopo

- [ ] `npm ci` seguido de `npm run qa:full` com veredito **APROVADO** (relatório
  em `.local/qa/<data>/report.md`; se REVISAR VISUAL, aprovar com
  `npm run visual:approve` e repetir `npm run qa:full -- --only=visual`);
- [ ] documentação PT-BR/English atualizada e índice validado;
- [ ] lint, typecheck, testes TypeScript/React e orçamento de desempenho;
- [ ] testes Rust, Cargo fmt/check/Clippy e auditoria npm;
- [ ] validação manual proporcional à mudança de UX, distribuição ou desempenho;
- [ ] Pull Request atualizado, **Windows quality gate** aprovado e release
  processado pelo runbook.
