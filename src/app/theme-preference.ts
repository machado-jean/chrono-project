import { useSyncExternalStore } from "react";

import type { AppliedTheme } from "./applied-theme";

/**
 * Preferência de tema do Chrono Project: acompanhar o Windows, claro ou escuro.
 *
 * Fica no localStorage do WebView, como o idioma, e nunca sai da máquina. O
 * tema efetivo é aplicado no atributo data-theme da raiz do documento, que o
 * CSS (theme-dark.css) e o Gantt observam.
 */
export type ThemePreference = "system" | "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["system", "light", "dark"];
export const THEME_STORAGE_KEY = "chrono-project.theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function readThemePreference(storage: PreferenceStorage = window.localStorage): ThemePreference {
  try {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : "system";
  } catch {
    // Armazenamento indisponível: mantém o padrão documentado (Sistema).
    return "system";
  }
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): AppliedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_QUERY).matches;
}

let current: ThemePreference = "system";
const listeners = new Set<() => void>();

function apply(): void {
  const theme = resolveTheme(current, systemPrefersDark());
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
}

let stopSystemSync: (() => void) | null = null;

/**
 * Lê a preferência salva, aplica o tema e passa a acompanhar o Windows enquanto
 * a preferência for Sistema. Chamado uma vez antes da primeira renderização.
 */
export function initThemePreference(storage: PreferenceStorage = window.localStorage): void {
  current = readThemePreference(storage);
  apply();
  stopSystemSync?.();
  stopSystemSync = null;
  if (typeof window.matchMedia !== "function") return;
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = (): void => { if (current === "system") apply(); };
  media.addEventListener("change", onSystemChange);
  stopSystemSync = () => { media.removeEventListener("change", onSystemChange); };
}

/** Salva e aplica a nova preferência. Sem armazenamento, vale só nesta sessão. */
export function setThemePreference(
  preference: ThemePreference,
  storage: PreferenceStorage = window.localStorage,
): boolean {
  current = preference;
  apply();
  for (const listener of listeners) listener();
  try {
    storage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, () => current, () => "system");
}
