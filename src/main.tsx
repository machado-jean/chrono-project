import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import { initThemePreference } from "./app/theme-preference";

// Aplica o tema salvo antes da primeira pintura para evitar um flash claro.
initThemePreference();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
