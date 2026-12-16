import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, open, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Browser, type CDPSession, type Locator, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PROJECT_ROOT = resolve(import.meta.dirname, "..", "..");
const RUN_ID = randomUUID();
const E2E_ROOT = resolve(PROJECT_ROOT, ".local", "e2e", "runs", RUN_ID);
const DATA_DIR = resolve(E2E_ROOT, "data");
const WEBVIEW_DIR = resolve(E2E_ROOT, "webview");
const ARTIFACTS_DIR = resolve(E2E_ROOT, "artifacts");
const PACKAGE_PATH = resolve(ARTIFACTS_DIR, "workspace.chronoproject");
const PDF_PATH = resolve(ARTIFACTS_DIR, "project-report.pdf");
const EXECUTABLE = resolve(PROJECT_ROOT, "src-tauri", "target", "debug", "chrono-project.exe");
type SearchContext = Page | Locator;

interface RunningApp {
  readonly browser: Browser;
  readonly child: ChildProcess;
  readonly page: Page;
  readonly profile: string;
}

interface AccessibilityNode {
  readonly name?: { readonly value?: string };
  readonly role?: { readonly value?: string };
}

function assertInsideE2eRoot(path: string): void {
  const pathFromRoot = relative(E2E_ROOT, resolve(path));
  if (pathFromRoot.startsWith("..") || pathFromRoot.length === 0) {
    throw new Error(`Caminho E2E inseguro: ${path}`);
  }
}

async function resetE2eRoot(): Promise<void> {
  if (relative(PROJECT_ROOT, E2E_ROOT) !== join(".local", "e2e", "runs", RUN_ID)) {
    throw new Error(`Raiz E2E inesperada: ${E2E_ROOT}`);
  }
  await Promise.all([mkdir(DATA_DIR, { recursive: true }), mkdir(ARTIFACTS_DIR, { recursive: true })]);
}

async function resetRuntimeData(): Promise<void> {
  for (const path of [DATA_DIR, WEBVIEW_DIR]) {
    assertInsideE2eRoot(path);
    await rm(path, { force: true, recursive: true });
  }
  await mkdir(DATA_DIR, { recursive: true });
}

async function allocatePort(): Promise<number> {
  const server = createServer();
  try {
    await new Promise<void>((resolveListen, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolveListen);
    });
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("Porta CDP indisponível");
    return address.port;
  } finally {
    if (server.listening) {
      await new Promise<void>((resolveClose) => { server.close(() => { resolveClose(); }); });
    }
  }
}

async function waitUntil<T>(operation: () => Promise<T | false> | T | false, description: string): Promise<T> {
  const deadline = Date.now() + 20_000;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const result = await operation();
      if (result !== false) return result;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  const lastErrorMessage = lastError instanceof Error ? lastError.message : "";
  throw new Error(`Tempo esgotado aguardando ${description}.${lastErrorMessage.length === 0 ? "" : ` ${lastErrorMessage}`}`);
}

