import { SUPPORTED_LANGUAGES, useLanguage } from "../i18n/language";
import {
  setThemePreference,
  THEME_PREFERENCES,
  useThemePreference,
  type ThemePreference,
} from "../app/theme-preference";

const THEME_LABEL_KEYS = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
} as const satisfies Record<ThemePreference, string>;

export function PreferencesMenu() {
  const { language, setLanguage, t } = useLanguage();
  const theme = useThemePreference();

  return (
    <details className="workspace-menu language-menu preferences-menu" name="workspace-menu">
      <summary>{t("preferences.menu")}</summary>
      <div className="workspace-menu-popover language-menu-popover preferences-menu-popover">
        <span className="preferences-section-title" id="preferences-language-title">{t("preferences.language")}</span>
        <div role="radiogroup" aria-labelledby="preferences-language-title">
          {SUPPORTED_LANGUAGES.map((candidate) => (
            <button
              className={language === candidate ? "selected" : ""}
              key={candidate}
              type="button"
              role="radio"
              aria-checked={language === candidate}
              onClick={(event) => {
                setLanguage(candidate);
                event.currentTarget.closest("details")?.removeAttribute("open");
              }}
            >
              <span className="language-option-copy">
                <strong>{candidate === "pt-BR" ? t("language.ptBR") : t("language.en")}</strong>
                <small>{candidate === "pt-BR" ? "PT-BR" : "EN"}</small>
              </span>
              <span className="language-option-indicator" aria-hidden="true">{language === candidate ? "✓" : ""}</span>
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
                {candidate === "system" ? <small>{t("theme.systemHint")}</small> : null}
              </span>
              <span className="language-option-indicator" aria-hidden="true">{theme === candidate ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
