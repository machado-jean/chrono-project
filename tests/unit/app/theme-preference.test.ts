import { afterEach, describe, expect, it, vi } from "vitest";

import {
  initThemePreference,
  readThemePreference,
  resolveTheme,
  setThemePreference,
  THEME_STORAGE_KEY,
} from "../../../src/app/theme-preference";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

function mockSystemDark(matches: boolean) {
  const listeners: Array<() => void> = [];
  const media = {
    matches,
    addEventListener: (_: string, listener: () => void) => { listeners.push(listener); },
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal("matchMedia", vi.fn(() => media));
  return { change(next: boolean) { media.matches = next; for (const listener of listeners) listener(); } };
}

describe("theme preference", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.documentElement.dataset.theme;
  });

  it("defaults to System and ignores invalid or unavailable storage", () => {
    expect(readThemePreference(memoryStorage())).toBe("system");
    expect(readThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: "sepia" }))).toBe("system");
    expect(readThemePreference({ getItem: () => { throw new Error("blocked"); }, setItem: () => undefined })).toBe("system");
    expect(readThemePreference(memoryStorage({ [THEME_STORAGE_KEY]: "dark" }))).toBe("dark");
  });

  it("resolves System from the operating system and keeps explicit choices", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("follows Windows while on System and stops following after an explicit choice", () => {
    const system = mockSystemDark(false);
    const storage = memoryStorage();
    initThemePreference(storage);
    expect(document.documentElement.dataset.theme).toBeUndefined();

    system.change(true);
    expect(document.documentElement.dataset.theme).toBe("dark");

    expect(setThemePreference("light", storage)).toBe(true);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe("light");
    system.change(true);
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("still applies the choice when it cannot be saved", () => {
    mockSystemDark(false);
    initThemePreference(memoryStorage());
    const saved = setThemePreference("dark", { getItem: () => null, setItem: () => { throw new Error("full"); } });
    expect(saved).toBe(false);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
