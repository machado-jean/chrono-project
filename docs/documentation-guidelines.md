# Diretrizes de documentação

Regras para escrever e manter a documentação do Chrono Project de forma que
pessoas e agentes de IA encontrem a informação certa gastando o mínimo de
leitura. Complementam a
[política de idiomas](documentation-language-policy.md), que define os pares
PT-BR/English, e o [índice](README.md), que cataloga cada arquivo.

## Conteúdo

- Princípios
- Tipos de documento
- Tamanho e divisão
- Formatação e largura de linha
- Escrita
- Instruções para agentes
- Manutenção
- Checklist antes do commit
- Fontes

## Princípios

1. **Pouco e com sinal alto.** Cada parágrafo precisa justificar o custo de
   leitura. O contexto de um agente é um recurso compartilhado com o código e
   a conversa; texto redundante reduz a atenção ao que importa.
2. **Uma fonte por fato.** Cada regra vive em um único lugar canônico (em geral
   o `AGENTS.md` ou um documento de `docs/`) e os demais apontam para ela. Cópia
   envelhece e gera contradição.
3. **Ponteiro em vez de cópia.** Prefira um caminho de arquivo, uma seção ou um
   comando que o leitor abre quando precisar, em vez de colar o conteúdo.
4. **Concreto e verificável.** “Rodar `npm run check` antes do commit” em vez
   de “testar as mudanças”; “handlers ficam em `src-tauri/src/commands.rs`” em
   vez de “manter organizado”.
5. **Nada que o leitor já sabe.** Não explicar o que é Markdown, React ou
   SQLite; documentar só o que é próprio do projeto.

## Tipos de documento

Cada arquivo tem um único propósito, seguindo o modelo Diátaxis:

| Tipo | Responde | Exemplos no projeto |
| --- | --- | --- |
| Guia de uso | Como fazer uma tarefa específica? | `user-guide.md`, `release-runbook.md`, `troubleshooting.md` |
| Referência | Como é exatamente? | `data-model.md`, `code-map.md`, `import-export.md` |
| Explicação | Por que é assim? | `architecture.md`, `scheduling.md`, ADRs |
| Instrução de agente | O que o agente deve fazer aqui? | `CLAUDE.md`, `.claude/rules/`, `.claude/agents/` |

Misturar tipos no mesmo arquivo (por exemplo, um passo a passo dentro de uma
ADR) dificulta a busca. Quando um texto cresce em outra direção, crie um
documento novo e ligue os dois.

## Tamanho e divisão

| Arquivo | Limite | Motivo |
| --- | --- | --- |
| `CLAUDE.md` | até 200 linhas | Carregado em toda sessão; arquivos maiores reduzem a aderência. |
| `.claude/rules/*.md` | até ~60 linhas | Carregado ao abrir arquivos da área; deve ser um resumo com ponteiros. |
| `.claude/agents/*.md` | até ~80 linhas | Prompt de sistema do subagente. |
| Documento de `docs/` | meta de 400 linhas; dividir ao passar de 500 | Leitura integral barata e revisão viável. |
| ADR | até ~120 linhas | Uma decisão por arquivo. |

- Arquivos com mais de 100 linhas abrem com um resumo de uma ou duas frases e
  uma lista de seções, para que uma leitura parcial já mostre o escopo.
- Os títulos são a navegação: devem ser únicos e descritivos o bastante para
  que `grep -n '^#' arquivo.md` sirva de sumário.
- Ao dividir, o arquivo original vira visão geral com links diretos para as
  partes. Mantenha as referências a um nível de profundidade: o índice aponta
  para o detalhe, e o detalhe não exige abrir um terceiro arquivo.
- `AGENTS.md`, `docs/roadmap.md` e `docs/environment.md` são exceções
  conhecidas. Não aumentá-los; ao mexer neles, preferir mover seções inteiras
  para documentos próprios.

## Formatação e largura de linha

- Quebrar a prosa em **80 colunas**. Tabelas, URLs, blocos de código e linhas
  com marcação longa podem passar do limite.
- Ao reescrever um parágrafo, prefira quebrar no fim de frases ou orações
  (quebras semânticas). A mudança aparece em poucas linhas do diff.
- Usar títulos `#` em hierarquia contínua, sem pular níveis; um único `#` por
  arquivo.
- Listas para itens paralelos; listas numeradas só quando a ordem importa.
  Prosa para raciocínio encadeado.
- Tabelas para dados comparáveis com até quatro ou cinco colunas.
- Blocos de código sempre com a linguagem (`powershell`, `ts`, `rust`,
  `text`) e com comandos completos, copiáveis como estão.
- Caminhos com barra normal (`src/domain/tasks/task.ts`), mesmo em documentos
  sobre Windows, exceto quando o texto mostra um caminho real do Windows.
