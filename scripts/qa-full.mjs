// Complete local regression run before a release (docs/release-runbook.md §5).
//
//   npm run qa:full
//   npm run qa:full -- --skip=rust,performance     (skip step groups)
//   npm run qa:full -- --only=layout,contrast      (run only some groups)
//
// Runs every quality gate of the CI plus the interface checks of the visual
// harness (layout, contrast and the screenshot comparison with the reference
// approved on this computer) and writes a report to .local/qa/<timestamp>/.
// Every step runs even when an earlier one fails, so one execution lists all
// problems. Exit code: 0 approved, 1 failed, 2 only visual changes to review.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Vitest resolves its runner by path and fails when the drive letter is lower
// case (as when the shell was opened in "c:\..."), so normalise it here.
const PROJECT_ROOT = resolve(import.meta.dirname, "..").replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const VISUAL_ROOT = resolve(PROJECT_ROOT, ".local", "visual");
const CARGO_MANIFEST = "src-tauri/Cargo.toml";
const THEMES = ["light", "dark"];

const pad = (value) => String(value).padStart(2, "0");
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
const REPORT_DIR = resolve(PROJECT_ROOT, ".local", "qa", stamp);
const LOG_DIR = resolve(REPORT_DIR, "logs");
const captureLabel = (theme) => `qa-${stamp}-${theme}`;

const argumentList = (name) => {
  const argument = process.argv.slice(2).find((value) => value.startsWith(`--${name}=`));
  return argument === undefined ? [] : argument.slice(name.length + 3).split(",").map((value) => value.trim()).filter(Boolean);
};
const skip = argumentList("skip");
const only = argumentList("only");

/** @type {{ id: string, group: string, title: string, command?: string, run?: () => Promise<StepOutcome> }[]} */
const STEPS = [
  { id: "audit", group: "deps", title: "npm audit", command: "npm audit --audit-level=low" },
  { id: "docs", group: "docs", title: "Índice de documentação", command: "pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/Test-DocumentationIndex.ps1 -RequireEnglishPairs" },
  { id: "lint", group: "frontend", title: "Lint", command: "npm run lint" },
  { id: "typecheck", group: "frontend", title: "Typecheck", command: "npm run typecheck" },
  { id: "test", group: "frontend", title: "Testes unitários e de interface", command: "npm run test" },
  { id: "e2e-application", group: "frontend", title: "Jornada E2E de aplicação", command: "npm run test:e2e:application" },
  { id: "performance", group: "performance", title: "Orçamentos de desempenho", command: "npm run test:performance" },
  { id: "build", group: "frontend", title: "Build do frontend", command: "npm run build" },
  { id: "rust-fmt", group: "rust", title: "Formatação Rust", command: `cargo fmt --manifest-path ${CARGO_MANIFEST} --all -- --check` },
  { id: "rust-clippy", group: "rust", title: "Clippy", command: `cargo clippy --manifest-path ${CARGO_MANIFEST} --locked --all-targets -- -D warnings` },
  { id: "rust-test", group: "rust", title: "Testes Rust e E2E nativo", command: `cargo test --manifest-path ${CARGO_MANIFEST} --locked --all-targets` },
  { id: "layout", group: "layout", title: "Layout e rolagem (4 tamanhos × 2 temas)", command: `node tests/visual/layout-check.mjs ${relative(PROJECT_ROOT, REPORT_DIR)}` },
  { id: "contrast", group: "contrast", title: "Contraste (todas as cenas × 2 temas)", command: `node tests/visual/contrast-check.mjs ${relative(PROJECT_ROOT, REPORT_DIR)}` },
  { id: "visual", group: "visual", title: "Regressão visual contra a referência aprovada", run: runVisualRegression },
];

/**
 * @typedef {{ status: "ok" | "failed" | "review", detail?: string }} StepOutcome
 */

function runCommand(command, logName, extraEnv = {}) {
  return new Promise((resolvePromise) => {
    const log = createWriteStream(resolve(LOG_DIR, `${logName}.log`));
    log.write(`$ ${command}\n\n`);
    const child = spawn(command, { cwd: PROJECT_ROOT, shell: true, env: { ...process.env, ...extraEnv, FORCE_COLOR: "0", NO_COLOR: "1" } });
    child.stdout.pipe(log, { end: false });
    child.stderr.pipe(log, { end: false });
    child.on("error", (error) => {
      log.end(`\n${error.message}\n`);
      resolvePromise(1);
    });
    child.on("close", (code) => {
      log.end(`\n[exit ${code ?? "?"}]\n`);
      resolvePromise(code ?? 1);
    });
  });
}

