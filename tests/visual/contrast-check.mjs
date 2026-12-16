// Contrast regression: runs the audit in tests/visual/contrast-audit.mjs over
// every harness scene, in the light and dark themes, and fails when any text,
// disabled control or border falls below the documented minimum.
//
//   npm run qa:contrast
//   npm run qa:contrast -- <output-dir>   (JSON report; default .local/visual/checks)
//
// See docs/ux-accessibility.md for the thresholds.
import { mkdir, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";

import { auditContrastInPage } from "./contrast-audit.mjs";
import { firstLine, joinQuery, openHarnessPage, PROJECT_ROOT, startHarness, THEMES, VISUAL_ROOT } from "./harness.mjs";
import { selectScenes } from "./scenes.mjs";

const OUTPUT = resolve(process.argv[2] ?? resolve(VISUAL_ROOT, "checks"));
const findings = [];
const errors = [];

const harness = await startHarness();
try {
  for (const theme of THEMES) {
    for (const scene of selectScenes()) {
      const { page, context } = await openHarnessPage(harness, { query: joinQuery(scene.query, `theme=${theme}`) });
      try {
        await scene.steps(page);
        await page.waitForTimeout(300);
        const found = await page.evaluate(auditContrastInPage);
        for (const finding of found) findings.push({ theme, scene: scene.name, ...finding });
        console.log(`${found.length === 0 ? "✓" : "×"} ${theme}/${scene.name}${found.length === 0 ? "" : `: ${found.length} ocorrência(s)`}`);
        for (const finding of found) {
          const detail = finding.kind === "line"
            ? `borda ${finding.side} ${finding.line} sobre ${finding.background}`
            : `"${finding.text}" ${finding.foreground} sobre ${finding.background} (mín. ${finding.required})`;
          console.log(`    ${finding.kind} ${finding.ratio}:1 ${finding.element} ${detail}`);
        }
      } catch (error) {
        errors.push(`${theme}/${scene.name}`);
        console.error(`× ${theme}/${scene.name}: ${firstLine(error)}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await harness.close();
}

await mkdir(OUTPUT, { recursive: true });
const reportPath = resolve(OUTPUT, "contrast.json");
await writeFile(reportPath, `${JSON.stringify({ findings, errors }, null, 2)}\n`);

const count = (kind) => findings.filter((finding) => finding.kind === kind).length;
console.log(`\nTexto: ${count("text")} · desativado: ${count("text-disabled")} · bordas: ${count("line")} · cenas com erro: ${errors.length}`);
console.log(`Relatório em ${relative(PROJECT_ROOT, reportPath)}`);
if (findings.length > 0 || errors.length > 0) process.exitCode = 1;
