# Plano de evolução pós-v0.3.0

## Propósito

Este plano organiza o próximo ciclo do Chrono Project após a publicação da
v0.3.0. A ordem deliberada é:

1. aperfeiçoar a experiência de uso com dados e fluxos reais;
2. atualizar a distribuição pelo WinGet, hoje defasada em relação ao release;
3. medir e evoluir desempenho quando houver uso por um grupo maior de pessoas.

Não é um compromisso de escopo fechado nem autoriza mudanças diretas em `main`.
Cada incremento continua exigindo branch temática, documentação, testes, Pull
Request e o **Windows quality gate**.

## Princípios do ciclo

- Preservar o caráter local-first: não introduzir telemetria, conta, backend ou
  envio automático de dados para medir uso.
- Priorizar atritos observáveis em tarefas reais sobre redesign amplo ou
  tendências visuais.
- Manter Tabela, Kanban e Gantt como projeções da mesma fonte de verdade.
- Tratar acessibilidade, teclado, escala do Windows, títulos longos e projetos
  densos como critérios de UX, e não como acabamento posterior.
- Otimizar com perfil e orçamento mensurável; não trocar dependências ou
  reescrever renderizadores apenas por hipótese.

## Prioridade 1 — UX e produtividade

**Estado:** próximo incremento recomendado.

### Objetivo

Reduzir esforço, ambiguidade e deslocamento visual nas operações frequentes de
planejar, navegar, editar e compreender o cronograma.

### Descoberta antes de implementar

1. Reunir observações de uso em projetos reais: ação tentada, contexto, resultado
   esperado, resultado obtido e impacto.
2. Classificar cada achado como navegação, edição, feedback, densidade,
   acessibilidade ou consistência entre views.
3. Reproduzir o fluxo com uma massa representativa — hierarquia de cinco níveis,
   títulos longos, muitas predecessoras, datas e filtros ativos.
4. Converter somente problemas reproduzíveis em Issues ou incrementos pequenos.

Não usar dados de projetos pessoais em Issues públicas. Um relato deve omitir
nomes, responsáveis e conteúdo confidencial, conforme `SECURITY.md` e os
formulários do repositório.

### Primeira rodada de revisão

- **Tabela:** legibilidade de colunas, cabeçalho/filtros fixos, edição inline,
  altura de linhas, seleção e retorno visual de alterações.
- **Gantt:** área útil, escala, rolagens, legenda discreta, inspeção e leitura de
  dependências/criticidade sem esconder as barras.
- **Kanban:** densidade, ordem das tarefas, alternativa por teclado ao arrastar e
  correspondência com os filtros compartilhados.
- **Navegação e diálogos:** fechamento previsível, foco restaurado, `Esc`,
  menus contextuais e mensagens de erro específicas.
- **Ambiente Windows:** 100%, 125% e 150% de escala; janela reduzida; contraste,
  foco visível e navegação exclusivamente por teclado.

### Critérios de saída do incremento UX

- cada mudança resolve um fluxo ou problema descrito e reproduzível;
- Tabela, Kanban e Gantt preservam a mesma tarefa, filtro e resultado de edição;
- há teste automatizado quando o comportamento for estável e testável, além de
  roteiro manual para layout/escala;
- não há regressão de atalhos, foco, contraste, rolagem nem largura mínima;
- `docs/user-guide.md`, `docs/views.md` e `docs/ux-accessibility.md` são
  revisados conforme o alcance da mudança.

### Propostas iniciais para triagem

Estas propostas não são escopo confirmado. A primeira a avançar deve ser a que
tiver maior impacto comprovado e menor risco de regressão.

| Proposta | Problema que busca resolver | Forma mínima | Como validar |
| --- | --- | --- | --- |
| Densidade controlada da Tabela | Projetos grandes competem por espaço vertical e horizontal. | Preferência Compacta/Confortável aplicada só à apresentação, sem esconder dados. | Comparar leitura, edição e foco em 100%, 125% e 150%. |
| Colunas persistentes | Cada projeto pode pedir outra largura, mas ajustes manuais não devem se perder. | Larguras redimensionáveis com limites seguros e preferência local por view. | Reabrir projeto/app, alternar views e testar título longo. |
| Faixa contextual do Gantt | Escala, legenda e ações podem disputar a área das barras. | Agrupar controles secundários em **Opções**, preservando escala e ajuda visíveis. | Janela reduzida, teclado, rolagem e inspeção de dependências. |
| Feedback discreto de alterações | Autosave deve ser compreensível sem deslocar controles nem gerar notificações ruidosas. | Indicador textual temporário, erro persistente e foco intacto. | Editar texto, data, predecessor e status; simular falha de gravação. |
| Navegação de hierarquia | Árvores profundas exigem retornar à linha-pai e entender contexto rapidamente. | Caminho/nível legível e ações de expandir/recolher que não alterem seleção. | Cinco níveis, títulos longos, seleção múltipla e navegação por teclado. |
| Filtros como contexto | O usuário deve saber quando uma lista está reduzida e restaurar o estado sem procurar. | Contagem, resumo de filtros ativos e limpar filtros sem criar nova área grande. | Aplicar combinações na Tabela, Kanban e Gantt e trocar de view. |

