/* global Image, OffscreenCanvas, ImageData -- used inside page.evaluate, which runs in the browser */
// Compares two capture sets produced by tests/visual/capture.mjs.
//
//   npm run visual:compare -- <baseline-label> <candidate-label>
//
// A pixel counts as different when any channel differs by more than TOLERANCE.
// A scene with at most NOISE_PIXELS different pixels is reported as "noise"
// and does not fail: anti-aliasing of rounded corners and sub-pixel text varies
// between captures (for example, the SVAR Gantt bar corners). Any real UI
// change, such as an icon, a border or a text, exceeds that floor.
// Diff images (changed pixels in red over a faded candidate) and summary.json
// are written to .local/visual/diff-<baseline>-vs-<candidate>/. The exit code
// is 1 when any scene differs, is missing or has a different size.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

import { chromium } from "playwright-core";

const PROJECT_ROOT = resolve(import.meta.dirname, "..", "..");
const [baseLabel, candidateLabel] = process.argv.slice(2);
if (baseLabel === undefined || candidateLabel === undefined) {
  throw new Error("Uso: npm run visual:compare -- <base> <candidato>");
}
for (const label of [baseLabel, candidateLabel]) {
  if (!/^[\w.-]+$/.test(label)) throw new Error(`Rótulo inválido: ${label}`);
}
const TOLERANCE = Number(process.env.VISUAL_TOLERANCE ?? 6);
const NOISE_PIXELS = Number(process.env.VISUAL_NOISE_PIXELS ?? 64);
const root = resolve(PROJECT_ROOT, ".local", "visual");
const baseDir = resolve(root, baseLabel);
const candidateDir = resolve(root, candidateLabel);
const diffDir = resolve(root, `diff-${baseLabel}-vs-${candidateLabel}`);
await rm(diffDir, { recursive: true, force: true });
await mkdir(diffDir, { recursive: true });

const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
let changedScenes = 0;
const scenes = [];

try {
  const files = (await readdir(baseDir)).filter((name) => name.endsWith(".png")).sort();
  for (const file of files) {
    const [a, b] = await Promise.all([readFile(resolve(baseDir, file)), readFile(resolve(candidateDir, file)).catch(() => null)]);
    if (b === null) { console.log(`? ${file}: ausente no candidato`); changedScenes += 1; scenes.push({ file, status: "missing" }); continue; }
    const result = await page.evaluate(async ({ a, b, tolerance }) => {
      const load = async (base64) => {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        return image;
      };
      const [imageA, imageB] = await Promise.all([load(a), load(b)]);
      if (imageA.width !== imageB.width || imageA.height !== imageB.height) return { sizeMismatch: true };
      const { width, height } = imageA;
      const read = (image) => {
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, width, height);
      };
      const dataA = read(imageA).data;
      const dataB = read(imageB);
      const out = new ImageData(width, height);
      let changed = 0;
      let maxDelta = 0;
      for (let index = 0; index < dataA.length; index += 4) {
        const delta = Math.max(
          Math.abs(dataA[index] - dataB.data[index]),
          Math.abs(dataA[index + 1] - dataB.data[index + 1]),
          Math.abs(dataA[index + 2] - dataB.data[index + 2]),
        );
        if (delta > maxDelta) maxDelta = delta;
        if (delta > tolerance) {
          changed += 1;
          out.data.set([230, 0, 0, 255], index);
        } else {
          const gray = (dataB.data[index] + dataB.data[index + 1] + dataB.data[index + 2]) / 3;
          const faded = 255 - (255 - gray) * 0.25;
          out.data.set([faded, faded, faded, 255], index);
        }
      }
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext("2d").putImageData(out, 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/png" });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return { changed, maxDelta, total: width * height, diff: btoa(binary) };
    }, { a: a.toString("base64"), b: b.toString("base64"), tolerance: TOLERANCE });

    if (result.sizeMismatch) { console.log(`≠ ${file}: dimensões diferentes`); changedScenes += 1; scenes.push({ file, status: "size" }); continue; }
    const percent = ((result.changed / result.total) * 100).toFixed(3);
    const status = result.changed === 0 ? "same" : result.changed <= NOISE_PIXELS ? "noise" : "changed";
    if (result.changed > 0) await writeFile(resolve(diffDir, file), Buffer.from(result.diff, "base64"));
    if (status === "changed") changedScenes += 1;
    scenes.push({ file, status, changedPixels: result.changed, percent: Number(percent), maxDelta: result.maxDelta });
    const mark = { same: "=", noise: "~", changed: "≠" }[status];
    console.log(`${mark} ${file}: ${result.changed} px (${percent}%), máx. Δ canal ${result.maxDelta}${status === "noise" ? " — ruído de suavização, abaixo do piso" : ""}`);
  }
  const baseFiles = new Set(files);
  for (const file of (await readdir(candidateDir)).filter((name) => name.endsWith(".png") && !baseFiles.has(name)).sort()) {
    console.log(`+ ${file}: nova cena, sem referência`);
    changedScenes += 1;
    scenes.push({ file, status: "new" });
  }
} finally {
  await browser.close();
}

await writeFile(resolve(diffDir, "summary.json"), `${JSON.stringify({ base: baseLabel, candidate: candidateLabel, tolerance: TOLERANCE, noisePixels: NOISE_PIXELS, scenes }, null, 2)}\n`);

console.log(changedScenes === 0 ? "Nenhuma diferença acima da tolerância." : `${changedScenes} cena(s) com diferença; ver ${diffDir}`);
if (changedScenes > 0) process.exitCode = 1;
