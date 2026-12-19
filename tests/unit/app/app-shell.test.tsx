/**
 * @module tests/unit/app/app-shell
 * @area ui
 * @summary App tests for the window frame, project sidebar, portability dialogs and getting started guide.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../../../src/app/App";
import {
  NOW,
  PROJECT_ID,
  TASK_ID,
  project,
  scheduledTask,
  MemoryWorkspaceRepository,
} from "./support/app-fixtures";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: shell, projetos, portabilidade e guia", () => {
  it("integra os controles da janela à moldura do aplicativo", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    const controls = screen.getByLabelText("Controles da janela");
    expect(within(controls).getByRole("button", { name: "Minimizar janela" })).toBeVisible();
    expect(within(controls).getByRole("button", { name: "Maximizar janela" })).toBeVisible();
    expect(within(controls).getByRole("button", { name: "Fechar janela" })).toBeVisible();
    expect(document.querySelector(".window-drag-region")).toHaveAttribute("data-tauri-drag-region");
  });

  it("permite ajustar e restaurar a largura da coluna Tarefa", async () => {
    window.localStorage.removeItem("chrono-project.task-table.task-column-width");
    window.localStorage.removeItem("chrono-project.task-table.predecessors-column-width");
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    const resizeHandle = screen.getByRole("separator", { name: "Ajustar largura da coluna Tarefa" });
    expect(resizeHandle).toHaveAttribute("aria-valuenow", "380");

    fireEvent.keyDown(resizeHandle, { key: "ArrowRight" });
    expect(resizeHandle).toHaveAttribute("aria-valuenow", "396");
    await waitFor(() => {
      expect(window.localStorage.getItem("chrono-project.task-table.task-column-width")).toBe("396");
    });

    fireEvent.doubleClick(resizeHandle);
    expect(resizeHandle).toHaveAttribute("aria-valuenow", "380");

    const predecessorsResizeHandle = screen.getByRole("separator", { name: "Ajustar largura da coluna Predecessoras" });
    expect(predecessorsResizeHandle).toHaveAttribute("aria-valuenow", "240");

    fireEvent.keyDown(predecessorsResizeHandle, { key: "ArrowRight" });
    expect(predecessorsResizeHandle).toHaveAttribute("aria-valuenow", "256");
    await waitFor(() => {
      expect(window.localStorage.getItem("chrono-project.task-table.predecessors-column-width")).toBe("256");
    });

    fireEvent.doubleClick(predecessorsResizeHandle);
    expect(predecessorsResizeHandle).toHaveAttribute("aria-valuenow", "240");
  });

  it("recolhe e restaura a lista de projetos", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    fireEvent.click(screen.getByRole("button", { name: "Recolher projetos" }));
    expect(screen.queryByRole("navigation", { name: "Lista de projetos" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar projetos" }));
    expect(screen.getByRole("navigation", { name: "Lista de projetos" })).toBeVisible();
  });

  it("arquiva e exclui projetos pelo menu de contexto da barra lateral", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()] });
    render(<App repository={repository} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    fireEvent.contextMenu(screen.getByRole("button", { name: /Projeto Alfa/ }));
    const menu = screen.getByRole("menu", { name: "Ações de Projeto Alfa" });
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Arquivar projeto" }));
    await waitFor(() => { expect(repository.projects[0]?.isArchived).toBe(true); });

    fireEvent.click(screen.getByLabelText("Mostrar arquivados"));
    fireEvent.contextMenu(screen.getByRole("button", { name: /Projeto Alfa/ }));
    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("menuitem", { name: "Excluir projeto…" }));
    await waitFor(() => { expect(repository.projects).toHaveLength(0); });
  });

  it("exporta um projeto pelo menu de contexto da barra lateral", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()] });
    const exportProject = vi.spyOn(repository, "exportProject");
    render(<App repository={repository} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    fireEvent.contextMenu(screen.getByRole("button", { name: /Projeto Alfa/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Exportar projeto…" }));

    await waitFor(() => {
      expect(exportProject).toHaveBeenCalledWith(PROJECT_ID, "Projeto-Alfa");
    });
    expect(await screen.findByText("Projeto exportado para C:\\exports\\projeto.chronoproject")).toBeVisible();
  });

  it("oferece relatório, atividades e Gantt no diálogo de PDF", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Planejar relatório", "2026-09-08")],
    });
    render(<App repository={repository} />);

    const pdfButton = await screen.findByRole("button", { name: "Gerar PDF" });
    expect(pdfButton.closest("header")).toHaveClass("project-header");
    fireEvent.click(pdfButton);
    const dialog = screen.getByRole("dialog", { name: "Gerar PDF do projeto" });

    expect(within(dialog).getByText("Relatório completo")).toBeVisible();
    expect(within(dialog).getByText("Lista de atividades")).toBeVisible();
    expect(within(dialog).getByText("Cronograma Gantt")).toBeVisible();
    expect(within(dialog).getByRole("option", { name: "Todas (1)" })).toBeVisible();
    expect(within(dialog).getByRole("option", { name: "Visíveis pelos filtros (1)" })).toBeDisabled();
    expect(within(dialog).getByLabelText("Cronograma de")).toHaveValue("2026-09-08");
    expect(within(dialog).getByLabelText("Cronograma até")).toHaveValue("2026-09-08");

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Gerar PDF do projeto" })).not.toBeInTheDocument();
  });

  it("permite escolher projetos e templates de um pacote antes de importar", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()] });
    repository.importPreview = {
      packagePath: "C:\\imports\\workspace.chronoproject",
      exportType: "workspace",
      exportedAt: NOW,
      schemaVersion: 4,
      projects: [
        { id: PROJECT_ID, name: "Projeto existente", updatedAt: NOW, taskCount: 3, existsLocally: true, localUpdatedAt: NOW },
        { id: "20000000-0000-4000-8000-000000000099", name: "Projeto novo", updatedAt: NOW, taskCount: 5, existsLocally: false, localUpdatedAt: null },
      ],
      templates: [
        { id: "50000000-0000-4000-8000-000000000099", name: "Template novo", updatedAt: NOW, itemCount: 4, existsLocally: false, localUpdatedAt: null },
      ],
    };
    render(<App repository={repository} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    fireEvent.click(screen.getByText("Arquivo"));
    fireEvent.click(screen.getByRole("button", { name: "Importar pacote" }));
    const dialog = await screen.findByRole("dialog", { name: "Escolher conteúdo para importar" });
    const existingProjectAction = within(dialog).getByLabelText("Ação para Projeto existente");
    const newProjectAction = within(dialog).getByLabelText("Ação para Projeto novo");
    fireEvent.change(existingProjectAction, { target: { value: "IGNORE" } });
    await waitFor(() => expect(existingProjectAction).toHaveValue("IGNORE"));
    fireEvent.change(newProjectAction, { target: { value: "COPY" } });
    await waitFor(() => expect(newProjectAction).toHaveValue("COPY"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Importar seleção" }));

    await waitFor(() => {
      expect(repository.lastImportSelection).toEqual({
        projects: [{ projectId: "20000000-0000-4000-8000-000000000099", mode: "COPY" }],
        templateIds: ["50000000-0000-4000-8000-000000000099"],
      });
    });
    expect(await screen.findByText(/Importação concluída:/)).toBeVisible();
  });

  it("cria backup manual e informa onde ele foi salvo", async () => {
    render(<App repository={new MemoryWorkspaceRepository()} />);
    await screen.findByRole("heading", { name: "Organize seu primeiro projeto" });
    fireEvent.click(screen.getByText("Arquivo"));
    fireEvent.click(screen.getByRole("button", { name: "Criar backup" }));
    expect(await screen.findByText(/Backup verificado criado em C:\\backups\\manual.sqlite/)).toBeVisible();
  });

  it("apresenta o estado vazio inteiramente em português", async () => {
    render(<App repository={new MemoryWorkspaceRepository()} />);

    expect(await screen.findByRole("heading", { name: "Organize seu primeiro projeto" })).toBeVisible();
    expect(screen.queryByText("Os dados permanecem neste computador.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar projeto" })).toBeVisible();
  });

  it("cria um projeto e abre sua tabela", async () => {
    const repository = new MemoryWorkspaceRepository();
    render(<App repository={repository} />);

    await screen.findByRole("heading", { name: "Organize seu primeiro projeto" });
    fireEvent.click(screen.getByRole("button", { name: "Criar projeto" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Implantação" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));

    expect(await screen.findByRole("heading", { name: "Tabela de tarefas" })).toBeVisible();
    expect(screen.getByLabelText("Nome do projeto")).toHaveValue("Implantação");
    expect(repository.projects).toHaveLength(1);
  });

  it("abre o guia de primeiros passos na primeira abertura e lembra quando é pulado", async () => {
    window.localStorage.removeItem("chrono-project.guide-seen");
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);

    const guide = await screen.findByRole("dialog", { name: "Bem-vindo ao Chrono Project" });
    expect(within(guide).getByText(/Passo 1 de 7/)).toBeVisible();
    fireEvent.click(within(guide).getByRole("button", { name: "Próximo" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Projetos" })).getByRole("button", { name: "Próximo" }));
    const newTaskStep = screen.getByRole("dialog", { name: "Nova tarefa" });
    expect(within(newTaskStep).getByText(/Passo 3 de 7/)).toBeVisible();
    fireEvent.click(within(newTaskStep).getByRole("button", { name: "Voltar" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Projetos" })).getByRole("button", { name: "Pular guia" }));

    expect(screen.queryByRole("dialog", { name: /Projetos|Bem-vindo/ })).not.toBeInTheDocument();
    expect(window.localStorage.getItem("chrono-project.guide-seen")).toBe("true");
  });

  it("reabre o guia pelo menu Ajuda e o conclui no último passo", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });
    expect(screen.queryByRole("dialog", { name: "Bem-vindo ao Chrono Project" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Ajuda"));
    fireEvent.click(screen.getByRole("button", { name: "Guia de primeiros passos" }));
    expect(await screen.findByRole("dialog", { name: "Bem-vindo ao Chrono Project" })).toBeVisible();
    for (let step = 0; step < 6; step += 1) {
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Próximo" }));
    }
    const lastStep = screen.getByRole("dialog", { name: "Menus" });
    expect(within(lastStep).queryByRole("button", { name: "Pular guia" })).not.toBeInTheDocument();
    fireEvent.click(within(lastStep).getByRole("button", { name: "Concluir" }));
    expect(screen.queryByRole("dialog", { name: "Menus" })).not.toBeInTheDocument();
  });

  it("leva da tela inicial ao formulário de novo projeto", async () => {
    render(<App repository={new MemoryWorkspaceRepository()} />);
    await screen.findByRole("heading", { name: "Organize seu primeiro projeto" });
    expect(screen.queryByLabelText("Nome")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Criar primeiro projeto" }));
    expect(screen.getByLabelText("Nome")).toBeVisible();
  });

  it("leva ao campo de nova tarefa a partir do projeto vazio, do Kanban e do Gantt", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    const quickTask = await screen.findByLabelText("Título da nova tarefa");
    expect(screen.getByText("Nenhuma tarefa ainda.")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Criar primeira tarefa" }));
    expect(quickTask).toHaveFocus();

    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));
    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    expect(await screen.findByLabelText("Título da nova tarefa")).toHaveFocus();

    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    fireEvent.click(await screen.findByRole("button", { name: "Nova tarefa" }));
    expect(await screen.findByLabelText("Título da nova tarefa")).toHaveFocus();
  });
});
