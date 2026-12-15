import { LANGUAGE_PREFERENCES, useLanguage, type LanguagePreference, type TranslationKey } from "../i18n/language";
import {
  setThemePreference,
  THEME_PREFERENCES,
  useThemePreference,
  type ThemePreference,
} from "../app/theme-preference";

const LANGUAGE_LABELS: Record<LanguagePreference, (t: (key: TranslationKey) => string) => string> = {
  system: (t) => t("preferences.system"),
  "pt-BR": (t) => t("language.ptBR"),
  en: (t) => t("language.en"),
};

const THEME_LABEL_KEYS = {
  system: "preferences.system",
  light: "theme.light",
  dark: "theme.dark",
} as const satisfies Record<ThemePreference, string>;

export function PreferencesMenu() {
  const { languagePreference, setLanguagePreference, t } = useLanguage();
  const theme = useThemePreference();

  return (
    <details className="workspace-menu language-menu preferences-menu" name="workspace-menu">
      <summary>{t("preferences.menu")}</summary>
      <div className="workspace-menu-popover language-menu-popover preferences-menu-popover">
        <span className="preferences-section-title" id="preferences-language-title">{t("preferences.language")}</span>
        <div role="radiogroup" aria-labelledby="preferences-language-title">
          {LANGUAGE_PREFERENCES.map((candidate) => (
            <button
              className={languagePreference === candidate ? "selected" : ""}
              key={candidate}
              type="button"
              role="radio"
              aria-checked={languagePreference === candidate}
              onClick={(event) => {
                setLanguagePreference(candidate);
                event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              <span className="language-option-copy">
                <strong>{LANGUAGE_LABELS[candidate](t)}</strong>
                <small>{candidate === "system" ? t("preferences.systemHint") : candidate === "pt-BR" ? "PT-BR" : "EN"}</small>
              </span>
              <span className="language-option-indicator" aria-hidden="true">{languagePreference === candidate ? "✓" : ""}</span>
            </button>
          ))}
        </div>
        <span className="preferences-section-title" id="preferences-theme-title">{t("preferences.theme")}</span>
        <div role="radiogroup" aria-labelledby="preferences-theme-title">
          {THEME_PREFERENCES.map((candidate) => (
            <button
              className={theme === candidate ? "selected" : ""}
              key={candidate}
              type="button"
              role="radio"
              aria-checked={theme === candidate}
              onClick={(event) => {
                setThemePreference(candidate);
                event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              <span className="language-option-copy">
                <strong>{t(THEME_LABEL_KEYS[candidate])}</strong>
                {candidate === "system" ? <small>{t("preferences.systemHint")}</small> : null}
              </span>
              <span className="language-option-indicator" aria-hidden="true">{theme === candidate ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
