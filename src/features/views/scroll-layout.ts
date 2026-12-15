import { useLayoutEffect, type RefObject } from "react";

const MIN_VIEWPORT_HEIGHT = 160;
const MAX_VIEWPORT_HEIGHT = 900;

function pixels(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Altura disponível para a área rolável de uma visualização (`element`), até o
 * fim visível da área de trabalho. Desconta o espaçamento inferior da seção e
 * tudo o que vem depois do elemento, para que o conteúdo nunca ultrapasse a
 * área de trabalho e alongue a rolagem da página.
 */
export function measureViewportHeight(element: HTMLElement, extraRows: number): number {
  const section = element.parentElement;
  const sectionStyle = section === null ? null : getComputedStyle(section);
  const gap = sectionStyle === null ? 0 : pixels(sectionStyle.rowGap);
  let below = extraRows + (sectionStyle === null ? 0 : pixels(sectionStyle.paddingBottom));
  for (let sibling = element.nextElementSibling; sibling !== null; sibling = sibling.nextElementSibling) {
    const style = getComputedStyle(sibling);
    if (style.display === "none" || style.position === "absolute" || style.position === "fixed") continue;
    below += gap + sibling.getBoundingClientRect().height + pixels(style.marginTop) + pixels(style.marginBottom);
  }
  const workspace = element.closest<HTMLElement>(".workspace-main");
  const bottom = Math.min(window.innerHeight, workspace?.getBoundingClientRect().bottom ?? window.innerHeight);
  const available = Math.floor(bottom - element.getBoundingClientRect().top - below);
  return Math.max(MIN_VIEWPORT_HEIGHT, Math.min(MAX_VIEWPORT_HEIGHT, available));
}

/**
 * Mede quanto a página do projeto pode rolar antes de os filtros ficarem
 * fixos. Sem âncora, o cabeçalho do projeto sai de cena e os filtros encostam
 * no menu. Com um elemento marcado por `data-scroll-anchor` (a Tabela), a
 * rolagem continua até esse elemento encostar logo abaixo dos filtros.
 *
 * A medida acompanha o tamanho real do cabeçalho, que cresce quando suas ações
 * quebram linha em janelas estreitas.
 */
export function useProjectScrollSpace(viewWorkspaceRef: RefObject<HTMLElement | null>, activeView: string): void {
  useLayoutEffect(() => {
    const viewWorkspace = viewWorkspaceRef.current;
    const projectWorkspace = viewWorkspace?.closest<HTMLElement>(".project-workspace") ?? null;
    if (viewWorkspace === null || projectWorkspace === null) return;
    let frame = 0;
    const measure = (): void => {
      frame = 0;
      const origin = projectWorkspace.getBoundingClientRect().top;
      const filters = viewWorkspace.querySelector<HTMLElement>(".task-filters");
      const anchor = viewWorkspace.querySelector<HTMLElement>("[data-scroll-anchor]");
      const target = anchor === null
        ? viewWorkspace.getBoundingClientRect().top
        : anchor.getBoundingClientRect().top - (filters?.getBoundingClientRect().height ?? 0);
      const space = Math.max(0, Math.round(target - origin));
      projectWorkspace.style.setProperty("--project-header-scroll-space", `${String(space)}px`);
    };
    const schedule = (): void => {
      if (frame === 0) frame = window.requestAnimationFrame(measure);
    };
    measure();
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    const mutationObserver = typeof MutationObserver === "undefined" ? null : new MutationObserver(schedule);
    const observeLayout = (): void => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      const header = projectWorkspace.firstElementChild;
      if (header !== null) resizeObserver?.observe(header);
      for (const child of viewWorkspace.children) resizeObserver?.observe(child);
      mutationObserver?.observe(viewWorkspace, { childList: true });
      const anchor = viewWorkspace.querySelector<HTMLElement>("[data-scroll-anchor]");
      const anchorParent = anchor?.parentElement ?? null;
      if (anchorParent !== null) {
        mutationObserver?.observe(anchorParent, { childList: true });
        for (let sibling = anchorParent.firstElementChild; sibling !== null && sibling !== anchor; sibling = sibling.nextElementSibling) {
          resizeObserver?.observe(sibling);
        }
      }
    };
    observeLayout();
    const panelObserver = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => {
      observeLayout();
      schedule();
    });
    const panel = viewWorkspace.querySelector('[role="tabpanel"]');
    if (panel !== null) panelObserver?.observe(panel, { childList: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      panelObserver?.disconnect();
      window.removeEventListener("resize", schedule);
      projectWorkspace.style.removeProperty("--project-header-scroll-space");
    };
  }, [activeView, viewWorkspaceRef]);
}
