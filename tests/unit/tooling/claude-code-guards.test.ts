import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const hook = resolve(process.cwd(), ".claude/hooks/readonly-git.mjs");
const settings = JSON.parse(readFileSync(resolve(process.cwd(), ".claude/settings.json"), "utf8")) as {
  permissions: { deny: string[] };
};

function exitCode(input: string) {
  return spawnSync(process.execPath, [hook], { input, encoding: "utf8" }).status;
}

function runCommand(command: string) {
  return exitCode(JSON.stringify({ tool_input: { command } }));
}

function isDenied(tool: string, command: string) {
  return settings.permissions.deny.some((rule) => {
    const pattern = rule
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return new RegExp(`^${pattern}$`).test(`${tool}(${command})`);
  });
}

describe("travas do Claude Code", () => {
  it.each([
    "git status --short",
    "git diff --color-moved=zebra main...HEAD -- src/app/App.tsx",
    "git --no-pager show HEAD",
  ])("permite ao revisor: %s", (command) => {
    expect(runCommand(command)).toBe(0);
  });

  it.each([
    "git push",
    "git log; git push",
    "git log (Remove-Item x)",
    "git log $(rm x)",
    "git diff > x",
    "git diff --output=x",
    'git diff "--output=x"',
    "git -c core.pager=x log",
    "git diff --ext-diff",
  ])("bloqueia ao revisor: %s", (command) => {
    expect(runCommand(command)).toBe(2);
  });

  it("bloqueia entrada ilegível", () => {
    expect(exitCode("not json")).toBe(2);
  });

  it.each(["Bash", "PowerShell"])("nega force-push em qualquer posição no %s", (tool) => {
    for (const command of [
      "git push --force",
      "git push -f origin x",
      "git push origin x --force",
      "git push origin x --force-with-lease",
      "git push origin +x",
    ]) {
      expect(isDenied(tool, command), command).toBe(true);
    }
    expect(isDenied(tool, "git push -u origin feat/x")).toBe(false);
  });
});
