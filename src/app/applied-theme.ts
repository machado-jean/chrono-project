import { useSyncExternalStore } from "react";

export type AppliedTheme = "light" | "dark";

/** Tema efetivo do documento, definido pelo atributo data-theme da raiz. */
export function readAppliedTheme(): AppliedTheme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => { observer.disconnect(); };
}

/** Reage à troca de tema para componentes de terceiros que têm tema próprio, como o Gantt. */
export function useAppliedTheme(): AppliedTheme {
  return useSyncExternalStore(subscribe, readAppliedTheme, () => "light");
}
