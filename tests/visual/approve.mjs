// Approves screenshots as the visual reference used by `npm run qa:full`.
//
//   npm run visual:approve                  (captures of the latest qa:full run)
//   npm run visual:approve -- <label> <theme>
//
// The reference lives in .local/visual/approved-light/ and approved-dark/ and
// is local to this computer: fonts and Windows scaling change pixels between
// machines, so it is never versioned. Approve only after reviewing the changes.
import { cp, readFile, rm, stat } from "node:fs/promises";
import { relative, resolve } from "node:path";

import { assertLabel, PROJECT_ROOT, THEMES, VISUAL_ROOT } from "./harness.mjs";

const [labelArgument, themeArgument] = process.argv.slice(2);
let pairs;

if (labelArgument === undefined) {
  const latestPath = resolve(PROJECT_ROOT, ".local", "qa", "latest.json");
  const latest = JSON.parse(await readFile(latestPath, "utf8").catch(() => {
    throw new Error("Nenhuma execução do qa:full encontrada. Use: npm run visual:approve -- <rótulo> <light|dark>");
  }));
  pairs = THEMES.map((theme) => ({ label: assertLabel(latest.captures[theme]), theme }));
} else {
  if (!THEMES.includes(themeArgument)) throw new Error(`Tema inválido: ${themeArgument ?? "(ausente)"}; use light ou dark.`);
  pairs = [{ label: assertLabel(labelArgument), theme: themeArgument }];
}

for (const { label, theme } of pairs) {
  const source = resolve(VISUAL_ROOT, label);
  if (!(await stat(source).catch(() => null))?.isDirectory()) throw new Error(`Capturas não encontradas: ${relative(PROJECT_ROOT, source)}`);
  const target = resolve(VISUAL_ROOT, `approved-${theme}`);
  await rm(target, { recursive: true, force: true });
  await cp(source, target, { recursive: true });
  console.log(`✓ ${theme}: ${relative(PROJECT_ROOT, source)} → ${relative(PROJECT_ROOT, target)}`);
}