- Links com texto que descreve o destino: “ver a
  [política de idiomas](documentation-language-policy.md)”, nunca “clique
  aqui”.
- Negrito para no máximo um termo-chave por parágrafo; sem itálico decorativo
  nem caixa alta para ênfase.

## Escrita

- Frases curtas, voz ativa e presente: “o scheduler recalcula as sucessoras”.
- Comece pelo que o leitor precisa fazer ou saber; o contexto vem depois.
- Diga o que fazer, não só o que evitar, e explique o motivo quando a regra não
  for óbvia. O motivo permite aplicar a regra em casos não previstos.
- Um termo por conceito em todo o projeto: “tarefa-resumo”, “predecessora”,
  “dia útil”, “pacote `.chronoproject`”. Não alternar sinônimos.
- Evitar informação com prazo de validade (“a partir do mês que vem”,
  “recentemente”). Escrever a versão ou a data explícita, ou mover o histórico
  para o `CHANGELOG.md`, as notas de release ou as ADRs.
- Números, comandos, versões e caminhos sempre conferidos contra o repositório
  no momento da escrita.

## Instruções para agentes

Valem para `CLAUDE.md`, `AGENTS.md`, `.claude/rules/` e `.claude/agents/`.

- Escrever como para uma pessoa competente que acabou de chegar ao projeto: se
  ela ficaria em dúvida, o agente também ficará.
- Agrupar regras sob títulos e listas curtas; parágrafos densos são seguidos
  com menos consistência.
- Usar linguagem normal (“rodar X antes de Y”). Ênfase agressiva (“CRÍTICO”,
  “NUNCA EM HIPÓTESE ALGUMA”) faz modelos recentes exagerarem a regra.
- Uma regra nunca contradiz outra. Ao mudar uma regra no `AGENTS.md`, revisar
  o resumo correspondente em `CLAUDE.md` ou `.claude/rules/` no mesmo commit.
- Regra que só vale para parte do código vai para `.claude/rules/` com
  `paths:`; ela só entra no contexto quando a área é aberta.
- Regras que precisam ser garantidas viram hook ou permissão em
  `.claude/settings.json`; instrução em texto é orientação, não bloqueio.
- Comentários HTML (`<!-- ... -->`) no `CLAUDE.md` são removidos antes de
  chegar ao modelo e servem para notas de manutenção sem custo de contexto.
- Importações `@caminho` não economizam contexto: o arquivo importado é
  carregado junto. Preferir um ponteiro em texto quando o conteúdo só é útil
  às vezes.
- Exemplos curtos e canônicos ensinam melhor do que listas longas de casos.

## Manutenção

- Documento e código mudam no mesmo Pull Request (`AGENTS.md` §52).
- Ao criar, mover ou remover um arquivo, atualizar o [índice](README.md), o
  [mapa do código](code-map.md) quando houver módulo envolvido e o par
  English.
- Registros históricos (notas de release, ADRs aceitas, registros de
  validação) não são reescritos para seguir estas diretrizes.
- Revisar periodicamente as instruções de agentes em busca de regras
  obsoletas, caminhos inexistentes ou contradições. No Claude Code, o comando
  `/doctor prompt-audit` faz essa verificação.

## Checklist antes do commit

- [ ] O arquivo tem um único propósito e está no lugar certo.
- [ ] O conteúdo não duplica outra fonte; quando necessário, aponta para ela.
- [ ] Respeita o limite de tamanho do tipo e quebra a prosa em 80 colunas.
- [ ] Comandos, caminhos e versões foram conferidos no repositório.
- [ ] Par English atualizado e índice revisado.
- [ ] `npm run qa:full -- --only=docs` e `git diff --check` passaram.

## Fontes

- Anthropic, [How Claude remembers your project](https://code.claude.com/docs/en/memory):
  limite de 200 linhas, instruções concretas, estrutura e consistência.
- Anthropic, [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents):
  “menor conjunto possível de tokens de alto sinal”, recuperação sob demanda e
  nomes de arquivos como metadado.
- Anthropic, [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices):
  concisão, 500 linhas, sumário acima de 100 linhas, referências a um nível,
  terminologia consistente e nada com prazo de validade.
- Anthropic, [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/be-clear-and-direct):
  clareza, motivo das regras, instruções positivas e ênfase moderada.
- Answer.AI (Jeremy Howard), [llms.txt](https://llmstxt.org/): linguagem
  concisa, links com descrição e sem jargão não explicado.
- [Semantic Line Breaks](https://sembr.org/): quebras no fim de frases e
  orações e largura recomendada de 80 caracteres.
- Daniele Procida, [Diátaxis](https://diataxis.fr/): separação entre guias,
  referência e explicação.
- Google, [Developer documentation style guide](https://developers.google.com/style/highlights):
  voz ativa, presente e frases curtas.
