// Captures deterministic screenshots of the real interface for visual review.
//
//   npm run visual:capture -- <label>
//   VISUAL_QUERY=theme=dark npm run visual:capture -- <label>   (tema escuro)
//   VISUAL_ONLY=02-table,17-table-selected npm run visual:capture -- <label>
//
// Writes PNG files to .local/visual/<label>/. See tests/visual/harness.mjs.
import { mkdir, rm } from "node:fs/promises";
import { relative, resolve } from "node:path";

import { assertLabel, firstLine, joinQuery, openHarnessPage, PROJECT_ROOT, startHarness, VISUAL_ROOT } from "./harness.mjs";
import { selectScenes } from "./scenes.mjs";

const label = assertLabel(process.argv[2] ?? "current");
const OUTPUT = resolve(VISUAL_ROOT, label);
const failures = [];

const harness = await startHarness();
try {
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(OUTPUT, { recursive: true });
  for (const scene of selectScenes()) {
    const { page, context } = await openHarnessPage(harness, { query: joinQuery(scene.query, process.env.VISUAL_QUERY) });
    try {
      await scene.steps(page);
      await page.waitForTimeout(400);
      await page.screenshot({ path: resolve(OUTPUT, `${scene.name}.png`) });
      console.log(`✓ ${scene.name}`);
    } catch (error) {
      failures.push(scene.name);
      console.error(`× ${scene.name}: ${firstLine(error)}`);
    } finally {
      await context.close();
    }
  }
} finally {
  await harness.close();
}

console.log(`Capturas em ${relative(PROJECT_ROOT, OUTPUT)}`);
if (failures.length > 0) process.exitCode = 1;
