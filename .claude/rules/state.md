---
paths:
  - "src/state/**"
---

# Estado e orquestração

Ver `docs/architecture.md` (Responsabilidades).

- `src/state` coordena casos de uso: chama o domínio, valida e persiste pelo
  `WorkspaceRepository`. Regra de domínio (scheduler, hierarquia, duplicação)
  fica em `src/domain`, nunca no hook.
- Uma única cópia das entidades do workspace, compartilhada por Tabela, Kanban e
  Gantt; nada de estado persistido por view.
- `useWorkspace` devolve o mesmo `WorkspaceController`; mudanças na interface
  pública exigem ajuste de todos os consumidores e testes.
- Mutação passa pelo `runMutation` compartilhado (erro, recarga e histórico).
- Arrays de dependência de `useCallback`/`useMemo` completos: o lint
  `react-hooks` precisa terminar sem avisos.
- Validar com `npm run check`, `npm run test:e2e:application` e
  `npm run test:performance`.
