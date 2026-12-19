/* eslint-disable react-refresh/only-export-components -- This module intentionally exposes the typed catalog helpers next to its provider. */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ProjectStatus } from "../domain/projects/project";
import type { TaskPriority, TaskStatus } from "../domain/tasks/task";
import type { ProjectView } from "../features/views/project-view";
import { en } from "./messages/en";
import { ptBR } from "./messages/pt-BR";

export const SUPPORTED_LANGUAGES = ["pt-BR", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const LANGUAGE_STORAGE_KEY = "chrono-project.language";

const messages = {
  "pt-BR": ptBR,
  en,
} as const;

export type TranslationKey = keyof (typeof messages)["pt-BR"];

/** Preferência de idioma: acompanhar o sistema ou um idioma fixo. */
export type LanguagePreference = "system" | SupportedLanguage;
export const LANGUAGE_PREFERENCES: readonly LanguagePreference[] = ["system", ...SUPPORTED_LANGUAGES];

interface LanguageContextValue {
  /** Idioma efetivo da interface. */
  readonly language: SupportedLanguage;
  readonly languagePreference: LanguagePreference;
  readonly setLanguagePreference: (preference: LanguagePreference) => void;
  readonly t: (key: TranslationKey) => string;
  readonly statusLabel: (status: TaskStatus) => string;
  readonly priorityLabel: (priority: TaskPriority) => string;
  readonly projectStatusLabel: (status: ProjectStatus) => string;
  readonly viewLabel: (view: ProjectView) => string;
}

function createLanguageValue(
  language: SupportedLanguage,
  languagePreference: LanguagePreference,
  setLanguagePreference: (preference: LanguagePreference) => void,
): LanguageContextValue {
  return {
    language,
    languagePreference,
    setLanguagePreference,
    t: (key) => messages[language][key],
    statusLabel: (status) => messages[language][`status.${status}`],
    priorityLabel: (priority) => messages[language][`priority.${priority}`],
    projectStatusLabel: (status) => messages[language][`projectStatus.${status}`],
    viewLabel: (view) => messages[language][`view.${view.toLocaleLowerCase()}` as "view.table" | "view.kanban" | "view.gantt"],
  };
}

const LanguageContext = createContext<LanguageContextValue>(
  createLanguageValue("pt-BR", "system", () => undefined),
);

/**
 * Primeiro idioma suportado na lista do sistema (português de qualquer região
 * vira Português (Brasil)); sem português nem inglês, usa English.
 */
export function detectSystemLanguage(systemLanguages: readonly string[]): SupportedLanguage {
  for (const candidate of systemLanguages) {
    const normalized = candidate.toLocaleLowerCase();
    if (normalized.startsWith("pt")) return "pt-BR";
    if (normalized.startsWith("en")) return "en";
  }
  return "en";
}

function systemLanguage(): SupportedLanguage {
  const systemLanguages = window.navigator.languages.length > 0
    ? window.navigator.languages
    : [window.navigator.language];
  return detectSystemLanguage(systemLanguages);
}

/** Valor salvo; ausente, inválido ou armazenamento indisponível resultam em Sistema. */
export function readLanguagePreference(storage: Pick<Storage, "getItem"> = window.localStorage): LanguagePreference {
  try {
    const saved = storage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === "system" || saved === "en" || saved === "pt-BR" ? saved : "system";
  } catch {
    return "system";
  }
}

export function LanguageProvider({ children }: { readonly children: ReactNode }) {
  const [preference, setPreference] = useState<LanguagePreference>(() => readLanguagePreference());
  const [detected, setDetected] = useState<SupportedLanguage>(systemLanguage);
  const language = preference === "system" ? detected : preference;

  useEffect(() => {
    const onSystemChange = (): void => { setDetected(systemLanguage()); };
    window.addEventListener("languagechange", onSystemChange);
    return () => { window.removeEventListener("languagechange", onSystemChange); };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
    } catch {
      // Sem armazenamento a escolha vale só nesta sessão.
    }
  }, [preference]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => createLanguageValue(language, preference, setPreference),
    [language, preference],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
