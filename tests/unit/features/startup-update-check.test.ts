import { describe, expect, it } from "vitest";

import {
  readStartupUpdateCheck,
  STARTUP_UPDATE_CHECK_STORAGE_KEY,
  writeStartupUpdateCheck,
} from "../../../src/features/updates/startup-update-check";

function memoryStorage(initial: Record<string, string> = {}): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

const unavailableStorage: Pick<Storage, "getItem" | "setItem"> = {
  getItem: () => { throw new Error("storage disabled"); },
  setItem: () => { throw new Error("storage disabled"); },
};

describe("preferência de verificação de atualizações ao abrir", () => {
  it("fica ligada por padrão e só desliga com a escolha explícita", () => {
    expect(readStartupUpdateCheck(memoryStorage())).toBe(true);
    expect(readStartupUpdateCheck(memoryStorage({ [STARTUP_UPDATE_CHECK_STORAGE_KEY]: "on" }))).toBe(true);
    expect(readStartupUpdateCheck(memoryStorage({ [STARTUP_UPDATE_CHECK_STORAGE_KEY]: "off" }))).toBe(false);
    expect(readStartupUpdateCheck(memoryStorage({ [STARTUP_UPDATE_CHECK_STORAGE_KEY]: "valor-desconhecido" }))).toBe(true);
  });

  it("grava e relê a escolha", () => {
    const storage = memoryStorage();
    expect(writeStartupUpdateCheck(false, storage)).toBe(true);
    expect(readStartupUpdateCheck(storage)).toBe(false);
    expect(writeStartupUpdateCheck(true, storage)).toBe(true);
    expect(readStartupUpdateCheck(storage)).toBe(true);
  });

  it("mantém o padrão e informa falha quando o armazenamento está indisponível", () => {
    expect(readStartupUpdateCheck(unavailableStorage)).toBe(true);
    expect(writeStartupUpdateCheck(false, unavailableStorage)).toBe(false);
  });
});