Propostas que exigirem novo modelo persistido, comandos globais ou alteração de
contratos de teclado devem passar por uma decisão de escopo antes de codificar.

## Prioridade 2 — WinGet

**Estado:** distribuição defasada; depende da fila de revisão da Microsoft.

A submissão existente é do pacote `ChronoProject.ChronoProject` na versão
`0.2.7`. Ela não atualiza automaticamente para a v0.3.0 e a demora de revisão
não é um defeito do instalador nem pode ser acelerada pelo repositório do
Chrono Project.

### Fluxo proposto

1. Acompanhar o PR existente no `microsoft/winget-pkgs`; responder apenas a
   validações ou pedidos concretos de mantenedores/bots.
2. Não abrir submissões duplicadas enquanto a versão `0.2.7` estiver ativa na
   mesma fila, salvo orientação explícita de um mantenedor do WinGet.
3. Após a primeira aprovação/publicação, validar em uma máquina limpa:
   `winget show ChronoProject.ChronoProject` e instalação/desinstalação
   silenciosa.
4. Preparar uma submissão separada para a v0.3.0 usando a URL imutável do
   instalador padrão, o SHA-256 publicado e os manifests versionados em
   `packaging/winget/`.
5. Registrar no `docs/winget.md` a URL, o estado e a evidência da submissão,
   sem prometer prazo de revisão externo.

O instalador offline permanece como alternativa no GitHub Releases; o manifesto
WinGet deve apontar ao instalador padrão, conforme a decisão de distribuição.

### Critérios de saída

- manifesto da versão publicada é validado por `winget validate`/WingetCreate;
- hash, URL, publisher e desinstalação silenciosa foram conferidos;
- o catálogo exibe a versão esperada após a aprovação externa;
- documentação PT-BR/English registra o estado real, inclusive quando a fila
  ainda estiver pendente.

## Prioridade 3 — Desempenho e validação por uso ampliado

**Estado:** preparar medição; otimizações estruturais somente após evidência.

Uma máquina de desenvolvimento potente não representa computadores de usuários
nem projetos grandes. Ao mesmo tempo, um único relato não basta para decidir
virtualização, cache ou uma troca de biblioteca.

### Coleta responsável de evidências

- Convidar pessoas a usarem cópias de teste com dados próprios ou uma massa
  sintética fornecida pelo projeto; participação é voluntária.
- Registrar manualmente, sem telemetria: versão, edição do Windows, escala,
  RAM/CPU aproximadas, tamanho do projeto, view, ação, tempo percebido e se o
  atraso é repetível.
- Quando necessário, orientar o envio de logs locais minimizados e sem banco,
  exportação ou nomes de tarefas.
- Consolidar achados em Issues com etiquetas `area: performance` e
  `status: needs-reproduction` antes de priorizar correções.

### Cenários de referência

| Cenário | Volume | Operações a observar |
| --- | ---: | --- |
| Uso cotidiano | 50–200 tarefas | abrir projeto, editar, filtros, alternar views |
| Projeto denso | 500–1.000 tarefas | expandir/recolher árvore, Tabela, Gantt, busca e seleção |
| Workspace amplo | até 10.000 tarefas | abertura, troca de projeto, persistência e backup |

Para cada cenário, medir tempo de resposta percebido e, quando aplicável,
tempo de execução com o orçamento automatizado existente. Expandir a suíte de
desempenho somente com um limite e uma regressão concreta a proteger.

### Hipóteses a verificar, não assumir

- renderização de muitos controles inline e predecessoras na Tabela;
- recálculo ou construção de candidatos disparados por interações de leitura;
- expansão/recolhimento de subárvores extensas;
- escala temporal, dependências e layout do Gantt;
- consultas SQLite, serialização e atualizações de estado acima do subgrafo
  efetivamente afetado.

### Critérios de saída do primeiro ciclo de desempenho

- existe uma linha de base reproduzível em massa sintética e ao menos uma
  máquina de perfil intermediário;
- cada gargalo confirmado tem rastreio, cenário e medição antes/depois;
- nenhuma otimização muda sem teste as regras de scheduler, persistência ou a
  consistência entre views;
- as metas de 1.000 tarefas por projeto e 10.000 por workspace de `AGENTS.md`
  são reavaliadas com evidência, não apenas declaradas.

## Decisões e acompanhamento

| Frente | Próxima ação concreta | Evidência para avançar |
| --- | --- | --- |
| UX | Abrir inventário de atritos com massa representativa. | Problema reproduzível e critério de aceite. |
| WinGet | Acompanhar a submissão 0.2.7 e preparar a 0.3.0 sem duplicar fila. | Estado público do PR e manifesto validado. |
| Desempenho | Preparar massa sintética e formulário de relato sem dados pessoais. | Linha de base em máquina não potente e gargalo repetível. |

Qualquer alteração de escopo — por exemplo, telemetria opt-in, suporte a outro
sistema operacional ou uma nova biblioteca de Gantt — requer discussão própria
e, se arquiteturalmente relevante, um ADR antes da implementação.
