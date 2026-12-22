// PostToolUse hook for Edit and Write (.claude/settings.json).
//
// Poka-yoke step of the PDCA workflow: runs ESLint only on the TypeScript file
// that was just edited, so a lint error shows up right away instead of in the
// Check step. On failure it exits with code 2, which shows the ESLint output on
// stderr to Claude; the edit itself is kept. Files outside src/ and tests/,
// non-TypeScript files, missing files and a missing ESLint install are
// ignored (exit 0).
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const MAX_LINES = 40;

export function lintTarget(filePath, projectDir) {
  if (typeof filePath !== "string" || filePath === "") return null;
  const relative = path.relative(projectDir, path.resolve(projectDir, filePath));
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  const normalized = relative.split(path.sep).join("/");
  if (!/^(src|tests)\//.test(normalized)) return null;
  if (!/\.(ts|tsx)$/.test(normalized)) return null;
  return normalized;
}

function main() {
  let payload;
  try {
    payload = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    process.exit(0);
  }
  const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const target = lintTarget(payload?.tool_input?.file_path, projectDir);
  if (target === null || !existsSync(path.join(projectDir, target))) process.exit(0);

  const eslintBin = path.join(projectDir, "node_modules", "eslint", "bin", "eslint.js");
  if (!existsSync(eslintBin)) process.exit(0);

  const result = spawnSync(
    process.execPath,
    [eslintBin, "--no-warn-ignored", "--max-warnings=0", target],
    { cwd: projectDir, encoding: "utf8" },
  );
  if (result.status === 0) process.exit(0);

  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split(/\r?\n/);
  const shown = output.slice(0, MAX_LINES).join("\n");
  const more = output.length > MAX_LINES ? `\n(+${output.length - MAX_LINES} linhas)` : "";
  process.stderr.write(`ESLint encontrou problemas em ${target}; corrija antes de seguir:\n${shown}${more}\n`);
  process.exit(2);
}

if (process.argv[1]?.endsWith("lint-edited.mjs")) {
  main();
}
