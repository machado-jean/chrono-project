import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PreferencesMenu } from "../../../src/components/PreferencesMenu";
import { initThemePreference } from "../../../src/app/theme-preference";
import { detectSystemLanguage, LanguageProvider, useLanguage } from "../../../src/i18n/language";

function renderPreferencesMenu() {
  return render(<LanguageProvider><PreferencesMenu /></LanguageProvider>);
}

describe("PreferencesMenu", () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window.navigator, "languages", { configurable: true, value: ["pt-BR"] });
    Object.defineProperty(window.navigator, "language", { configurable: true, value: "pt-BR" });
  });

  afterEach(() => {
    window.localStorage.removeItem("chrono-project.language");
    window.localStorage.removeItem("chrono-project.theme");
    delete document.documentElement.dataset.theme;
  });

  it("starts in Brazilian Portuguese and persists an English selection", () => {
    renderPreferencesMenu();

    expect(screen.getByText("Idioma")).toBeTruthy();
    fireEvent.click(screen.getByText("Preferências"));
    fireEvent.click(screen.getByText("English"));

    expect(screen.getByText("Preferences")).toBeTruthy();
    expect(window.localStorage.getItem("chrono-project.language")).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("restores the saved language on a new render", () => {
    window.localStorage.setItem("chrono-project.language", "en");
    renderPreferencesMenu();

    expect(screen.getByText("Preferences")).toBeTruthy();
  });

  it("maps the supported system language on the first opening", () => {
    expect(detectSystemLanguage(["en-US", "pt-BR"])).toBe("en");
    expect(detectSystemLanguage(["pt-PT", "en-US"])).toBe("pt-BR");
    expect(detectSystemLanguage(["de-DE"])).toBe("pt-BR");
  });

  it("changes translated content immediately", () => {
    function Sample() {
      const { t } = useLanguage();
      return <p>{t("app.loading")}</p>;
    }
    render(<LanguageProvider><PreferencesMenu /><Sample /></LanguageProvider>);

    fireEvent.click(screen.getByText("Preferências"));
    fireEvent.click(screen.getByText("English"));

    expect(screen.getByText("Loading your workspace…")).toBeTruthy();
  });

  it("starts on System and applies and saves a dark selection", () => {
    initThemePreference();
    renderPreferencesMenu();

    fireEvent.click(screen.getByText("Preferências"));
    expect(screen.getByRole("radio", { name: /Sistema/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: /Escuro/ }));

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem("chrono-project.theme")).toBe("dark");
    expect(screen.getByRole("radio", { name: /Escuro/ }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: /Claro/ }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});
