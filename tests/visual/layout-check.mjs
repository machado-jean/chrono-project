/* global getComputedStyle -- used inside locator.evaluate, which runs in the browser */
// Layout regression for the documented scroll and selection contracts
// (docs/views.md): checked in Table, Kanban and Gantt, light and dark themes,
// at narrow, medium and wide window sizes.
//
//   npm run qa:layout
//   npm run qa:layout -- <output-dir>   (JSON report; default .local/visual/checks)
//
// For each view it verifies that the page never scrolls sideways, the project
// header scrolls away until the filters stick below the menu bar, the page does
// not scroll past that point, the Table column titles stay under the filters,
// each view keeps its own scroll area, and the Gantt horizontal scrollbar stays
// visible and aligned with the timeline. It also checks that selecting a task
// does not move the table.
import { mkdir, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";

import { firstLine, openHarnessPage, PROJECT_ROOT, startHarness, THEMES, VISUAL_ROOT } from "./harness.mjs";

const OUTPUT = resolve(process.argv[2] ?? resolve(VISUAL_ROOT, "checks"));
const SIZES = [
  { width: 947, height: 950 },
  { width: 1294, height: 800 },
  { width: 1600, height: 1000 },
  { width: 1920, height: 1000 },
];
const SELECTION_WIDTHS = [947, 1294, 1600];
const results = [];

const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  if (!pass) console.log(`× ${name} ${detail}`);
};

const rectOf = (page, selector) => page.locator(selector).first().evaluate((element) => {
  const rect = element.getBoundingClientRect();
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height, width: rect.width };
});

async function checkViews(harness, theme, viewport) {
  const prefix = `${theme} ${viewport.width}×${viewport.height}`;
  const { page, context } = await openHarnessPage(harness, { query: `theme=${theme}`, viewport });
  try {
    const collapsed = page.getByRole("button", { name: "Expandir subtarefas" });
    while ((await collapsed.count()) > 0) await collapsed.first().click();
    const main = page.locator(".workspace-main").first();

    for (const view of ["Tabela", "Kanban", "Gantt"]) {
      const label = `${prefix} ${view}`;
      await main.evaluate((element) => { element.scrollTop = 0; });
      await page.getByRole("tab", { name: view }).click();
      if (view === "Gantt") await page.locator(".wx-bar").first().waitFor({ state: "attached", timeout: 15_000 });
      await page.waitForTimeout(400);

      const sideways = await main.evaluate((element) => ({ scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }));
      check(`${label}: sem rolagem horizontal na página`, sideways.scrollWidth <= sideways.clientWidth + 1, JSON.stringify(sideways));

      const filtersBefore = await rectOf(page, ".task-filters");
      await page.mouse.move(Math.round(viewport.width / 2), viewport.height - 120);
      for (let step = 0; step < 12; step += 1) {
        await page.mouse.wheel(0, 250);
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(350);

      const header = await rectOf(page, ".project-header");
      const filters = await rectOf(page, ".task-filters");
      const mainTop = await main.evaluate((element) => element.getBoundingClientRect().top);
      check(`${label}: cabeçalho do projeto sai de cena`, header.bottom <= filters.top + 1, `cabeçalho=${header.bottom.toFixed(0)} filtros=${filters.top.toFixed(0)}`);
      check(`${label}: filtros fixos abaixo do menu`, Math.abs(filters.top - mainTop) <= 2 && filters.top < filtersBefore.top, `filtros ${filtersBefore.top.toFixed(0)}→${filters.top.toFixed(0)} menu=${mainTop.toFixed(0)}`);

      const overscroll = await main.evaluate((element) => {
        const workspace = element.querySelector(".project-workspace");
        const space = workspace ? parseFloat(workspace.style.getPropertyValue("--project-header-scroll-space")) || 0 : 0;
        return { max: element.scrollHeight - element.clientHeight, space };
      });
      check(`${label}: página não rola além do cabeçalho`, overscroll.max <= overscroll.space + 2, JSON.stringify(overscroll));

      if (view === "Tabela") {
        const columnTitle = await rectOf(page, ".task-table th");
        check(`${label}: títulos de coluna logo abaixo dos filtros`, Math.abs(columnTitle.top - filters.bottom) <= 2, `títulos=${columnTitle.top.toFixed(0)} filtros=${filters.bottom.toFixed(0)}`);
        const scrollbar = await rectOf(page, ".table-horizontal-scrollbar");
        check(`${label}: barra horizontal da Tabela visível`, scrollbar.bottom <= viewport.height + 1, `fim=${scrollbar.bottom.toFixed(0)}`);
        const list = await page.locator(".table-scroll").first().evaluate((element) => {
          const before = element.scrollTop;
          const atEnd = before + element.clientHeight >= element.scrollHeight - 1;
          element.scrollTop = atEnd ? before - 200 : before + 200;
          return { scrollable: element.scrollHeight > element.clientHeight, moved: element.scrollTop !== before };
        });
        check(`${label}: lista de tarefas rola abaixo dos filtros`, !list.scrollable || list.moved, JSON.stringify(list));
      }

      if (view === "Kanban") {
        const column = await page.locator(".kanban-column").first().evaluate((element) => {
          const scroller = [element, ...element.querySelectorAll("*")].find((candidate) =>
            candidate.scrollHeight > candidate.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(candidate).overflowY));
          if (!scroller) return { scrollable: false, moved: false };
          const before = scroller.scrollTop;
          const atEnd = before + scroller.clientHeight >= scroller.scrollHeight - 1;
          scroller.scrollTop = atEnd ? before - 150 : before + 150;
          return { scrollable: true, moved: scroller.scrollTop !== before };
        });
        check(`${label}: colunas do Kanban rolam`, !column.scrollable || column.moved, JSON.stringify(column));
      }

      if (view === "Gantt") {
        const scrollbar = await rectOf(page, ".gantt-horizontal-scrollbar");
        check(`${label}: barra horizontal do Gantt visível`, scrollbar.height > 0 && scrollbar.bottom <= viewport.height + 1, `fim=${scrollbar.bottom.toFixed(0)}`);
        const chart = await rectOf(page, ".gantt-chart-shell .wx-chart");
        check(`${label}: linha do tempo do Gantt visível`, chart.width > 150, `largura=${chart.width.toFixed(0)}`);
        const aligned = Math.abs(chart.left - scrollbar.left) <= 2 && scrollbar.right <= chart.right + 2;
        check(`${label}: barra horizontal alinhada à linha do tempo`, aligned, `linha=${chart.left.toFixed(0)}–${chart.right.toFixed(0)} barra=${scrollbar.left.toFixed(0)}–${scrollbar.right.toFixed(0)}`);
        const vertical = await page.locator(".gantt-vertical-scroll-input").first().evaluate((element) => Number(element.max));
        check(`${label}: rolagem vertical do Gantt disponível`, vertical > 0, `max=${vertical}`);
      }
    }
  } finally {
    await context.close();
  }
}

