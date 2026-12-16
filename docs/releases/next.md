# Chrono Project — próxima versão

Este é o rascunho vivo da próxima versão após a v0.4.0. Não reutilizar itens já
publicados; a nota histórica correspondente está em
[v0.4.0.md](v0.4.0.md).

## Correções

- Tabela: ao excluir a tarefa escolhida como tarefa-pai na criação rápida, o
  formulário volta a criar tarefas de primeiro nível. Antes o seletor mostrava
  "Sem tarefa-pai", mas o campo seguia como "Nova subtarefa" e a criação
  falhava por apontar para uma tarefa inexistente.

## Escopo ainda não confirmado

- melhorias de UX priorizadas a partir de atritos reproduzíveis em uso real;
- atualização do catálogo WinGet para a 0.4.0, incluindo o ícone do pacote;
- instrumentação de testes e massa sintética para medir desempenho sem
  telemetria nem envio de dados pessoais.

O plano de priorização, critérios e limites está em
[post-v0.3.0-improvement-plan.md](../post-v0.3.0-improvement-plan.md).

## Compatibilidade prevista

Ainda não há mudança de schema SQLite, formato `.chronoproject`, diretório de
dados ou migration aprovada. Registrar qualquer decisão antes de implementar.

## Gates a executar quando houver escopo

- [ ] documentação PT-BR/English atualizada e índice validado;
- [ ] lint, typecheck, testes TypeScript/React e orçamento de desempenho;
- [ ] testes Rust, Cargo fmt/check/Clippy e auditoria npm;
- [ ] validação manual proporcional à mudança de UX, distribuição ou desempenho;
- [ ] Pull Request atualizado, **Windows quality gate** aprovado e release
  processado pelo runbook.
