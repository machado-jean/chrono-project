# Chrono Project — próxima versão

Este é o rascunho vivo da próxima versão após a v0.4.1. Não reutilizar itens já
publicados; a nota histórica correspondente está em
[v0.4.1.md](v0.4.1.md).

## Correções

- Guia de primeiros passos: o cartão passa a ficar em pixels inteiros, com o
  texto sempre nítido; antes, medidas fracionárias podiam deixá-lo levemente
  borrado conforme a posição.
- Tabela vazia: o botão **Criar primeira tarefa** volta a mostrar o `+` na
  mesma linha do texto, e a mensagem fica centrada na parte visível da tabela
  em vez de deslocada para a direita.
- Cabeçalho do projeto: o texto de exemplo "Adicione uma descrição ao projeto"
  passa a ter contraste de pelo menos 4,5:1 no tema claro.

## Qualidade e manutenção

- A comparação visual do `qa:full` deixou de acusar falsas diferenças: a
  posição do cartão do guia é estável e variações de até 64 pixels na
  suavização de cantos (barras do Gantt) são tratadas como ruído.
- Nova cena visual `25-empty-project` (projeto sem tarefas), que passa também
  pelas verificações de layout e contraste do CI.
- Configuração versionada do Claude Code (ADR 036): `CLAUDE.md` curto, regras
  por área, subagentes de revisão, testes, consulta e modularização, e mapa do
  código em `docs/code-map.md`. As instruções do projeto passam a valer só para
  o Claude Code, com espera em segundo plano no lugar da pausa manual. Sem
  impacto no aplicativo.
- Arquivos grandes divididos em módulos menores sem mudar comportamento
  (ADR 037): catálogo de idiomas, `App.css`, tabela de tarefas, `useWorkspace`,
  portabilidade, persistência e os testes da aplicação, agora um arquivo por
  área.
- Diretrizes de documentação (`docs/documentation-guidelines.md`): tipos de
  documento, limites de tamanho, largura de 80 colunas e regras para
  instruções de agentes, com base nas recomendações da Anthropic.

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
