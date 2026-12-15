# ADR 034 — Tema escuro e preferência de aparência

## Status

Aceito em 2026-12-15, para a v0.4.0.

## Contexto

A interface tinha apenas o tema claro, com 639 cores fixas espalhadas pelo CSS.
A consolidação da v0.4.0 (PR #51) trocou essas cores por 161 tokens nomeados
por função (`--bg-*`, `--text-*`, `--line-*`, `--graphic-*`), o que permite
redefinir a paleta inteira sem tocar nas regras. O Windows já oferece modo
escuro e parte das pessoas trabalha com ele o dia todo.

O Gantt usa a biblioteca SVAR, que tem temas próprios (`Willow` e
`WillowDark`). O relatório PDF é gerado pelo pdfmake com cores próprias e é
pensado para impressão.

## Decisão

- **Preferência de aparência** com três valores: **Sistema** (padrão), **Claro**
  e **Escuro**. Sistema acompanha `prefers-color-scheme` do Windows/WebView2,
  inclusive quando ele muda com o aplicativo aberto.
- A escolha fica no menu **Preferências**, que substitui o antigo menu
  **Idioma** e reúne as seções Idioma e Tema.
- A preferência é salva no `localStorage` do WebView2 com a chave
  `chrono-project.theme`, como o idioma. Valor ausente, inválido ou
  armazenamento indisponível resultam em Sistema.
- O tema efetivo é aplicado como `data-theme="dark"` na raiz do documento antes
  da primeira renderização, evitando um flash claro na abertura.
- `src/app/theme-dark.css` redefine os tokens sob `:root[data-theme="dark"]`.
  Os valores foram derivados por função a partir do tema claro: fundos invertem
  a luminosidade numa faixa escura; textos mantêm no mínimo 4,5:1 sobre a
  superfície escura mais clara; bordas mantêm um mínimo perceptível. Ajustes
  manuais (barras do Gantt, placeholders, itens desativados, acentos de latão,
  fins de semana e feriados no Gantt) ficam no fim do arquivo.
- O Gantt alterna entre `Willow` e `WillowDark` conforme o tema efetivo.
- O PDF continua claro em qualquer tema.
- Regras novas devem usar tokens; cores literais só em ajustes documentados do
  tema escuro.

## Compatibilidade e dados

Sem impacto em schema SQLite, migrations, `.chronoproject`, backups, diretórios
de dados ou updater. Instalações existentes abrem em Sistema; quem usa o
Windows em modo escuro verá o tema escuro na primeira abertura da v0.4.0.
Funciona offline.

## Consequências

- O aplicativo respeita o modo escuro do Windows sem configuração.
- Toda cor nova precisa de um token com valor nos dois temas; o harness visual
  e a auditoria de contraste devem cobrir os dois.
- A mesma revisão corrigiu o contraste baixo que já existia no tema claro
  (textos secundários, bordas finas, desativados e rótulos do Gantt).
- O menu **Exibir** foi removido; Tabela, Kanban e Gantt são alternados pelo
  trilho lateral.

## Alternativas consideradas

- **Apenas Claro/Escuro, sem Sistema:** obrigaria a pessoa a repetir no
  aplicativo uma escolha que já fez no Windows.
- **Botão de alternância na barra superior:** mais rápido, mas o estado atual
  fica menos explícito e ocupa espaço da barra de título.
- **Filtro de inversão de cores (`filter: invert`)** ou geração automática sem
  revisão: distorce a marca, as cores semânticas e o Gantt.
- **PDF escuro:** desperdiça tinta e foge do uso de impressão.

## Validação

- testes unitários da preferência (padrão, valor inválido, armazenamento
  indisponível, acompanhamento do Windows) e do menu Preferências;
- auditoria de contraste em todas as telas do harness visual nos dois temas,
  sem textos abaixo de 4,5:1, desativados abaixo de 3:1 ou bordas abaixo do
  mínimo;
- comparação visual do tema claro com a `main`;
- validação manual no aplicativo: troca imediata, persistência ao reabrir e
  acompanhamento do Windows em Sistema.

## Referências

- [ADR 032 — Localização da interface](032-interface-localization.md), mesmo
  modelo de preferência local;
- `docs/branding.md`, convenção dos tokens por função;
- PR #51 (tokens) e o PR do tema escuro da v0.4.0.
