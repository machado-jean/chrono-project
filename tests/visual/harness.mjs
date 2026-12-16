// Shared plumbing for the visual harness scripts (capture, layout, contrast).
//
// Starts Vite in-process over the project root, launches Microsoft Edge through
// playwright-core and opens tests/visual/index.html with a fictional in-memory
// workspace. No Tauri runtime, database or network is used.
import { resolve } from "node:path";

import { chromium } from "playwright-core";
import { createServer } from "vite";

export const PROJECT_ROOT = resolve(import.meta.dirname, "..", "..");
export const VISUAL_ROOT = resolve(PROJECT_ROOT, ".local", "visual");
export const FIXED_TIME = new Date("2026-09-15T12:00:00");
export const DEFAULT_VIEWPORT = { width: 1600, height: 1000 };
export const THEMES = ["light", "dark"];

const STILL_CSS = `*, *::before, *::after {
  animation: none !important; transition: none !important; caret-color: transparent !important;
}`;

export function assertLabel(label) {
  if (!/^[\w.-]+$/.test(label)) throw new Error(`Rótulo inválido: ${label}`);
  return label;
}

/** Starts Vite and Edge. Always call `close()` in a finally block. */
export async function startHarness() {
  const server = await createServer({
    root: PROJECT_ROOT,
    logLevel: "error",
    server: { port: 5199, strictPort: false, hmr: false },
  });
  await server.listen();
  const baseUrl = `${server.resolvedUrls.local[0]}tests/visual/index.html`;
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge" });
  } catch (error) {
    await server.close();
    throw error;
  }
  return {
    baseUrl,
    browser,
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

/**
 * Opens the harness page with a query string (for example `theme=dark&lang=en`)
 * and waits for the application to render. Returns the page and its context.
 */
export async function openHarnessPage(harness, { query = "", viewport = DEFAULT_VIEWPORT, still = true } = {}) {
  const context = await harness.browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "pt-BR" });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_TIME);
  await page.goto(query === "" ? harness.baseUrl : `${harness.baseUrl}?${query}`);
  if (still) await page.addStyleTag({ content: STILL_CSS });
  await page.locator("#root *").first().waitFor({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  return { page, context };
}

export function joinQuery(...parts) {
  return parts.filter((part) => part !== undefined && part !== "").join("&");
}

export function firstLine(error) {
  return error instanceof Error ? error.message.split("\n")[0] : String(error);
}