async function startApp(): Promise<RunningApp> {
  const lock = await open(resolve(E2E_ROOT, "active.lock"), "wx");
  await lock.close();
  const port = await allocatePort();
  const cdpUrl = `http://127.0.0.1:${String(port)}`;
  const launchId = randomUUID();
  const profile = resolve(WEBVIEW_DIR, launchId);
  await mkdir(profile, { recursive: true });
  const child = spawn(EXECUTABLE, [], {
    cwd: PROJECT_ROOT,
    env: {
      ...process.env,
      CHRONO_PROJECT_E2E_RUN_ID: RUN_ID,
      WEBVIEW2_USER_DATA_FOLDER: profile,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${String(port)}`,
      CHRONO_PROJECT_E2E_EXPORT_PATH: PACKAGE_PATH,
      CHRONO_PROJECT_E2E_IMPORT_PATH: PACKAGE_PATH,
      CHRONO_PROJECT_E2E_PDF_PATH: PDF_PATH,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let diagnostic = "";
  await writeFile(resolve(ARTIFACTS_DIR, `${launchId}.json`), JSON.stringify({ runId: RUN_ID, pid: child.pid, port, profile, startedAt: new Date().toISOString() }, null, 2));
  child.stdout.on("data", (chunk: Buffer) => { diagnostic += chunk.toString(); });
  child.stderr.on("data", (chunk: Buffer) => { diagnostic += chunk.toString(); });

  try {
    await waitUntil(async () => {
      if (child.exitCode !== null) {
        throw new Error(`Chrono Project E2E encerrou com código ${String(child.exitCode)}.`);
      }
      try {
        const response = await fetch(`${cdpUrl}/json/version`);
        return response.ok && diagnostic.includes("started with database schema");
      } catch {
        return false;
      }
    }, `o WebView2 expor CDP em ${cdpUrl}`);
  } catch (error) {
    stopProcessTree(child);
    await writeFile(resolve(ARTIFACTS_DIR, `${launchId}.log`), diagnostic);
    await rm(resolve(E2E_ROOT, "active.lock"));
    const message = error instanceof Error ? error.message : "Falha desconhecida ao iniciar o E2E.";
    throw new Error(`${message}\n${diagnostic}`, { cause: error });
  }

  try {
    const browser = await chromium.connectOverCDP(cdpUrl);
    const page = await waitUntil(() => {
      const pages = browser.contexts().flatMap((context) => context.pages());
      return pages.find((candidate) => !candidate.url().startsWith("devtools://")) ?? false;
    }, "a página principal do Chrono Project");
    await page.waitForLoadState("domcontentloaded");
    // Cada abertura usa um perfil WebView2 novo, então o guia de primeiros passos aparece.
    const skipGuide = page.locator(".onboarding-card").getByRole("button", { name: "Pular guia" });
    await skipGuide.click({ timeout: 15_000 }).catch(() => undefined);
    const version = browser.version();
    await writeFile(resolve(ARTIFACTS_DIR, `${launchId}-runtime.json`), JSON.stringify({ version, url: page.url(), connectedAt: new Date().toISOString() }, null, 2));
    return { browser, child, page, profile };
  } catch (error) {
    stopProcessTree(child);
    await rm(resolve(E2E_ROOT, "active.lock"));
    throw error;
  }
}

function stopProcessTree(child: ChildProcess | null): void {
  if (child?.exitCode !== null) return;
  if (child.pid === undefined) {
    child.kill();
    return;
  }
  spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {
    encoding: "utf8",
    windowsHide: true,
  });
}

async function stopApp(app: RunningApp | null): Promise<void> {
  if (app === null) return;
  if (app.child.pid !== undefined && app.child.exitCode === null) {
    spawnSync("powershell.exe", ["-NoProfile", "-Command", `(Get-Process -Id ${String(app.child.pid)} -ErrorAction SilentlyContinue).CloseMainWindow()`], { windowsHide: true });
    try {
      await waitUntil(() => app.child.exitCode !== null, "o fechamento normal da janela");
    } catch {
      stopProcessTree(app.child);
    }
  }
  await app.browser.close();
  await waitUntil(() => app.child.exitCode !== null || app.child.signalCode !== null, "o encerramento do processo de teste");
  const profileLiteral = app.profile.replaceAll("'", "''");
  await waitUntil(() => {
    const result = spawnSync("powershell.exe", ["-NoProfile", "-Command", `$p = @(Get-CimInstance Win32_Process -Filter "name = 'msedgewebview2.exe'" -ErrorAction Stop | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${profileLiteral}') }); Write-Output $p.Count`], { windowsHide: true, encoding: "utf8" });
    if (result.status !== 0) throw new Error(result.stderr);
    return result.stdout.trim() === "0";
  }, "o encerramento do WebView2 isolado");
  await rm(resolve(E2E_ROOT, "active.lock"));
}

async function workspaceSnapshot(page: Page): Promise<unknown> {
  return await page.evaluate(async () => {
    const bridge = Reflect.get(window, "__TAURI_INTERNALS__") as { invoke: (command: string) => Promise<unknown> };
    const workspace = await bridge.invoke("load_workspace") as { calendars: Record<string, unknown>[] };
    // Built-in calendars are recreated by migrations in the empty destination.
    // Compare their scheduling content, not destination creation timestamps.
    for (const calendar of workspace.calendars) {
      if (calendar.id === "00000000-0000-4000-8000-000000000001" || calendar.id === "00000000-0000-4000-8000-000000000002") {
        delete calendar.createdAt;
        delete calendar.updatedAt;
      }
    }
    return workspace;
  });
}

async function schedulingSnapshot(page: Page): Promise<{
  readonly dependencies: number;
  readonly tasks: Readonly<Record<string, { readonly startDate: string | null; readonly endDate: string | null; readonly durationDays: number | null }>>;
}> {
  return await page.evaluate(async () => {
    const bridge = Reflect.get(window, "__TAURI_INTERNALS__") as { invoke: (command: string) => Promise<unknown> };
    const workspace = await bridge.invoke("load_workspace") as {
      dependencies: unknown[];
      tasks: { title: string; startDate: string | null; endDate: string | null; durationDays: number | null }[];
    };
    return {
      dependencies: workspace.dependencies.length,
      tasks: Object.fromEntries(workspace.tasks.map((task) => [task.title, {
        startDate: task.startDate,
        endDate: task.endDate,
        durationDays: task.durationDays,
      }])),
    };
  });
}

async function emulateWindowsScale(cdp: CDPSession, scale: number): Promise<void> {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    deviceScaleFactor: scale,
    height: 640,
    mobile: false,
    screenHeight: 640,
    screenWidth: 960,
    width: 960,
  });
}

