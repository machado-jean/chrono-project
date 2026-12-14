import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import React from "react";
import ReactDOM from "react-dom/client";

import App from "../../src/app/App";
import { createVisualFixtureRepository } from "./fixture-workspace";

// Development-only harness: renders the real App against a deterministic
// in-memory workspace so the interface can be captured in a regular browser.
// Tauri commands are mocked; nothing here is bundled into the application.
mockWindows("main");
mockIPC((command) => {
  if (command === "plugin:app|version") return "0.0.0-visual";
  if (command === "plugin:updater|check") return null;
  return null;
});

const params = new URLSearchParams(window.location.search);
const variant = params.get("fixture") === "empty" ? "empty" : "full";
window.localStorage.setItem("chrono-project.language", params.get("lang") === "en" ? "en" : "pt-BR");

const root = document.getElementById("root");
if (root === null) throw new Error("Elemento #root ausente no harness visual.");

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App repository={createVisualFixtureRepository(variant)} />
  </React.StrictMode>,
);
