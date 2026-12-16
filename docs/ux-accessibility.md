# Auditoria de UX e acessibilidade

Os menus superiores seguem o comportamento esperado de uma aplicação desktop:
somente um permanece aberto, `Esc` fecha e devolve o foco ao comando, e um
clique fora da barra fecha qualquer menu aberto sem executar ações.

## Escopo

Esta auditoria fecha o incremento local de UX e acessibilidade da Fase 7. Ela
abrange a interface desktop em português e inglês, navegação por teclado, semântica
exposta pelo WebView2, foco, legibilidade e comportamento na largura mínima da
janela. Não altera regras de negócio, schema SQLite nem dados do usuário.

O resultado é uma verificação técnica orientada pelos requisitos do
`AGENTS.md`; não deve ser apresentado como certificação formal de conformidade
com WCAG.

## Direção visual para futuras revisões

As próximas revisões de UI devem reduzir a aparência de dashboard genérico e
construir uma linguagem reconhecível do Chrono Project. Isso inclui densidade de
aplicação desktop, tokens próprios, hierarquia mais característica e detalhes
inspirados em precisão e cronologia, sem transformar a interface em decoração
temática.

Evitar cartões, `pills`, gradientes, sombras e grandes espaçamentos aplicados
automaticamente apenas porque são recorrentes em templates ou aplicações
geradas por IA. Cada escolha visual deve ter função clara e permanecer coerente
nas três views.

Essa diferenciação continua subordinada aos critérios desta auditoria: contraste,
foco visível, nomes acessíveis, alternativas ao arrasto, redução de movimento,
largura mínima, escalas do Windows e legibilidade com projetos densos.

## Correções incorporadas

- A janela Windows usa uma barra de título integrada ao Chrono Project, com
  região de arraste nativa e comandos nomeados para minimizar,
  maximizar/restaurar e fechar. Os controles preservam foco visível e o duplo
  clique na área livre alterna o estado maximizado.
- O caminho crítico pode ser ativado por projeto por um switch com `role` e
  `aria-checked` no cabeçalho, ao lado do plano de referência. O botão de
  informação e a primeira ativação abrem um diálogo com foco preso e fechamento
  por `Esc`. O diagrama descreve uma bifurcação e convergência reais, com título
  e descrição acessíveis. A meta
  automática é textual e o diagrama de múltiplos caminhos possui explicação
  equivalente; os indicadores não dependem apenas de cor. O resumo apresenta
  **Término previsto**, **Meta final** e **Margem global** como informações
  distintas. Quando o cálculo não está disponível, o diálogo informa o motivo
  exato e a ação necessária, como adicionar dependências entre tarefas
  programadas.

- Um link **Ir para o conteúdo principal** permite ignorar a lista de projetos.
- O projeto selecionado expõe `aria-current="page"`.
- A Tabela possui legenda acessível e os botões de hierarquia e detalhes
  expõem o estado aberto por `aria-expanded`.
- A única barra horizontal da Tabela pode receber foco e permanece disponível
  sem percorrer a lista até a última tarefa. A barra nativa concorrente fica
  oculta, preservando touchpad e `Shift` + roda.
- Tabela e Kanban oferecem menus de tarefa por clique direito e por botão
  acessível. Setas, `Home`, `End` e `Esc` controlam o menu e o foco retorna ao
  acionador. Caixas de texto usam o menu claro do Chrono com recortar, copiar,
  colar e selecionar tudo antes das ações da tarefa. Outros controles de
  formulário usam o mesmo menu visual para copiar o valor; falhas do clipboard
  geram alerta textual, e o foco retorna ao controle de origem.
- Cada linha da Tabela expõe alterações pendentes, salvamento e erro por um
  indicador compacto com nome acessível e tooltip, sem depender apenas da cor.
  O estado normal não repete o texto **Salva**; o botão **Salvar** permanece
  disponível somente enquanto existir uma alteração pendente.
- Reordenação e menu de ações compartilham uma única faixa horizontal, mantendo
  alvos com nome acessível e reduzindo a altura ocupada pela coluna.
- A ajuda do código visual pode receber foco e está associada à sua explicação.
- A contagem dos filtros anuncia alterações de forma não interruptiva. O botão
  **+ Filtros** informa `aria-expanded` e o número de filtros ativos.