async function findByExactText(context: SearchContext, selector: string, text: string): Promise<Locator> {
  return await waitUntil(async () => {
    const candidates = context.locator(selector);
    const count = await candidates.count();
    for (let index = 0; index < count; index += 1) {
      const candidate = candidates.nth(index);
      if ((await candidate.innerText()).trim() === text) return candidate;
    }
    return false;
  }, `${selector} com texto “${text}”`);
}

async function waitForInputValue(locator: Locator, expected: string): Promise<void> {
  let actual = "";
  await waitUntil(async () => {
    actual = await locator.inputValue();
    if (actual !== expected) throw new Error(`Valor atual: “${actual}”.`);
    return true;
  }, `o valor “${expected}”`);
}

async function setValue(locator: Locator, value: string): Promise<void> {
  await locator.evaluate((element, nextValue) => {
    const prototype = element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, nextValue);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}

async function taskRow(page: Page, title: string, occurrence = 0): Promise<Locator> {
  return await waitUntil(async () => {
    const rows = page.locator("tr.task-row");
    let matchIndex = 0;
    for (let index = 0; index < await rows.count(); index += 1) {
      const row = rows.nth(index);
      if (await row.locator('[aria-label="Título da tarefa"]').inputValue() !== title) continue;
      if (matchIndex === occurrence) return row;
      matchIndex += 1;
    }
    return false;
  }, `a linha da tarefa “${title}”`);
}

async function waitForTaskCount(page: Page, expected: number): Promise<void> {
  const label = `${String(expected)} ${expected === 1 ? "tarefa" : "tarefas"}`;
  await waitUntil(async () => (await page.locator(".project-meta").innerText()).includes(label), label);
}

async function createTask(page: Page, title: string, parentLabel?: string): Promise<void> {
  await page.locator("#quick-task-parent").selectOption({ label: parentLabel ?? "Sem tarefa-pai" });
  await setValue(page.locator("#quick-task-title"), title);
  await page.locator(".quick-task-form button[type=\"submit\"]").click();
}

async function scheduleTask(page: Page, title: string, startDate: string, duration: number): Promise<void> {
  const row = await taskRow(page, title);
  await setValue(row.locator('[aria-label="Início da tarefa"]'), startDate);
  await setValue(row.locator('[aria-label="Duração da tarefa"]'), String(duration));
  const saveButton = await findByExactText(row, "button", "Salvar");
  await saveButton.click();
  await waitUntil(
    async () => {
      const buttonCount = await row.locator('button.save-row-button').count();
      const status = await row.locator('[role="status"]').innerText();
      if (buttonCount !== 0 || status !== "Salva") {
        throw new Error(`Estado atual: status “${status}”, ${String(buttonCount)} botão(ões) Salvar.`);
      }
      return true;
    },
    `o salvamento de “${title}”`,
  );
}

describe("fluxo mínimo do Chrono Project no Tauri real", () => {
  let app: RunningApp | null = null;

  beforeAll(async () => {
    expect(existsSync(EXECUTABLE)).toBe(true);
    await resetE2eRoot();
  });

  afterAll(async () => { await stopApp(app); });

  it("abre e encerra cinco vezes com perfis exclusivos", async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      app = await startApp();
      await findByExactText(app.page, "h1,h2,h3", "Organize seu primeiro projeto");
      await stopApp(app);
      app = null;
    }
  });

  it("impede duas instâncias no mesmo workspace e recupera após interrupção", async () => {
    app = await startApp();
    await expect(startApp()).rejects.toThrow();
    stopProcessTree(app.child);
    await stopApp(app); app = null;
    app = await startApp();
    await findByExactText(app.page, "h1,h2,h3", "Organize seu primeiro projeto");
    await stopApp(app); app = null;
  });

  it("planeja, propaga, visualiza, duplica, exporta e importa um workspace", async () => {
    app = await startApp();
    let { page } = app;
    await findByExactText(page, "h1,h2,h3", "Organize seu primeiro projeto");
    await page.locator('[aria-label="Criar projeto"]').click();
    const projectForm = page.locator("form.create-project-form");
    await setValue(projectForm.locator("input"), "E2E — Fluxo mínimo");
    await setValue(projectForm.locator("textarea"), "Workspace isolado criado por automação.");
    await (await findByExactText(projectForm, "button", "Criar")).click();
    await waitForInputValue(page.locator("#project-name"), "E2E — Fluxo mínimo");

    await createTask(page, "Tarefa A"); await waitForTaskCount(page, 1);
    await createTask(page, "Tarefa B"); await waitForTaskCount(page, 2);
    await createTask(page, "Tarefa C"); await waitForTaskCount(page, 3);
    await createTask(page, "Entrega com subtarefa"); await waitForTaskCount(page, 4);
    await createTask(page, "Subtarefa de validação", "4. Entrega com subtarefa"); await waitForTaskCount(page, 5);

    await scheduleTask(page, "Tarefa A", "2026-09-01", 2);
    await scheduleTask(page, "Tarefa B", "2026-09-03", 2);
    await scheduleTask(page, "Tarefa C", "2026-09-08", 1);
    await scheduleTask(page, "Subtarefa de validação", "2026-09-01", 3);

    const rowB = await taskRow(page, "Tarefa B");
    await rowB.locator('[aria-label="Nova predecessora de Tarefa B"]').selectOption({ label: "1. Tarefa A" });
    await rowB.locator('[aria-label="Confirmar predecessora de Tarefa B"]').click();
    await waitUntil(async () => (await rowB.innerText()).includes("1. Tarefa A"), "a predecessora de Tarefa B");
    const rowC = await taskRow(page, "Tarefa C");
    await rowC.locator('[aria-label="Nova predecessora de Tarefa C"]').selectOption({ label: "2. Tarefa B" });
    await rowC.locator('[aria-label="Confirmar predecessora de Tarefa C"]').click();
    await waitUntil(async () => (await rowC.innerText()).includes("2. Tarefa B"), "a predecessora de Tarefa C");
    await waitForInputValue(rowB.locator('[aria-label="Duração da tarefa"]'), "2");

    const rowA = await taskRow(page, "Tarefa A");
    await setValue(rowA.locator('[aria-label="Início da tarefa"]'), "2026-09-03");
    // A edição válida é persistida automaticamente; o botão Salvar aparece
    // somente enquanto existe rascunho ou para permitir nova tentativa.
    await waitUntil(
      async () => await rowA.locator('button.save-row-button').count() === 0 && (await rowA.locator('[role="status"]').innerText()) === "Salva",
      "o salvamento automático de Tarefa A",
    );
    expect(await schedulingSnapshot(page)).toMatchObject({
      dependencies: 2,
      tasks: {
        "Tarefa A": { startDate: "2026-09-03", endDate: "2026-09-04", durationDays: 2 },
        "Tarefa B": { startDate: "2026-09-04", endDate: "2026-09-07", durationDays: 2 },
        "Tarefa C": { startDate: "2026-09-07", endDate: "2026-09-07", durationDays: 1 },
      },
    });
    await waitForInputValue(rowB.locator('[aria-label="Início da tarefa"]'), "2026-09-04");
    await waitForInputValue(rowC.locator('[aria-label="Início da tarefa"]'), "2026-09-07");

    await (await findByExactText(page, '[role="tab"]', "Kanban")).click();
    await findByExactText(page, "h1,h2,h3", "Quadro Kanban");
    expect(await page.locator("article.kanban-card").count()).toBe(5);
    await (await findByExactText(page, '[role="tab"]', "Gantt")).click();
    await findByExactText(page, "h1,h2,h3", "Gráfico de Gantt");
    await page.locator('[data-testid="chronoproject-gantt"]').waitFor();
    await (await findByExactText(page, '[role="tab"]', "Tabela")).click();

    await (await findByExactText(page, "button", "Gerar PDF")).click();
    const pdfDialog = page.getByRole("dialog", { name: "Gerar PDF do projeto" });
    await pdfDialog.waitFor();
    await (await findByExactText(pdfDialog, "button", "Escolher local e salvar")).click();
    await waitUntil(async () => (await page.locator("body").innerText()).includes("PDF salvo em"), "a exportação PDF");
    const pdfBytes = await readFile(PDF_PATH);
    expect(pdfBytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdfBytes.length).toBeGreaterThan(10_000);

    const summaryRow = await taskRow(page, "Entrega com subtarefa");
    await (await findByExactText(summaryRow, "button", "Detalhes")).click();
    const detailsRow = summaryRow.locator("xpath=following-sibling::tr[1]");
    await (await findByExactText(detailsRow, "button", "Duplicar árvore")).click();
    await waitForTaskCount(page, 7);

    await (await findByExactText(page, "summary", "Arquivo")).click();
    await (await findByExactText(page, "button", "Exportar workspace")).click();
    await waitUntil(async () => (await page.locator("body").innerText()).includes("Workspace exportado para"), "a exportação do workspace");
    expect((await stat(PACKAGE_PATH)).size).toBeGreaterThan(0);
    const exportedWorkspace = await workspaceSnapshot(page);

    await stopApp(app); app = null;
    await resetRuntimeData();
    app = await startApp(); page = app.page;
    await findByExactText(page, "h1,h2,h3", "Organize seu primeiro projeto");
    await (await findByExactText(page, "summary", "Arquivo")).click();
    await (await findByExactText(page, "button", "Importar pacote")).click();
    const importDialog = page.locator('[role="dialog"]');
    await waitUntil(async () => (await importDialog.innerText()).includes("E2E — Fluxo mínimo"), "a prévia do pacote");
    await (await findByExactText(importDialog, "button", "Importar seleção")).click();

    await waitForInputValue(page.locator("#project-name"), "E2E — Fluxo mínimo");
    await waitForTaskCount(page, 7);
    await waitForInputValue((await taskRow(page, "Tarefa A")).locator('[aria-label="Início da tarefa"]'), "2026-09-03");
    await waitForInputValue((await taskRow(page, "Tarefa B")).locator('[aria-label="Início da tarefa"]'), "2026-09-04");
    await waitForInputValue((await taskRow(page, "Tarefa C")).locator('[aria-label="Início da tarefa"]'), "2026-09-07");
    expect((await (await taskRow(page, "Tarefa B")).innerText()).includes("1. Tarefa A")).toBe(true);
    expect((await (await taskRow(page, "Tarefa C")).innerText()).includes("2. Tarefa B")).toBe(true);

    await (await findByExactText(page, '[role="tab"]', "Kanban")).click();
    await findByExactText(page, "h1,h2,h3", "Quadro Kanban");
    expect(await page.locator("article.kanban-card").count()).toBe(7);
    await (await findByExactText(page, '[role="tab"]', "Gantt")).click();
    await findByExactText(page, "h1,h2,h3", "Gráfico de Gantt");
    await page.locator('[data-testid="chronoproject-gantt"]').waitFor();
    expect(await workspaceSnapshot(page)).toEqual(exportedWorkspace);
    await stopApp(app); app = null;
    app = await startApp();
    await waitForTaskCount(app.page, 7);
    expect(await workspaceSnapshot(app.page)).toEqual(exportedWorkspace);
  });

  it.each([1.25, 1.5])("mantém o conteúdo utilizável na escala de %sx", async (scale) => {
    if (app === null) app = await startApp();
    const cdp = await app.page.context().newCDPSession(app.page);
    await emulateWindowsScale(cdp, scale);
    await app.page.reload();
    await app.page.waitForLoadState("domcontentloaded");
    if (await app.page.locator('[role="tab"]').count() === 0) {
      await app.page.locator('[aria-label="Criar projeto"]').click();
      const projectForm = app.page.locator("form.create-project-form");
      await setValue(projectForm.locator("input"), "E2E — Escala e acessibilidade");
      await setValue(projectForm.locator("textarea"), "Projeto sintético para auditoria visual.");
      await (await findByExactText(projectForm, "button", "Criar")).click();
      await waitForInputValue(app.page.locator("#project-name"), "E2E — Escala e acessibilidade");
    }

    const layout = await app.page.evaluate(() => ({
      bodyWidth: document.body.scrollWidth,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
    await findByExactText(app.page, '[role="tab"]', "Tabela");
    await findByExactText(app.page, '[role="tab"]', "Kanban");
    await findByExactText(app.page, '[role="tab"]', "Gantt");

    await app.page.getByText("Ajuda", { exact: true }).click();
    await app.page.getByRole("button", { name: "Atalhos de teclado" }).click();
    await app.page.getByRole("dialog").waitFor();
    await app.page.keyboard.press("Escape");
    expect(await app.page.getByRole("dialog").count()).toBe(0);

    const tree = await cdp.send("Accessibility.getFullAXTree") as { readonly nodes: AccessibilityNode[] };
    const exposed = tree.nodes.map((node) => `${node.role?.value ?? ""}:${node.name?.value ?? ""}`);
    expect(exposed).toContain("complementary:Projetos");
    expect(exposed).toContain("navigation:Lista de projetos");
    expect(exposed).toContain("navigation:Menu principal");
    expect(exposed).toContain("main:");
    expect(exposed).toContain("tab:Tabela");
    expect(exposed).toContain("tab:Kanban");
    expect(exposed).toContain("tab:Gantt");
    await cdp.detach();
  });
});
