// Captures deterministic screenshots of the real interface for visual review.
//
//   npm run visual:capture -- <label>
//   VISUAL_QUERY=theme=dark npm run visual:capture -- <label>   (tema escuro)
//   VISUAL_ONLY=02-table,17-table-selected npm run visual:capture -- <label>
//
// Starts Vite in-process, opens tests/visual/index.html in Microsoft Edge via
// playwright-core and writes PNG files to .local/visual/<label>/. The fixture
// is fictional and in-memory; no Tauri runtime, database or network is used.
import { mkdir, rm } from "node:fs/promises";
import { relative, resolve } from "node:path";

import { chromium } from "playwright-core";
import { createServer } from "vite";

const PROJECT_ROOT = resolve(import.meta.dirname, "..", "..");
const label = process.argv[2] ?? "current";
if (!/^[\w.-]+$/.test(label)) throw new Error(`Rótulo inválido: ${label}`);
const OUTPUT = resolve(PROJECT_ROOT, ".local", "visual", label);
if (!relative(resolve(PROJECT_ROOT, ".local", "visual"), OUTPUT).match(/^[\w.-]+$/)) {
  throw new Error(`Destino inesperado: ${OUTPUT}`);
}

const FIXED_TIME = new Date("2026-09-15T12:00:00");
const VIEWPORT = { width: 1600, height: 1000 };
const STILL_CSS = `*, *::before, *::after {
  animation: none !important; transition: none !important; caret-color: transparent !important;
}`;

const openMenu = (title) => async (page) => {
  await page.locator("summary", { hasText: new RegExp(`^${title}`) }).click();
};

/** @type {{ name: string, query?: string, steps: (page: import("playwright-core").Page) => Promise<void> }[]} */
const SCENES = [
  { name: "01-empty", query: "fixture=empty", steps: async () => {} },
  { name: "02-table", steps: async () => {} },
  {
    name: "03-table-expanded",
    steps: async (page) => {
      const collapsed = page.getByRole("button", { name: "Expandir subtarefas" });
      while ((await collapsed.count()) > 0) await collapsed.first().click();
    },
  },
  { name: "04-kanban", steps: async (page) => { await page.getByRole("tab", { name: "Kanban" }).click(); } },
  {
    name: "05-gantt",
    steps: async (page) => {
      await page.getByRole("tab", { name: "Gantt" }).click();
      await page.locator(".wx-bar, .wx-gantt").first().waitFor({ state: "visible", timeout: 15_000 });
    },
  },
  {
    name: "05b-gantt-scrolled",
    steps: async (page) => {
      await page.getByRole("tab", { name: "Gantt" }).click();
      const chart = page.locator(".wx-chart").first();
      await chart.waitFor({ state: "visible", timeout: 15_000 });
      await chart.evaluate((element) => { element.scrollLeft = 300; });
    },
  },
  { name: "06-menu-file", steps: openMenu("Arquivo") },
  { name: "08-menu-calendar", steps: openMenu("Calendário") },
  { name: "09-menu-templates", steps: openMenu("Templates") },
  { name: "10-menu-help", steps: openMenu("Ajuda") },
  { name: "10b-menu-preferences", steps: openMenu("Preferências") },
  { name: "11-task-details", steps: async (page) => { await page.getByRole("button", { name: "Detalhes" }).first().click(); } },
  { name: "12-critical-path-help", steps: async (page) => { await page.getByRole("button", { name: "Entender caminho crítico" }).click(); } },
  { name: "13-second-project", steps: async (page) => { await page.getByRole("button", { name: /Lançamento do relatório anual/ }).first().click(); } },
  { name: "14-table-english", query: "lang=en", steps: async () => {} },
  { name: "19-guide-welcome", query: "guide=1", steps: async () => {} },
  { name: "20-guide-new-task", query: "guide=1", steps: async (page) => { for (let i = 0; i < 2; i += 1) await page.locator(".onboarding-card").getByRole("button", { name: "Próximo" }).click(); } },
  { name: "21-guide-table", query: "guide=1", steps: async (page) => { for (let i = 0; i < 3; i += 1) await page.locator(".onboarding-card").getByRole("button", { name: "Próximo" }).click(); } },
  { name: "22-guide-menus", query: "guide=1", steps: async (page) => { for (let i = 0; i < 6; i += 1) await page.locator(".onboarding-card").getByRole("button", { name: "Próximo" }).click(); } },
  { name: "23-guide-empty", query: "fixture=empty&guide=1", steps: async (page) => { await page.locator(".onboarding-card").getByRole("button", { name: "Próximo" }).click(); } },
  { name: "24-kanban-new-task", steps: async (page) => { await page.getByRole("tab", { name: "Kanban" }).click(); } },
  { name: "18-filters-open", steps: async (page) => { await page.getByRole("button", { name: /Filtros/ }).click(); await page.locator("#task-filter-panel select").first().selectOption("IN_PROGRESS"); } },
  { name: "17-table-selected", steps: async (page) => { await page.locator(".selection-cell input[type=checkbox]").first().check(); } },
  {
    name: "15-update-available",
    query: "update=available",
    steps: async (page) => { await page.locator(".help-update-badge").waitFor({ timeout: 15_000 }); },
  },
  {
    name: "16-update-available-menu",
    query: "update=available",
    steps: async (page) => {
      await page.locator(".help-update-badge").waitFor({ timeout: 15_000 });
      await openMenu("Ajuda")(page);
    },
  },
];

const server = await createServer({
  root: PROJECT_ROOT,
  logLevel: "error",
  server: { port: 5199, strictPort: false, hmr: false },
});
await server.listen();
const baseUrl = `${server.resolvedUrls.local[0]}tests/visual/index.html`;
const browser = await chromium.launch({ channel: "msedge" });
const failures = [];

try {
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  const only = (process.env.VISUAL_ONLY ?? "").split(",").map((name) => name.trim()).filter(Boolean);
  for (const scene of SCENES.filter((candidate) => only.length === 0 || only.includes(candidate.name))) {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "pt-BR" });
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED_TIME);
    try {
      const query = [scene.query, process.env.VISUAL_QUERY].filter(Boolean).join("&");
      await page.goto(query === "" ? baseUrl : `${baseUrl}?${query}`);
      await page.addStyleTag({ content: STILL_CSS });
      await page.locator("#root *").first().waitFor({ timeout: 15_000 });
      await page.waitForLoadState("networkidle");
      await scene.steps(page);
      await page.waitForTimeout(400);
      await page.screenshot({ path: resolve(OUTPUT, `${scene.name}.png`) });
      console.log(`✓ ${scene.name}`);
    } catch (error) {
      failures.push(scene.name);
      console.error(`× ${scene.name}: ${error instanceof Error ? error.message.split("\n")[0] : String(error)}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}

console.log(`Capturas em ${relative(PROJECT_ROOT, OUTPUT)}`);
if (failures.length > 0) process.exitCode = 1;
