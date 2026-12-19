import "@testing-library/jest-dom/vitest";
import * as matchers from "@testing-library/jest-dom/matchers";

import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, expect } from "vitest";

expect.extend(matchers);

// The GitHub Windows runner is two to three times slower than a developer
// machine; the 1 s default made waitFor-based UI tests fail intermittently in CI
// (the App tests took 1135 ms there and under 500 ms locally). Passing waits still
// resolve as soon as their condition holds.
configure({ asyncUtilTimeout: 3_000 });

class MemoryStorage implements Storage {
  #values = new Map<string, string>();

  get length(): number { return this.#values.size; }
  clear(): void { this.#values.clear(); }
  getItem(key: string): string | null { return this.#values.get(key) ?? null; }
  key(index: number): string | null { return [...this.#values.keys()][index] ?? null; }
  removeItem(key: string): void { this.#values.delete(key); }
  setItem(key: string, value: string): void { this.#values.set(key, value); }
}

// Node 25 may expose an unavailable global localStorage to jsdom. The desktop
// application uses WebView2 storage; tests use this equivalent in-memory store.
Object.defineProperty(window, "localStorage", { configurable: true, value: new MemoryStorage() });

beforeEach(() => {
  window.localStorage.clear();
  // Existing UI tests describe the Brazilian Portuguese baseline explicitly.
  window.localStorage.setItem("chrono-project.language", "pt-BR");
  // The getting started guide opens on first use; tests that cover it clear this flag.
  window.localStorage.setItem("chrono-project.guide-seen", "true");
});

afterEach(() => {
  cleanup();
});
