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
