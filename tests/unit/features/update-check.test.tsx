import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { relaunch } from "@tauri-apps/plugin-process";
import { check } from "@tauri-apps/plugin-updater";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WorkspaceHelpMenu } from "../../../src/components/WorkspaceHelpMenu";
import { STARTUP_UPDATE_CHECK_STORAGE_KEY } from "../../../src/features/updates/startup-update-check";
vi.mock("@tauri-apps/api/app", () => ({ getVersion: vi.fn(() => Promise.resolve("0.2.3-alpha.2")) }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn() }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn() }));

afterEach(() => {
  window.localStorage.removeItem(STARTUP_UPDATE_CHECK_STORAGE_KEY);
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("verificação de atualização no menu Ajuda", () => {
  it("mostra a versão fornecida pelo executável instalado", async () => {
    render(<WorkspaceHelpMenu automatic={false} />);
    fireEvent.click(screen.getByText("Ajuda"));

    expect(await screen.findByText("Versão instalada: 0.2.3-alpha.2")).toBeVisible();
    expect(getVersion).toHaveBeenCalledOnce();
  });

  it("verifica ao abrir e sinaliza Ajuda sem abrir o menu", async () => {
    vi.mocked(check).mockResolvedValue({ version: "0.2.0" } as never);
    const { container } = render(<WorkspaceHelpMenu />);

    const summary = await screen.findByRole("group");
    await waitFor(() => { expect(container.querySelector(".help-update-badge")).not.toBeNull(); });
    expect(container.querySelector("summary")).toHaveAttribute("aria-label", "Ajuda — atualização disponível");
    expect(summary).not.toHaveAttribute("open");
    expect(check).toHaveBeenCalledOnce();
    expect(relaunch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Ajuda"));
    expect(await screen.findByText("Versão 0.2.0 disponível.")).toBeVisible();
  });

  it("não consulta ao abrir quando a pessoa desligou a verificação automática", async () => {
    window.localStorage.setItem(STARTUP_UPDATE_CHECK_STORAGE_KEY, "off");
    render(<WorkspaceHelpMenu />);
    fireEvent.click(screen.getByText("Ajuda"));

    const option = screen.getByRole("checkbox", { name: "Verificar atualizações ao abrir o Chrono Project" });
    expect(option).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Verificar atualizações" })).toBeEnabled();
    await waitFor(() => { expect(getVersion).toHaveBeenCalled(); });
    expect(check).not.toHaveBeenCalled();
  });

  it("salva a escolha da verificação ao abrir sem consultar a rede", () => {
    render(<WorkspaceHelpMenu automatic={false} />);
    fireEvent.click(screen.getByText("Ajuda"));
    const option = screen.getByRole("checkbox", { name: "Verificar atualizações ao abrir o Chrono Project" });
    expect(option).toBeChecked();

    fireEvent.click(option);
    expect(option).not.toBeChecked();
    expect(window.localStorage.getItem(STARTUP_UPDATE_CHECK_STORAGE_KEY)).toBe("off");

    fireEvent.click(option);
    expect(window.localStorage.getItem(STARTUP_UPDATE_CHECK_STORAGE_KEY)).toBe("on");
    expect(check).not.toHaveBeenCalled();
  });

  it.each(["download interrompido", "assinatura inválida"])("informa %s e permite tentar novamente sem reiniciar", async (message) => {
    const downloadAndInstall = vi.fn().mockRejectedValue(new Error(message));
    vi.mocked(check).mockResolvedValue({ version: "0.2.0", downloadAndInstall } as never);
    render(<WorkspaceHelpMenu automatic={false} />);
    fireEvent.click(screen.getByText("Ajuda"));
    fireEvent.click(screen.getByRole("button", { name: "Verificar atualizações" }));
    fireEvent.click(await screen.findByRole("button", { name: "Baixar e instalar atualização" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(relaunch).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Baixar e instalar atualização" })).toBeEnabled();
  });

  it("baixa, instala passivamente e reinicia quando há nova versão", async () => {
    const downloadAndInstall = vi.fn().mockImplementation((onEvent: (event: unknown) => void) => {
      onEvent({ event: "Started", data: { contentLength: 100 } });
      onEvent({ event: "Progress", data: { chunkLength: 100 } });
      onEvent({ event: "Finished" });
      return Promise.resolve();
    });
    vi.mocked(check).mockResolvedValue({ version: "0.2.0", downloadAndInstall } as never);
    vi.mocked(relaunch).mockResolvedValue(undefined);
    render(<WorkspaceHelpMenu automatic={false} />);

    fireEvent.click(screen.getByText("Ajuda"));
    fireEvent.click(screen.getByRole("button", { name: "Verificar atualizações" }));

    expect(await screen.findByText("Versão 0.2.0 disponível.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Baixar e instalar atualização" }));
    await waitFor(() => {
      expect(downloadAndInstall).toHaveBeenCalledOnce();
      expect(relaunch).toHaveBeenCalledOnce();
    });
  });

  it("confirma quando a versão instalada já é a mais recente", async () => {
    vi.mocked(check).mockResolvedValue(null);
    render(<WorkspaceHelpMenu automatic={false} />);

    fireEvent.click(screen.getByText("Ajuda"));
    fireEvent.click(screen.getByRole("button", { name: "Verificar atualizações" }));

    expect(await screen.findByText("Você já está na versão mais recente (0.2.3-alpha.2)."))
      .toBeVisible();
  });

  it("informa falha de consulta sem iniciar instalação", async () => {
    vi.mocked(check).mockRejectedValue(new Error("latest.json indisponível"));
    render(<WorkspaceHelpMenu automatic={false} />);

    fireEvent.click(screen.getByText("Ajuda"));
    fireEvent.click(screen.getByRole("button", { name: "Verificar atualizações" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("latest.json indisponível");
    expect(openUrl).not.toHaveBeenCalled();
  });
});
