# ADR 035 — Reaproveitar no `main` o CI do Pull Request com conteúdo idêntico

## Status

Proposto em 2026-12-15 e aceito em 2026-12-16, com a implementação no workflow
`CI` (`.github/workflows/ci.yml`) e em `scripts/Find-ReusablePrApproval.ps1`.

## Contexto

O fluxo do projeto exige Pull Request para `main`, branch atualizada antes do
merge e squash merge. O workflow `CI` roda no Pull Request e de novo no push em
`main`, porque o squash cria um commit novo. O `PUBLISH_RELEASE.ps1` exige um CI
de `main` com sucesso no commit exato da tag.

Com a proteção de branch atualizada, o evento `pull_request` testa o commit de
merge do Pull Request com a `main` vigente. O commit gerado pelo squash tem a
mesma árvore de arquivos, byte a byte. O segundo quality gate repete cerca de
11 minutos de trabalho sobre um conteúdo já aprovado, e no release v0.4.0 isso
dobrou a espera entre o merge e a publicação.

O conteúdo não muda, mas o tempo muda: em 15 de dezembro de 2026 um advisory do
`semver` publicado entre o CI do PR #61 e o push em `main` fez o CI de `main`
falhar só na auditoria npm. Esse tipo de verificação depende da data e não da
árvore.

Uma proposta anterior (branch `chore/single-ci-release-flow`, outubro de 2026)
movia a validação de procedência para o Pull Request e foi descartada porque
contrariava a regra de CI em `main` exigida pelo publicador.

## Decisão

- O CI do Pull Request registra a árvore testada (`git rev-parse HEAD^{tree}` do
  commit de merge) num artefato da execução, junto com o número do PR e o SHA
  testado.
- No push em `main`, o workflow localiza o Pull Request do commit, a execução
  `pull_request` mais recente com sucesso e o artefato correspondente.
- Se a árvore do commit de `main` for idêntica à registrada e a execução do PR
  tiver passado, o job **Windows quality gate** conclui com sucesso sem repetir
  build, testes e E2E. Ele ainda executa as verificações que dependem da data:
  `npm audit --audit-level=low` e a validação do índice documental, ambas em
  segundos.
- Em qualquer divergência, ausência de artefato, PR sem sucesso ou push sem PR,
  o job executa o quality gate completo, como hoje.
- O nome do job e o resultado `success` no commit de `main` não mudam, então o
  `PUBLISH_RELEASE.ps1` e o `Check-ReleaseCi.ps1` continuam valendo sem ajuste.
  Tags continuam sem disparar o workflow.

## Implementação

- No `pull_request`, as etapas finais `Record tested tree` e `Upload tested tree`
  só rodam se todas as anteriores passaram e publicam o artefato
  `ci-tested-tree` (`tested-tree.json` com PR, head, SHA testado e árvore),
  retido por 30 dias.
- No `push` em `main`, a etapa `Check reusable Pull Request approval` executa
  `scripts/Find-ReusablePrApproval.ps1`, que grava `reuse=true|false` e explica a
  decisão no resumo do job. Ela nunca falha o job: erro ou evidência ausente
  resultam em `reuse=false`.
- A auditoria npm passou a rodar antes do `npm ci`, lendo só o
  `package-lock.json`, para valer nos dois modos. As demais etapas têm
  `if: steps.reuse.outputs.reuse != 'true'`.
- O workflow ganhou as permissões de leitura `actions` e `pull-requests`.

## Compatibilidade e dados

Sem impacto em schema, migrations, `.chronoproject`, backups, diretórios,
updater, instalações existentes ou operação offline. Afeta apenas o workflow de
CI e a documentação de governança.

## Consequências

- o tempo entre o merge e a publicação cai de cerca de 11 minutos para cerca de
  1 minuto quando o conteúdo é idêntico;
- o histórico de `main` mantém um CI com sucesso por commit, como o publicador
  exige;
- a confiança passa a depender da integridade do artefato do PR, que fica no
  próprio repositório e expira conforme a retenção do GitHub Actions; artefato
  expirado leva ao quality gate completo;
- o workflow fica mais complexo e precisa de permissão de leitura de
  `actions` e `pull-requests`.

## Alternativas consideradas

- **Manter o quality gate completo em `main`:** simples, mas repete trabalho
  idêntico e atrasa todo release.
- **Pular o CI de `main` por completo:** deixaria o commit da tag sem CI de
  `main`, quebrando o publicador e a verificação do AGENTS.md §12.6.
- **Validar só o PR e publicar a partir dele:** era a proposta de outubro;
  desloca a procedência da tag para fora de `main`.

## Validação

- Pull Request de teste: o CI de `main` do squash conclui em modo reaproveitado
  e registra no resumo a árvore comparada e a execução do PR usada.
- Commit em `main` com árvore diferente (simulado com um PR desatualizado ou
  push sem PR): o quality gate completo é executado.
- `PUBLISH_RELEASE.ps1 -VerifyOnly` e `Check-ReleaseCi.ps1` aprovam um release
  cujo CI de `main` foi reaproveitado.

## Referências

- [AGENTS.md §12.6](../../AGENTS.md)
- [Runbook de release](../release-runbook.md)
- [Processo de release](../release-process.md)
