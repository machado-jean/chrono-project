import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect, type PropsWithChildren } from "react";
import { describe, expect, it, vi } from "vitest";

import App from "../../src/app/App";
import { MemoryWorkspaceRepository } from "../fixtures/memory-workspace-repository";

const ganttHarness = vi.hoisted(() => ({
  api: {
    on: vi.fn(),
    intercept: vi.fn(),
    detach: vi.fn(),
  },
}));

vi.mock("@svar-ui/react-gantt", () => ({
  Gantt: ({
    init,
  }: {
    readonly init?: (api: typeof ganttHarness.api) => void;
  }) => {
    useEffect(() => { init?.(ganttHarness.api); }, [init]);
    return <div data-testid="chronoproject-gantt" />;
  },
  Willow: ({ children }: PropsWithChildren) => <>{children}</>,
}));


function taskRow(title: string): HTMLTableRowElement {
  const input = screen.getByDisplayValue(title);
  const row = input.closest("tr");
  if (!(row instanceof HTMLTableRowElement)) throw new Error(`Linha não encontrada para ${title}.`);
  return row;
}

async function createTask(title: string, parentLabel?: string): Promise<void> {
  if (parentLabel !== undefined) fireEvent.change(screen.getByLabelText("Tarefa-pai"), { target: { value: parentLabel } });
  fireEvent.change(screen.getByLabelText("Título da nova tarefa"), { target: { value: title } });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));
  await screen.findByDisplayValue(title);
}

async function scheduleTask(title: string, startDate: string, duration: string): Promise<void> {
  const row = taskRow(title);
  fireEvent.change(within(row).getByLabelText("Início da tarefa"), { target: { value: startDate } });
  fireEvent.change(within(row).getByLabelText("Duração da tarefa"), { target: { value: duration } });
  fireEvent.click(within(row).getByRole("button", { name: "Salvar" }));
  await waitFor(() => { expect(taskRow(title)).not.toHaveClass("dirty"); }, { timeout: 5_000 });
}

async function addPredecessor(
  successorTitle: string,
  predecessorOutlineLabel: string,
): Promise<void> {
  const row = taskRow(successorTitle);
  const openButtons = within(row).getAllByRole("button", {
    name: `Adicionar predecessoras a ${successorTitle}`,
  });
  const openButton = openButtons[0];
  if (openButton === undefined) throw new Error("Botão de predecessoras não encontrado.");
  fireEvent.click(openButton);
  const dialog = await screen.findByRole("dialog", { name: "Adicionar predecessoras" });
  fireEvent.click(within(dialog).getByRole("checkbox", { name: predecessorOutlineLabel }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Adicionar 1 predecessora" }));
  await waitFor(() => { expect(dialog).not.toBeInTheDocument(); });
}

describe("jornada E2E mínima da aplicação", () => {
  it("planeja, propaga, alterna views, duplica, exporta e importa semanticamente", async () => {
    const repository = new MemoryWorkspaceRepository();
    const firstRender = render(<App repository={repository} />);
    await screen.findByRole("heading", { name: "Organize seu primeiro projeto" });
    fireEvent.click(screen.getByRole("button", { name: "Criar projeto" }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "E2E — Fluxo mínimo" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar" }));
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    await createTask("Tarefa A"); await createTask("Tarefa B"); await createTask("Tarefa C");
    await createTask("Entrega com subtarefa");
    const summary = repository.tasks.find(({ title }) => title === "Entrega com subtarefa");
    if (summary === undefined) throw new Error("Tarefa-resumo não criada.");
    await createTask("Subtarefa de validação", summary.id);

    await scheduleTask("Tarefa A", "2026-09-01", "2");
    await scheduleTask("Tarefa B", "2026-09-03", "2");
    await scheduleTask("Tarefa C", "2026-09-07", "1");
    await scheduleTask("Subtarefa de validação", "2026-09-01", "3");

    const taskA = repository.tasks.find(({ title }) => title === "Tarefa A");
    const taskB = repository.tasks.find(({ title }) => title === "Tarefa B");
    if (taskA === undefined || taskB === undefined) throw new Error("Cadeia de tarefas incompleta.");
    await addPredecessor("Tarefa B", "1. Tarefa A");
    await waitFor(() => { expect(repository.dependencies).toHaveLength(1); });
    await addPredecessor("Tarefa C", "2. Tarefa B");
    await waitFor(() => { expect(repository.dependencies).toHaveLength(2); });

    const rowA = taskRow("Tarefa A");
    fireEvent.change(within(rowA).getByLabelText("Início da tarefa"), { target: { value: "2026-09-03" } });
    fireEvent.click(within(rowA).getByRole("button", { name: "Salvar" }));
    await waitFor(() => {
      expect(repository.tasks.find(({ title }) => title === "Tarefa B")?.startDate).toBe("2026-09-04");
      expect(repository.tasks.find(({ title }) => title === "Tarefa C")?.startDate).toBe("2026-09-07");
    });

    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));
    expect(await screen.findByRole("heading", { name: "Quadro Kanban" })).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(await screen.findByRole("heading", { name: "Gráfico de Gantt" })).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Tabela" }));

    fireEvent.click(within(taskRow("Entrega com subtarefa")).getByRole("button", { name: "Detalhes" }));
    fireEvent.click(screen.getByRole("button", { name: "Duplicar árvore" }));
    await waitFor(() => { expect(repository.tasks).toHaveLength(7); });

    fireEvent.click(screen.getByText("Arquivo"));
    fireEvent.click(screen.getByRole("button", { name: "Exportar workspace" }));
    expect(await screen.findByText(/Workspace exportado para C:\\e2e\\workspace.chronoproject/)).toBeVisible();
    const expectedSnapshot = await repository.load();

    repository.clearWorkspace(); firstRender.unmount();
    render(<App repository={repository} />);
    await screen.findByRole("heading", { name: "Organize seu primeiro projeto" });
    fireEvent.click(screen.getByText("Arquivo"));
    fireEvent.click(screen.getByRole("button", { name: "Importar pacote" }));
    const dialog = await screen.findByRole("dialog", { name: "Escolher conteúdo para importar" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Importar seleção" }));

    await screen.findByDisplayValue("E2E — Fluxo mínimo");
    await waitFor(async () => {
      expect(repository.tasks).toHaveLength(7);
      expect(repository.dependencies).toHaveLength(2);
      expect(repository.tasks.find(({ title }) => title === "Tarefa C")?.startDate).toBe("2026-09-07");
      expect(await repository.load()).toEqual(expectedSnapshot);
    });
    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));
    expect(await screen.findByRole("heading", { name: "Quadro Kanban" })).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(await screen.findByRole("heading", { name: "Gráfico de Gantt" })).toBeVisible();
  });
});