- As abas Tabela, Kanban e Gantt preservam navegação por setas, `Home` e `End`.
- Menus superiores fecham com `Esc` e devolvem o foco ao título do menu.
- Janelas que abrem sobre a interface fecham ao clicar fora delas: menus,
  menus de contexto, a lista **Responsável** dos filtros, o painel **Opções** do
  Gantt, o histórico do plano de referência e os diálogos. Nos diálogos, o
  clique precisa começar e terminar no fundo, para que arrastar uma seleção de
  texto não feche a janela; diálogos ocupados com uma operação não fecham.
- O guia de primeiros passos é um diálogo com foco preso: `Esc`, clique fora
  ou **Pular guia** o encerram, o foco começa em **Próximo** e cada passo
  informa sua posição (“Passo 2 de 7”). A área destacada não depende só de cor:
  o texto do cartão nomeia a região.
- O menu **Ajuda > Atalhos de teclado**, também acessível por `Ctrl+/`, reúne
  somente comandos realmente disponíveis na aplicação.
- Os detalhes de uma tarefa podem ser recolhidos com `Esc`; o foco retorna ao
  botão **Detalhes** da mesma linha.
- Diálogos modais movem o foco para uma ação segura, prendem `Tab`/`Shift+Tab`,
  fecham com `Esc` quando permitido e restauram o foco ao acionador.
- A confirmação destrutiva de restauração começa em **Cancelar**.
- O Kanban mantém o seletor **Status** como alternativa ao arrastar, anuncia a
  gravação e apresenta datas no formato `DD/MM/AAAA`. O destino do arraste é
  realçado; a alça dedicada usa Pointer Events, validados no WebView2 real.
- A conclusão de uma atividade usa um diálogo modal comum à Tabela, ao Kanban e
  ao Gantt. O diálogo expõe em texto os dados já preenchidos, prende e restaura
  o foco, aceita cancelamento por `Esc` e só então grava **Concluída** com 100%
  e a data real. A reabertura usa o mesmo padrão e solicita o novo progresso.
- O Gantt mantém o inspetor nativo como alternativa aos gestos. Em tarefas
  automáticas, mover a barra ajusta o lag FS; a borda esquerda permanece
  protegida, a direita altera a duração e tarefas-resumo não têm edição direta.
  Tarefas manuais anunciam **Datas travadas**, bloqueiam os gestos e continuam
  editáveis por valores exatos no inspetor.