async function runVisualRegression() {
  const missing = [];
  const changed = [];
  for (const theme of THEMES) {
    const code = await runCommand(`node tests/visual/capture.mjs ${captureLabel(theme)}`, `visual-capture-${theme}`, { VISUAL_QUERY: `theme=${theme}` });
    if (code !== 0) return { status: "failed", detail: `falha ao capturar o tema ${theme}` };
    const approved = resolve(VISUAL_ROOT, `approved-${theme}`);
    if (!(await stat(approved).catch(() => null))?.isDirectory()) {
      missing.push(theme);
      const files = (await readdir(resolve(VISUAL_ROOT, captureLabel(theme)))).filter((name) => name.endsWith(".png")).sort();
      for (const file of files) changed.push({ theme, file, status: "new" });
      continue;
    }
    await runCommand(`node tests/visual/compare.mjs approved-${theme} ${captureLabel(theme)}`, `visual-compare-${theme}`);
    const summaryPath = resolve(VISUAL_ROOT, `diff-approved-${theme}-vs-${captureLabel(theme)}`, "summary.json");
    const summary = JSON.parse(await readFile(summaryPath, "utf8").catch(() => "null"));
    if (summary === null) return { status: "failed", detail: `comparação do tema ${theme} não gerou resumo` };
    for (const scene of summary.scenes.filter((item) => item.status !== "same" && item.status !== "noise")) changed.push({ theme, ...scene });
  }
  await writeVisualReview(changed);
  if (missing.length > 0) {
    return { status: "review", detail: `sem referência aprovada para ${missing.join(" e ")}; revise as capturas e rode npm run visual:approve` };
  }
  if (changed.length > 0) {
    return { status: "review", detail: `${changed.length} cena(s) mudaram; ver visual-review.html` };
  }
  return { status: "ok", detail: "todas as cenas iguais à referência" };
}

