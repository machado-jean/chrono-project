// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { measureViewportHeight } from "../../../src/features/views/scroll-layout";

function box(element: Element, top: number, height: number): void {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: top,
    toJSON: () => ({}),
  });
}

function layout(): { readonly main: HTMLElement; readonly section: HTMLElement; readonly area: HTMLElement } {
  document.body.innerHTML = `
    <main class="workspace-main">
      <section style="padding-bottom: 28px">
        <div class="area"></div>
      </section>
    </main>`;
  const main = document.querySelector<HTMLElement>(".workspace-main");
  const section = document.querySelector<HTMLElement>("section");
  const area = document.querySelector<HTMLElement>(".area");
  if (main === null || section === null || area === null) throw new Error("layout incompleto");
  return { main, section, area };
}

describe("measureViewportHeight", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("desconta a faixa da barra horizontal e o espaçamento inferior da seção", () => {
    const { main, area } = layout();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(1000);
    box(main, 40, 960);
    box(area, 300, 0);

    // 1000 - 300 - (18 de barra + 28 de padding) = 654
    expect(measureViewportHeight(area, 18)).toBe(654);
  });

  it("desconta o conteúdo posicionado depois da área rolável", () => {
    const { main, section, area } = layout();
    const note = document.createElement("p");
    note.style.margin = "8px 0 0";
    section.append(note);
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(1000);
    box(main, 40, 960);
    box(area, 300, 0);
    box(note, 0, 30);

    expect(measureViewportHeight(area, 24)).toBe(1000 - 300 - 24 - 28 - 30 - 8);
  });

  it("respeita os limites mínimo e máximo", () => {
    const { main, area } = layout();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
    box(main, 40, 560);
    box(area, 550, 0);
    expect(measureViewportHeight(area, 18)).toBe(160);

    vi.spyOn(window, "innerHeight", "get").mockReturnValue(2400);
    box(main, 40, 2360);
    box(area, 100, 0);
    expect(measureViewportHeight(area, 18)).toBe(900);
  });
});
