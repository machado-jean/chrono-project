# Chrono Project — próxima versão

Este é o rascunho vivo da próxima versão após a v0.4.0. Não reutilizar itens já
publicados; a nota histórica correspondente está em
[v0.4.0.md](v0.4.0.md).

## Correções

- Tabela: ao excluir a tarefa escolhida como tarefa-pai na criação rápida, o
  formulário volta a criar tarefas de primeiro nível. Antes o seletor mostrava
  "Sem tarefa-pai", mas o campo seguia como "Nova subtarefa" e a criação
  falhava por apontar para uma tarefa inexistente.
- Tabela: em janelas de largura média (cerca de 1120 a 1450 px), selecionar
  tarefas não faz mais o botão "+ Adicionar tarefa" quebrar em duas linhas nem
  desloca a tabela em 9 px; os campos da criação rápida encolhem e "Limpar
  seleção" continua inteiro. Encontrado pelo novo `qa:layout`.

## Novidades

- **Guia de primeiros passos:** na primeira abertura, sete passos destacam
  projetos, nova tarefa, Tabela, views, filtros e menus. Pode ser pulado e
  revisto em **Ajuda > Guia de primeiros passos**. Quem atualizar de uma versão
  anterior também o verá uma vez.
- **Criar tarefas ficou mais claro:** a tela inicial ganhou **Criar primeiro
  projeto**; um projeto vazio mostra **Criar primeira tarefa**; o botão do
  formulário passou a **+ Adicionar tarefa**; e Kanban e Gantt ganharam
  **+ Nova tarefa**, que abre a Tabela com o campo pronto para digitar.
- **Clicar fora fecha:** diálogos, o painel **Opções** do Gantt, o histórico do
  plano de referência e a lista **Responsável** dos filtros fecham ao clicar
  fora deles, como os menus já faziam.

## Melhorias de interface

- Localizar e filtrar: a busca por texto fica sempre visível e os demais
  filtros abrem pelo botão **+ Filtros**, que mostra quantos estão ativos. A
  escolha de abrir ou recolher fica lembrada, e a Tabela ganha cerca de 70 px
  de altura útil com o painel recolhido. **Limpar filtros** só aparece quando há
  filtro aplicado.
- Seleção na Tabela: **Travar datas**, **Destravar datas** e **Limpar
  seleção** aparecem na linha abaixo do título. Antes, um grupo separado
  surgia na barra e empurrava a tabela de 5 a 62 px, conforme a largura.
- O rótulo e o valor de **Responsável** nos filtros passam a ter o mesmo
  tamanho dos demais campos.
- O aviso "dependências serão revisadas" no seletor de tarefa-pai e a contagem
  de tarefas do Kanban agora aparecem traduzidos com o app em inglês.

## Qualidade e manutenção

- Novo `npm run qa:full`: um único comando roda todos os gates do CI, as
  verificações de layout e contraste e a comparação visual com a referência
  aprovada, gerando um relatório em `.local/qa/`. Passa a ser obrigatório no
  runbook antes de gerar uma versão.
- As verificações de rolagem, seleção e contraste nos temas claro e escuro
  agora rodam também no **Windows quality gate** (`npm run qa:ui`).
- O CI de `main` reaproveita a aprovação do Pull Request quando o commit do
  merge tem o mesmo conteúdo testado, repetindo só a auditoria npm e o índice
  documental (ADR 035). O intervalo entre o merge e a publicação cai de cerca de
  11 minutos para cerca de 1.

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