- Feedback visível e região de status anunciam gravação, limites FS e quantidade
  de lags alterados. No Gantt, botões **Desfazer**/**Refazer** complementam o
  histórico unificado de Tabela, Kanban e Gantt, acessível por `Ctrl+Z` e
  `Ctrl+Shift+Z`. Campos de texto mantêm o desfazer nativo.
- Uma linha com alteração ainda não gravada usa um filete âmbar e um realce
  discreto apenas na célula da tarefa; a tabela inteira não é pintada como erro.
- A seleção em massa oferece botões nomeados para travar e destravar datas, na
  linha abaixo do título da Tabela, sem alterar a altura da barra;
  `Ctrl+Shift+L` fornece o mesmo comando fora de campos editáveis.
- Relações com tarefa-resumo abrem uma prévia modal do impacto, com foco preso,
  cancelamento por `Esc` e datas anteriores/novas apresentadas em texto.
- O seletor de predecessoras oferece pesquisa nomeada, checkboxes, indicação
  textual de tarefas-resumo, relações já existentes e prévia em texto. O menu
  **Editar** expõe Desfazer/Refazer com atalhos e descrição da operação.
- O menu de contexto do Gantt é o fluxo principal para adicionar predecessora
  FS e excluir uma relação. A lista aceita folhas e resumos como origem, mantém
  somente folhas como destino e `Esc` fecha esse menu.
- Textos operacionais e auxiliares deixaram de depender de tamanhos entre 7 e
  9 px; cores secundárias ganharam contraste e o modo de cores forçadas recebe
  contornos explícitos.
- A preferência de redução de movimento continua respeitada.
- Desde a v0.4.0, os temas claro e escuro passam por auditoria automática de
  contraste nas telas de referência do harness visual: texto com pelo menos
  4,5:1, itens desativados com pelo menos 3:1 e bordas finas perceptíveis. O
  tema **Sistema** acompanha o modo claro/escuro do Windows (ADR 034). A
  auditoria é versionada como `npm run qa:contrast`, percorre todas as cenas
  do harness nos dois temas e roda no **Windows quality gate**
  ([environment.md](environment.md#verificações-automáticas-de-interface)).
- O símbolo da marca é decorativo (`alt=""`); o nome permanece na barra de
  título integrada e a função de expandir a barra lateral possui nome acessível
  **Mostrar projetos**. A remoção do placeholder `PF` não elimina informação
  necessária para tecnologia assistiva.

## Evidências

Em 08/09/2026, o E2E desktop passou também nas densidades simuladas de 125% e
150%, com viewport mínimo de 960 × 640: sem rolagem horizontal global, abas
Tabela/Kanban/Gantt disponíveis e diálogo de atalhos operável e fechando com
`Esc`. A árvore de acessibilidade do WebView2 expôs os landmarks **Projetos**,
**Lista de projetos**, **Menu principal**, conteúdo principal e as três abas.

Essa automação verifica a estrutura consumida por tecnologia assistiva, mas não
ouve a síntese do Narrador. A passagem manual com Narrador continua necessária
para avaliar pronúncia, ordem auditiva e clareza das mensagens dinâmicas.

Os 117 testes abaixo representam a auditoria histórica de UX. A validação
consolidada de 08/09/2026 contém 122 testes regulares e 3 cenários desktop reais,
conforme [webview2-testing.md](webview2-testing.md). Narrador e escalas em VM
continuam sem nova evidência.

- 117 testes TypeScript/React regulares, incluindo foco preso e restaurado em
  diálogo, fechamento de menu com `Esc`, projeto atual, legenda da Tabela,
  menu de atalhos, fechamento dos detalhes, arraste no Kanban, edição temporal
  do Gantt, conclusão pelo marcador, ajuste automático de lag FS, normalização
  de dia não útil e menus de contexto de tarefa/dependência,
  recálculo interno de resumo e criação visual de FS.
- A árvore de acessibilidade da janela Tauri real expôs os landmarks
  **Projetos**, **Menu principal** e **principal**, a tablist das três views, os
  filtros nomeados e a Tabela com sua legenda.
- O executável local recompilado foi inspecionado maximizado sem recortes dos
  controles principais.
- No executável Tauri/WebView2 real, um cartão foi movido entre colunas do
  Kanban e restaurado; a borda final de uma tarefa com predecessora foi ampliada
  e o cronograma foi restaurado para confirmar persistência no SQLite.
- Em `1024 × 720` e na largura mínima de `960 px`, documento e `body` mantiveram
  a mesma largura do viewport, sem rolagem horizontal global. A Tabela conserva
  rolagem própria porque todas as colunas permanecem disponíveis.

Os gates completos e seus comandos ficam em [environment.md](environment.md).

## Alternativas acessíveis por visualização

| Interação visual | Alternativa disponível |
| --- | --- |
| Arrastar cartão no Kanban | Seletor **Status** no próprio cartão |
| Ler progresso por cor | Percentual textual no cartão e na Tabela |
| Seguir dependência no Gantt | Seletor de dependência e dados equivalentes na Tabela |
| Editar barra temporal | Inspetor com campos nativos de início e duração |
| Identificar conflito por destaque | Mensagem textual na linha e resumo de conflitos |

## Roteiro manual para o release

Na VM Windows limpa:

1. pressione `Tab` a partir da janela e confirme foco visível no link de salto e
   nos controles seguintes;
2. use o link de salto e confirme que o foco chega ao conteúdo principal;
3. abra **Arquivo**, navegue até uma ação e use `Esc`;
4. pressione `Ctrl+/`, percorra o menu de atalhos e feche-o com `Esc`;
5. abra os detalhes de uma tarefa, entre em um campo e use `Esc`; confirme que
   os detalhes fecham e o foco retorna ao botão **Detalhes**;
6. abra um diálogo de importação ou template, percorra-o com `Tab` e
   `Shift+Tab`, feche com `Esc` e confirme o retorno do foco;
7. percorra Tabela, Kanban e Gantt com setas, `Home` e `End`;
8. no Kanban, altere uma tarefa pelo seletor **Status**, sem arrastar;
9. confira a interface com escala do Windows em 125% e 150%, quando disponíveis.

## Limites conhecidos

- O renderer SVAR fornece a camada visual do Gantt. As informações essenciais
  e a edição permanecem disponíveis nos controles nativos do Chrono Project e na
  Tabela, que é a interface acessível de referência.
- A simulação automatizada de 125%/150% foi aprovada. Ainda é necessário repetir
  no instalador com a escala real do Windows e ouvir o Narrador na VM limpa.
- O harness automatizado passou localmente com isolamento e permanece
  diagnóstico até validação em VM/CI; o gate obrigatório continua em camadas.
