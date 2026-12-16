/**
 * Lembra, neste computador, se o guia de primeiros passos já foi visto.
 * Fica no localStorage do WebView, como idioma e tema, e nunca sai da máquina.
 */
export const GUIDE_SEEN_STORAGE_KEY = "chrono-project.guide-seen";

type GuideStorage = Pick<Storage, "getItem" | "setItem">;

export function readGuideSeen(storage: GuideStorage = window.localStorage): boolean {
  try {
    return storage.getItem(GUIDE_SEEN_STORAGE_KEY) === "true";
  } catch {
    // Sem armazenamento local, não insistir no guia a cada abertura.
    return true;
  }
}

export function markGuideSeen(storage: GuideStorage = window.localStorage): void {
  try {
    storage.setItem(GUIDE_SEEN_STORAGE_KEY, "true");
  } catch {
    // Sem armazenamento local: o guia volta a abrir na próxima vez.
  }
}

/** Passos do guia: a área destacada é localizada por seletor CSS. */
export interface GuideStep {
  readonly id: string;
  readonly target: string | null;
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  { id: "welcome", target: null },
  { id: "projects", target: ".project-sidebar" },
  { id: "newTask", target: ".quick-task-form" },
  { id: "table", target: ".table-scroll-shell" },
  { id: "views", target: ".view-rail" },
  { id: "filters", target: ".task-filters" },
  { id: "menus", target: ".workspace-menu-bar" },
];

export const GUIDE_CARD_WIDTH = 340;
const CARD_WIDTH = GUIDE_CARD_WIDTH;
const GAP = 14;
const MARGIN = 12;

export interface GuideBox {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Escolhe onde o cartão fica: à direita, abaixo, acima ou à esquerda da área.
 * A posição sai em pixels inteiros: medidas fracionárias deixariam o texto do
 * cartão em subpixel, com nitidez variando entre renderizações.
 */
export function placeGuideCard(target: GuideBox | null, cardHeight: number, viewportWidth: number, viewportHeight: number): { top: number; left: number } {
  const position = chooseGuideCardPosition(target, cardHeight, viewportWidth, viewportHeight);
  return { top: Math.round(position.top), left: Math.round(position.left) };
}

function chooseGuideCardPosition(target: GuideBox | null, cardHeight: number, viewportWidth: number, viewportHeight: number): { top: number; left: number } {
  const centered = {
    top: clamp((viewportHeight - cardHeight) / 2, MARGIN, viewportHeight - cardHeight - MARGIN),
    left: clamp((viewportWidth - CARD_WIDTH) / 2, MARGIN, viewportWidth - CARD_WIDTH - MARGIN),
  };
  if (target === null) return centered;
  const fitsVertically = (top: number): boolean => top >= MARGIN && top + cardHeight <= viewportHeight - MARGIN;
  const fitsHorizontally = (left: number): boolean => left >= MARGIN && left + CARD_WIDTH <= viewportWidth - MARGIN;
  const alignedTop = clamp(target.top, MARGIN, viewportHeight - cardHeight - MARGIN);
  const alignedLeft = clamp(target.left, MARGIN, viewportWidth - CARD_WIDTH - MARGIN);

  const right = target.left + target.width + GAP;
  if (fitsHorizontally(right)) return { top: alignedTop, left: right };
  const below = target.top + target.height + GAP;
  if (fitsVertically(below)) return { top: below, left: alignedLeft };
  const above = target.top - GAP - cardHeight;
  if (fitsVertically(above)) return { top: above, left: alignedLeft };
  const left = target.left - GAP - CARD_WIDTH;
  if (fitsHorizontally(left)) return { top: alignedTop, left };
  // Área grande (como a Tabela): o cartão fica dentro dela, no canto superior direito.
  return {
    top: clamp(target.top + GAP, MARGIN, viewportHeight - cardHeight - MARGIN),
    left: clamp(target.left + target.width - CARD_WIDTH - GAP, MARGIN, viewportWidth - CARD_WIDTH - MARGIN),
  };
}
