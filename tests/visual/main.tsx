import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import React from "react";
import ReactDOM from "react-dom/client";

import App from "../../src/app/App";
import { initThemePreference } from "../../src/app/theme-preference";
import { createVisualFixtureRepository } from "./fixture-workspace";

// Development-only harness: renders the real App against a deterministic
// in-memory workspace so the interface can be captured in a regular browser.
// Tauri commands are mocked; nothing here is bundled into the application.
const params = new URLSearchParams(window.location.search);
// ?update=available simula a verificação ao abrir encontrando uma versão nova.
const updateAvailable = params.get("update") === "available";

mockWindows("main");
mockIPC((command) => {
  if (command === "plugin:app|version") return "0.0.0-visual";
  if (command === "plugin:updater|check") {
    return updateAvailable
      ? { rid: 1, currentVersion: "0.0.0-visual", version: "9.9.9", date: null, body: null, rawJson: {} }
      : null;
  }
  return null;
});

const variant = params.get("fixture") === "empty" ? "empty" : "full";
// ?theme=dark grava a preferência Escuro; sem o parâmetro, Claro (determinístico).
window.localStorage.setItem("chrono-project.theme", params.get("theme") === "dark" ? "dark" : "light");
initThemePreference();
window.localStorage.setItem("chrono-project.language", params.get("lang") === "en" ? "en" : "pt-BR");
// ?guide=1 mostra o guia de primeiros passos; sem o parâmetro, ele fica oculto.
if (params.get("guide") === "1") window.localStorage.removeItem("chrono-project.guide-seen");
else window.localStorage.setItem("chrono-project.guide-seen", "true");

const root = document.getElementById("root");
if (root === null) throw new Error("Elemento #root ausente no harness visual.");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App repository={createVisualFixtureRepository(variant)} />
  </React.StrictMode>,
);