async function writeVisualReview(changed) {
  const fileUrl = (...parts) => pathToFileURL(resolve(VISUAL_ROOT, ...parts)).href;
  const labels = { changed: "mudou", missing: "ausente", size: "tamanho diferente", new: "sem referência aprovada" };
  const rows = changed.map((scene) => {
    const current = fileUrl(captureLabel(scene.theme), scene.file);
    const approved = fileUrl(`approved-${scene.theme}`, scene.file);
    const diff = fileUrl(`diff-approved-${scene.theme}-vs-${captureLabel(scene.theme)}`, scene.file);
    const info = scene.status === "changed" ? `${scene.changedPixels} px (${scene.percent}%), máx. Δ ${scene.maxDelta}` : labels[scene.status];
    const cell = (src, show) => (show ? `<a href="${src}"><img src="${src}" alt=""></a>` : "<span>—</span>");
    return `<section><h2>${scene.theme} · ${scene.file} <small>${info}</small></h2><div class="grid">
${cell(approved, scene.status !== "new")}${cell(current, scene.status !== "missing")}${cell(diff, scene.status === "changed")}</div></section>`;
  }).join("\n");
  const html = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>QA visual ${stamp}</title>
<style>body{font:14px system-ui;margin:24px;background:#f4f4f2;color:#1d232b}h1{font-size:20px}h2{font-size:15px;margin:28px 0 8px}small{color:#555;font-weight:400}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.head{font-weight:600}img{width:100%;border:1px solid #bbb;background:#fff}</style>
<h1>Revisão visual — ${stamp}</h1>
<p>${changed.length === 0 ? "Nenhuma cena mudou em relação à referência aprovada." : "Colunas: referência aprovada · captura atual · pixels alterados em vermelho. Clique para ampliar."}</p>
<p>Se as mudanças forem esperadas: <code>npm run visual:approve</code></p>
${rows}</html>\n`;
  await writeFile(resolve(REPORT_DIR, "visual-review.html"), html);
}

async function gitInfo() {
  const read = (command) => new Promise((resolvePromise) => {
    const child = spawn(command, { cwd: PROJECT_ROOT, shell: true });
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.on("close", () => resolvePromise(output.trim()));
    child.on("error", () => resolvePromise(""));
  });
  const [commit, branch, status] = await Promise.all([
    read("git rev-parse --short HEAD"),
    read("git branch --show-current"),
    read("git status --porcelain"),
  ]);
  return { commit, branch, dirty: status !== "" };
}

const formatDuration = (milliseconds) => {
  const seconds = Math.round(milliseconds / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}min ${pad(seconds % 60)}s`;
};
const STATUS_LABEL = { ok: "✓ aprovado", failed: "× falhou", review: "! revisar", skipped: "– pulado" };

await mkdir(LOG_DIR, { recursive: true });
const git = await gitInfo();
console.log(`qa:full ${stamp} · ${git.branch || "(sem branch)"} @ ${git.commit}${git.dirty ? " (com alterações locais)" : ""}`);
console.log(`Relatório: ${relative(PROJECT_ROOT, REPORT_DIR)}\n`);

const results = [];
const startedAt = Date.now();
for (const step of STEPS) {
  const selected = (only.length === 0 || only.includes(step.group) || only.includes(step.id))
    && !skip.includes(step.group) && !skip.includes(step.id);
  if (!selected) {
    results.push({ ...step, status: "skipped", duration: 0 });
    console.log(`– ${step.title} (pulado)`);
    continue;
  }
  process.stdout.write(`… ${step.title}\n`);
  const begin = Date.now();
  const outcome = step.run ? await step.run() : { status: (await runCommand(step.command, step.id)) === 0 ? "ok" : "failed" };
  const duration = Date.now() - begin;
  results.push({ ...step, ...outcome, duration });
  console.log(`${STATUS_LABEL[outcome.status]} ${step.title} (${formatDuration(duration)})${outcome.detail ? ` — ${outcome.detail}` : ""}`);
}

const failed = results.filter((result) => result.status === "failed");
const review = results.filter((result) => result.status === "review");
const skipped = results.filter((result) => result.status === "skipped");
const verdict = failed.length > 0 ? "REPROVADO" : review.length > 0 ? "REVISAR VISUAL" : skipped.length > 0 ? "APROVADO PARCIAL" : "APROVADO";

const tailOf = async (id) => {
  const text = await readFile(resolve(LOG_DIR, `${id}.log`), "utf8").catch(() => "");
  return text.split(/\r?\n/).filter((line) => line.trim() !== "").slice(-25).join("\n");
};
const lines = [
  `# QA completo — ${verdict}`,
  "",
  `- Execução: ${stamp} (${formatDuration(Date.now() - startedAt)})`,
  `- Código: ${git.branch || "(sem branch)"} @ ${git.commit}${git.dirty ? " — com alterações locais não commitadas" : ""}`,
  `- Logs: \`logs/\`; revisão visual: \`visual-review.html\``,
  "",
  "| Etapa | Resultado | Tempo | Observação |",
  "| --- | --- | ---: | --- |",
  ...results.map((result) => `| ${result.title} | ${STATUS_LABEL[result.status]} | ${result.status === "skipped" ? "—" : formatDuration(result.duration)} | ${result.detail ?? ""} |`),
];
for (const result of failed) {
  lines.push("", `## ${result.title}`, "", "```text", await tailOf(result.id), "```");
}
if (review.length > 0) {
  lines.push("", "## Revisão visual", "", "Abra `visual-review.html`. Se as mudanças forem esperadas, aprove a nova referência com `npm run visual:approve`; se não, trate como regressão.");
}
await writeFile(resolve(REPORT_DIR, "report.md"), `${lines.join("\n")}\n`);
const latestPath = resolve(PROJECT_ROOT, ".local", "qa", "latest.json");
const previousCaptures = JSON.parse(await readFile(latestPath, "utf8").catch(() => "{}")).captures ?? null;
await writeFile(latestPath, `${JSON.stringify({
  stamp,
  verdict,
  commit: git.commit,
  branch: git.branch,
  dirty: git.dirty,
  report: relative(PROJECT_ROOT, resolve(REPORT_DIR, "report.md")),
  // Keeps the captures of the last run that included the visual step, so
  // `npm run visual:approve` still works after a partial run.
  captures: results.find((result) => result.id === "visual")?.status === "skipped"
    ? previousCaptures
    : Object.fromEntries(THEMES.map((theme) => [theme, captureLabel(theme)])),
  steps: results.map(({ id, status, duration, detail }) => ({ id, status, duration, detail })),
}, null, 2)}\n`);

console.log(`\nResultado: ${verdict}`);
console.log(`Relatório: ${relative(PROJECT_ROOT, resolve(REPORT_DIR, "report.md"))}`);
process.exitCode = failed.length > 0 ? 1 : review.length > 0 ? 2 : 0;
