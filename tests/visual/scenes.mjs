// Scenes shared by the screenshot capture and the contrast audit. Each scene is
// opened on a fresh page of the visual harness; `query` is appended to the
// harness URL and `steps` bring the interface to the state to be checked.

const openMenu = (title) => async (page) => {
  await page.locator("summary", { hasText: new RegExp(`^${title}`) }).click();
};

const nextGuideStep = (count) => async (page) => {
  for (let index = 0; index < count; index += 1) {
    await page.locator(".onboarding-card").getByRole("button", { name: "Próximo" }).click();
  }
};

/** @type {{ name: string, query?: string, steps: (page: import("playwright-core").Page) => Promise<void> }[]} */
export const SCENES = [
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
  { name: "17-table-selected", steps: async (page) => { await page.locator(".selection-cell input[type=checkbox]").first().check(); } },
  {
    name: "18-filters-open",
    steps: async (page) => {
      await page.getByRole("button", { name: /Filtros/ }).click();
      await page.locator("#task-filter-panel select").first().selectOption("IN_PROGRESS");
    },
  },
  { name: "19-guide-welcome", query: "guide=1", steps: async () => {} },
  { name: "20-guide-new-task", query: "guide=1", steps: nextGuideStep(2) },
  { name: "21-guide-table", query: "guide=1", steps: nextGuideStep(3) },
  { name: "22-guide-menus", query: "guide=1", steps: nextGuideStep(6) },
  { name: "23-guide-empty", query: "fixture=empty&guide=1", steps: nextGuideStep(1) },
  { name: "24-kanban-new-task", steps: async (page) => { await page.getByRole("tab", { name: "Kanban" }).click(); } },
  {
    // Empty-project state of the Table, with the "Criar primeira tarefa" button.
    name: "25-empty-project",
    query: "fixture=empty",
    steps: async (page) => {
      await page.getByRole("button", { name: "Criar primeiro projeto" }).click();
      await page.getByLabel("Nome").fill("Projeto novo");
      await page.getByRole("button", { name: "Criar", exact: true }).click();
      await page.getByRole("button", { name: "Criar primeira tarefa" }).waitFor();
    },
  },
];

export function selectScenes(onlyList = process.env.VISUAL_ONLY ?? "") {
  const only = onlyList.split(",").map((name) => name.trim()).filter(Boolean);
  return SCENES.filter((scene) => only.length === 0 || only.includes(scene.name));
}