async function checkSelectionShift(harness, theme, width) {
  const { page, context } = await openHarnessPage(harness, { query: `theme=${theme}`, viewport: { width, height: 900 } });
  try {
    await page.locator(".table-scroll").waitFor();
    const tableTop = () => page.locator(".table-scroll-shell").first().evaluate((element) => Math.round(element.getBoundingClientRect().top));
    const before = await tableTop();
    await page.locator(".selection-cell input[type=checkbox]").first().check();
    await page.waitForTimeout(200);
    const after = await tableTop();
    check(`${theme} ${width}px: selecionar não desloca a tabela`, after === before, `deslocamento=${after - before}px`);
  } finally {
    await context.close();
  }
}

const harness = await startHarness();
try {
  for (const theme of THEMES) {
    for (const viewport of SIZES) {
      try {
        await checkViews(harness, theme, viewport);
      } catch (error) {
        check(`${theme} ${viewport.width}×${viewport.height}: execução`, false, firstLine(error));
      }
    }
    for (const width of SELECTION_WIDTHS) {
      try {
        await checkSelectionShift(harness, theme, width);
      } catch (error) {
        check(`${theme} ${width}px: seleção`, false, firstLine(error));
      }
    }
  }
} finally {
  await harness.close();
}

await mkdir(OUTPUT, { recursive: true });
const reportPath = resolve(OUTPUT, "layout.json");
await writeFile(reportPath, `${JSON.stringify(results, null, 2)}\n`);
const failed = results.filter((result) => !result.pass);
console.log(`\n${results.length - failed.length}/${results.length} verificações de layout OK`);
console.log(`Relatório em ${relative(PROJECT_ROOT, reportPath)}`);
if (failed.length > 0) process.exitCode = 1;
