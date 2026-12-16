import { describe, expect, it } from "vitest";

import {
  GUIDE_CARD_WIDTH,
  GUIDE_SEEN_STORAGE_KEY,
  markGuideSeen,
  placeGuideCard,
  readGuideSeen,
} from "../../../src/features/onboarding/guide";

const VIEWPORT = { width: 1600, height: 1000 };

describe("guia de primeiros passos", () => {
  it("centraliza o cartão quando não há área destacada", () => {
    expect(placeGuideCard(null, 200, VIEWPORT.width, VIEWPORT.height)).toEqual({
      top: 400,
      left: (VIEWPORT.width - GUIDE_CARD_WIDTH) / 2,
    });
  });

  it("prefere a direita, depois abaixo, depois acima, e entra na área quando ela ocupa a tela", () => {
    const sidebar = { top: 40, left: 48, width: 248, height: 960 };
    expect(placeGuideCard(sidebar, 200, VIEWPORT.width, VIEWPORT.height)).toEqual({ top: 40, left: 310 });

    const quickForm = { top: 235, left: 1022, width: 552, height: 34 };
    expect(placeGuideCard(quickForm, 200, VIEWPORT.width, VIEWPORT.height)).toEqual({ top: 283, left: 1022 });

    const table = { top: 280, left: 322, width: 1252, height: 690 };
    expect(placeGuideCard(table, 200, VIEWPORT.width, VIEWPORT.height)).toEqual({ top: 66, left: 322 });

    const fullScreen = { top: 20, left: 20, width: 1560, height: 960 };
    expect(placeGuideCard(fullScreen, 200, VIEWPORT.width, VIEWPORT.height)).toEqual({ top: 34, left: 1226 });
  });

  it("posiciona o cartão em pixels inteiros mesmo com medidas fracionárias", () => {
    const table = { top: 279.6, left: 321.4, width: 1252.3, height: 690.2 };
    const position = placeGuideCard(table, 206.4, VIEWPORT.width, VIEWPORT.height);
    expect(Number.isInteger(position.top)).toBe(true);
    expect(Number.isInteger(position.left)).toBe(true);
    expect(position).toEqual({ top: 59, left: 321 });
  });

  it("lembra quando o guia foi visto e trata armazenamento indisponível", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    };
    expect(readGuideSeen(storage)).toBe(false);
    markGuideSeen(storage);
    expect(values.get(GUIDE_SEEN_STORAGE_KEY)).toBe("true");
    expect(readGuideSeen(storage)).toBe(true);

    const broken = {
      getItem: () => { throw new Error("bloqueado"); },
      setItem: () => { throw new Error("bloqueado"); },
    };
    expect(readGuideSeen(broken)).toBe(true);
    expect(() => { markGuideSeen(broken); }).not.toThrow();
  });
});
