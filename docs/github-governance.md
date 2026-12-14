# Organização pública do GitHub

Este documento registra como o repositório apresenta, recebe e organiza
colaboração pública sem alterar o fluxo de qualidade e release.

## Idiomas

- `README.md`: apresentação principal em português do Brasil;
- `README.en.md`: apresentação equivalente em inglês;
- Issues e documentos comunitários: títulos bilíngues e respostas aceitas em
  PT-BR ou inglês;
- interface do aplicativo: PT-BR até que uma internacionalização seja decidida.

## Entrada de trabalho

- bugs e melhorias usam os formulários em `.github/ISSUE_TEMPLATE/`;
- dúvidas de uso usam GitHub Discussions;
- vulnerabilidades usam o canal privado definido em `SECURITY.md`;
- Pull Requests seguem `.github/PULL_REQUEST_TEMPLATE.md`;
- Issues em branco permanecem desabilitadas.

## Proteção da branch principal

A branch `main` é protegida inclusive para administradores do repositório:

- toda alteração entra por Pull Request;
- o check `Windows quality gate` deve concluir com sucesso e estar atualizado
  com a ponta de `main`;
- o mesmo gate valida `docs/README.md`, impedindo documentos versionados fora do
  índice ou destinos internos ausentes;
- todas as conversas do Pull Request devem estar resolvidas;
- o histórico deve permanecer linear;
- exclusão e `force-push` são proibidos.

Como o projeto possui atualmente um único mantenedor, não há quantidade mínima
de aprovações humanas nem revisão obrigatória do CODEOWNER. Isso evita impedir
o mantenedor de integrar o próprio trabalho, sem dispensar PR e CI. Se outro
mantenedor com permissão de escrita passar a participar regularmente, habilitar
ao menos uma aprovação externa e a regra de último autor diferente.

## Ciclo de vida de uma alteração

O fluxo canônico está detalhado em [`CONTRIBUTING.md`](../.github/CONTRIBUTING.md) e vale
também para alterações feitas pelo mantenedor:

```text
main atualizada
→ branch temática
→ validações e commit
→ push da branch
→ Pull Request
→ CI e conversas resolvidas
→ squash merge
→ exclusão da branch
→ main local atualizada, limpa e sincronizada
```

Push direto, merge local e force-push em `main` não são atalhos aceitos. Depois
do merge, usar `git fetch --prune` para remover referências remotas obsoletas e
confirmar que `HEAD`, `main` e `origin/main` apontam para o mesmo commit.

## Labels

| Prefixo | Uso |
| --- | --- |
| `type:` | Natureza do trabalho: bug, feature ou documentação |
| `area:` | Subsistema principal afetado |
| `priority:` | Urgência relativa, sem substituir análise de impacto |
| `status:` | Estado de triagem ou bloqueio |

Uma Issue deve ter no mínimo um tipo e, depois da triagem, uma área e um status.
Não duplicar labels equivalentes sem prefixo.

## Milestones

Milestones representam versões pretendidas, não promessas de data. Itens sem
escopo confirmado permanecem no roadmap ou sem milestone. Fechar o milestone
somente depois de publicar e verificar a release correspondente.

## Dependências

Dependabot consulta npm, Cargo e GitHub Actions semanalmente. Atualizações
patch/minor compatíveis são agrupadas por stack; majors permanecem individuais
para revisão. O limite simultâneo é de três PRs para npm, três para Cargo e um
para GitHub Actions. TypeScript `>= 6.1` fica bloqueado enquanto a cadeia
`typescript-eslint` exigir versão inferior, e `sqlx >= 0.9` fica bloqueado
enquanto `tauri-plugin-sql` permanecer sobre `sqlx 0.8`.

Pacotes `@tauri-apps/*` e crates `tauri*` não são atualizados automaticamente.
Eles compartilham compatibilidade entre `package-lock.json` e `Cargo.lock`, mas
o Dependabot não produz um único PR transacional entre os dois ecossistemas.
Atualizações do Tauri devem ser preparadas manualmente no mesmo incremento,
com versões npm/Rust alinhadas e todo o CI aprovado. Alertas de segurança desses
pacotes exigem a mesma atualização coordenada e têm prioridade de correção.

Cada Pull Request executa o CI normal uma única vez. A automação não cria tags,
não publica releases e não substitui revisão de licença, compatibilidade ou
notas de versão. Os PRs recebem `type: dependencies` e
`status: needs-triage`. Uma exceção temporária deve registrar o motivo e ser
removida quando a dependência compatível estiver disponível.

## Apresentação

- a descrição e os topics devem refletir recursos existentes;
- o Social Preview usa `docs/assets/github-social-preview.png`;
- o arquivo `LICENSE` é a fonte canônica da licença MIT;
- releases publicadas mantêm instaladores, hashes, assinaturas e notas completas;
- tags não repetem o quality gate já aprovado para o mesmo commit em `main`.

