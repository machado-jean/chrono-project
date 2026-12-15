# Chrono Project — próxima versão

Este é o rascunho vivo da próxima versão após a v0.3.0. Não reutilizar itens já
publicados; a nota histórica correspondente está em
[v0.3.0.md](v0.3.0.md).

## Escopo ainda não confirmado

- melhorias de UX priorizadas a partir de atritos reproduzíveis em uso real;
- atualização do catálogo WinGet para uma versão posterior, após a conclusão ou
  orientação da fila atual da Microsoft;
- instrumentação de testes e massa sintética para medir desempenho sem
  telemetria nem envio de dados pessoais.

O plano de priorização, critérios e limites está em
[post-v0.3.0-improvement-plan.md](../post-v0.3.0-improvement-plan.md).

## Atualizações do aplicativo

- nova opção **Ajuda > Verificar atualizações ao abrir o Chrono Project**,
  marcada por padrão; desmarcada, o aplicativo não consulta o GitHub ao abrir;
- quando a verificação ao abrir encontra uma versão nova, um indicador aparece
  em **Ajuda** e o menu não é mais aberto sozinho;
- **Ajuda > Verificar atualizações** continua disponível para consultar quando
  a pessoa quiser;
- política de privacidade, ADR 020, arquitetura e solução de problemas
  passam a descrever a consulta ao abrir.

## Interface e acessibilidade

- rolagem corrigida em janelas estreitas ou baixas: os filtros voltam a ficar
  fixos abaixo do menu e, na Tabela, os títulos de colunas ficam logo abaixo
  deles. O espaço de rolagem passa a acompanhar a altura real do cabeçalho do
  projeto, e textos ocultos para leitores de tela deixaram de alongar a página;
- no Gantt, o painel **Inspecionar tarefa** desce para baixo do gráfico quando
  a área fica estreita e cabe na parte visível, sem esconder os títulos; em
  áreas muito estreitas, o Gantt mostra a linha do tempo em vez de só a lista,
  e a barra horizontal acompanha a largura real da linha do tempo;
- a grade de filtros se ajusta à largura real da área, sem cortar campos nem
  criar rolagem horizontal na página;
- no Kanban, cada coluna rola as próprias tarefas e o quadro rola apenas na
  horizontal, sem colunas curtas sumindo; o selo **Resumo** foi para o lado da
  prioridade e não corta mais o título em colunas estreitas;
- o menu **Exibir** foi removido: Tabela, Kanban e Gantt são alternados pelo
  trilho lateral, que já fazia a mesma função;
- o botão **Ajuda > Atalhos de teclado** segue o mesmo padrão dos demais
  botões do menu, com o atalho `Ctrl + /` em destaque discreto;
- contraste revisado no tema claro, verificado por auditoria automática em
  todas as telas de referência:
  - textos secundários (descrições, contadores, rótulos de filtro, "Datas
    derivadas", estados vazios) passam a ter contraste mínimo de 4,5:1;
  - bordas e divisórias finas (menus, tabela, histórico, barra superior e
    grade do Gantt) ficaram mais visíveis;
  - itens desativados (desfazer/refazer, setas de navegação, cadeado,
    progresso calculado) ficaram mais legíveis sem perder o aspecto de
    desativados;
  - no Gantt, a barra de tarefa ficou um pouco mais escura para o rótulo
    branco, e o rótulo da barra-resumo dourada passou a ser escuro;
  - o rótulo "OFF" do caminho crítico desligado passou a ser escuro sobre o
    trilho cinza;
- **modo escuro**: novo menu **Preferências** (substitui o menu Idioma) com as
  seções Idioma e Tema; o tema pode ser **Sistema** (padrão, acompanha o
  Windows), **Claro** ou **Escuro**, com troca imediata e escolha salva só
  neste computador. O Gantt usa a variante escura da biblioteca SVAR; o PDF
  continua claro. Decisão registrada no ADR 034.
- **idioma pelo sistema**: **Preferências > Idioma** ganhou a opção **Sistema**
  (padrão), que acompanha o idioma do Windows; se ele não for português nem
  inglês, a interface usa English (antes era Português). Quem já escolheu um
  idioma mantém a escolha. ADR 032 revisado.

## Manutenção já integrada

- correção de advisories npm em ferramentas de desenvolvimento: `cross-spawn`
  7.1.2, `minimatch` 11.0.13 e `typescript-eslint` 8.75.0 (#46);
- atualizações consolidadas do Dependabot: `tokio` 1.54.1, `uuid` 1.29.0 e
  `zip` 9.4.1 na camada nativa; `vite` 8.4.2, `eslint` 10.16.0,
  `@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.3, `playwright-core`
  1.65.1 e demais ferramentas de lint (#47). Sem mudança funcional;
- Vitest 5.1.2 (major, no lugar do 4.1.12 e do PR #37 do Dependabot): só a
  ferramenta de testes muda, sem ajuste nos testes nem efeito no aplicativo;
- `playwright-core` 1.66.0 (Dependabot #52), usado pelo E2E desktop;
- correções do Gantt SVAR 2.8.5 e do pdfmake 0.3.16 (Dependabot #53) e Vite
  8.4.4;
- desenvolvimento: worktrees Git passam a abrir o banco de desenvolvimento do
  checkout principal (`CHRONO_PROJECT_DEV_DATA=worktree` mantém um banco
  isolado). Sem efeito no aplicativo instalado.

## Distribuição

- `ChronoProject.ChronoProject` publicado no catálogo WinGet em 14/12/2026
  (0.2.7); README com badge da versão no WinGet e comandos de instalação e
  atualização. Manifests 0.3.0 validados e instalados localmente.

## Otimização

- A interface passa a usar `chrono-mark-app.png` (256 px, 87 KB) em vez da
  matriz da marca de 1254 px (1,5 MB), reduzindo o frontend embutido no
  executável sem mudança visual.
- A folha de estilos da interface foi enxugada: 568 declarações que nunca
  chegavam a ter efeito foram removidas e as 639 cores fixas passaram a vir de
  161 tokens por função, base do modo escuro. A aparência permanece a mesma.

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
