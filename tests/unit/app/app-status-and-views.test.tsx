/**
 * @module tests/unit/app/app-status-and-views
 * @area kanban
 * @summary App tests for status changes, the Kanban board and switching between views.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../../../src/app/App";
import {
  TASK_ID,
  SECOND_TASK_ID,
  defaultCalendar,
  continuousCalendar,
  project,
  task,
  scheduledTask,
  MemoryWorkspaceRepository,
} from "./support/app-fixtures";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: status, Kanban e alternância de visualizações", () => {
  it("altera status no Kanban e reflete a mesma tarefa na Tabela", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28")],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Kanban" }));
    expect(screen.getByRole("heading", { name: "Quadro Kanban" })).toBeVisible();
    expect(screen.getByText("28/08/2026")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Status de Preparar operação"), {
      target: { value: "IN_PROGRESS" },
    });

    await waitFor(() => {
      expect(repository.tasks[0]?.status).toBe("IN_PROGRESS");
    });
    fireEvent.click(screen.getByRole("tab", { name: "Tabela" }));
    expect(await screen.findByLabelText("Status da tarefa")).toHaveValue("IN_PROGRESS");
  });

  it("revisa os dados preenchidos antes de concluir pela Tabela", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28", {
        priority: "HIGH",
        progress: 40,
        deadlineDate: "2026-09-04",
        assignee: "Ana",
      })],
    });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Status da tarefa"), {
      target: { value: "COMPLETED" },
    });
    const dialog = await screen.findByRole("alertdialog", { name: "Confirmar conclusão" });
    expect(within(dialog).getByText("Preparar operação")).toBeVisible();
    expect(within(dialog).getByText("Alta")).toBeVisible();
    expect(within(dialog).getAllByText("28/08/2026")).toHaveLength(2);
    expect(within(dialog).getByText("04/09/2026")).toBeVisible();
    expect(within(dialog).getByText("40%")).toBeVisible();
    expect(within(dialog).getByText("Ana")).toBeVisible();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => { expect(screen.getByLabelText("Status da tarefa")).toHaveValue("NOT_STARTED"); });
    expect(repository.tasks[0]?.status).toBe("NOT_STARTED");

    fireEvent.change(screen.getByLabelText("Status da tarefa"), {
      target: { value: "COMPLETED" },
    });
    fireEvent.click(within(await screen.findByRole("alertdialog", { name: "Confirmar conclusão" }))
      .getByRole("button", { name: "Confirmar conclusão" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.status).toBe("COMPLETED");
      expect(repository.tasks[0]?.progress).toBe(100);
      expect(repository.tasks[0]?.completedDate).not.toBeNull();
    });
  });

  it("confirma a reabertura, remove a data de conclusão e ajusta o progresso", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28", {
        status: "COMPLETED",
        progress: 100,
        completedDate: "2026-09-01",
      })],
    });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Status da tarefa"), {
      target: { value: "IN_PROGRESS" },
    });
    const dialog = await screen.findByRole("alertdialog", { name: "Reabrir atividade" });
    expect(within(dialog).getByText(/data de conclusão será removida/)).toBeVisible();
    fireEvent.change(within(dialog).getByLabelText("Progresso ao reabrir"), {
      target: { value: "65" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar reabertura" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.status).toBe("IN_PROGRESS");
      expect(repository.tasks[0]?.progress).toBe(65);
      expect(repository.tasks[0]?.completedDate).toBeNull();
    });
  });

  it("impede concluir uma tarefa-resumo enquanto houver subtarefa aberta", async () => {
    const summary = scheduledTask(TASK_ID, "Entrega", "2026-08-28");
    const child = scheduledTask(SECOND_TASK_ID, "Validação pendente", "2026-08-28", {
      parentId: summary.id,
      position: 0,
    });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [summary, child] });
    render(<App repository={repository} />);

    const summaryRow = (await screen.findByDisplayValue("Entrega")).closest("tr");
    expect(summaryRow).not.toBeNull();
    fireEvent.change(within(summaryRow as HTMLElement).getByLabelText("Status da tarefa"), {
      target: { value: "COMPLETED" },
    });
    const dialog = await screen.findByRole("alertdialog", { name: "Confirmar conclusão" });
    expect(within(dialog).getByText("Conclua primeiro as subtarefas abertas.")).toBeVisible();
    expect(within(dialog).getByText("Validação pendente")).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Confirmar conclusão" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    expect(repository.tasks.find(({ id }) => id === summary.id)?.status).toBe("NOT_STARTED");
  });

  it("confirma a conclusão iniciada pelo Kanban", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28")],
    });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Kanban" }));

    fireEvent.change(screen.getByLabelText("Status de Preparar operação"), {
      target: { value: "COMPLETED" },
    });
    const dialog = await screen.findByRole("alertdialog", { name: "Confirmar conclusão" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar conclusão" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.status).toBe("COMPLETED");
      expect(repository.tasks[0]?.progress).toBe(100);
      expect(repository.tasks[0]?.completedDate).not.toBeNull();
    });
  });

  it("move uma tarefa entre colunas do Kanban por arrastar e soltar", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28")],
    });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Kanban" }));

    const handle = screen.getByRole("button", { name: "Arrastar Preparar operação" });
    const target = screen.getByRole("heading", { name: "Em andamento" }).closest("section");
    expect(target).not.toBeNull();
    Object.defineProperties(handle, {
      setPointerCapture: { configurable: true, value: vi.fn() },
      hasPointerCapture: { configurable: true, value: vi.fn(() => false) },
    });
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: vi.fn(() => target),
    });

    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 100, clientY: 100 });
    expect(target).toHaveClass("drop-target");
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 100, clientY: 100 });

    await waitFor(() => { expect(repository.tasks[0]?.status).toBe("IN_PROGRESS"); });
    expect(target).not.toHaveClass("drop-target");
    expect(await screen.findByRole("status")).toHaveTextContent("movida para Em andamento");
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("permite alternar as visualizações pelo teclado", async () => {
    const repository = new MemoryWorkspaceRepository({
      calendars: [defaultCalendar, continuousCalendar],
      projects: [project()],
      tasks: [task()],
      dependencies: [],
      templates: [],
      templateItems: [],
      templateDependencies: [],
    });
    render(<App repository={repository} />);

    const tableTab = await screen.findByRole("tab", { name: "Tabela" });
    tableTab.focus();
    fireEvent.keyDown(tableTab, { key: "ArrowRight" });

    const kanbanTab = screen.getByRole("tab", { name: "Kanban" });
    expect(kanbanTab).toHaveFocus();
    expect(kanbanTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "Quadro Kanban" })).toBeVisible();

    fireEvent.keyDown(kanbanTab, { key: "End" });
    expect(screen.getByRole("tab", { name: "Gantt" })).toHaveFocus();
    expect(await screen.findByRole("heading", { name: "Gráfico de Gantt" })).toBeVisible();
  });

  it("mantém filtros ao alternar entre Tabela, Kanban e Gantt", async () => {
    const first = scheduledTask(TASK_ID, "Desenvolver interface", "2026-08-28", {
      tags: ["frontend"],
    });
    const second = scheduledTask(SECOND_TASK_ID, "Escrever manual", "2026-08-31", {
      position: 1,
      tags: ["documentação"],
    });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [first, second] });
    render(<App repository={repository} />);

    expect(await screen.findByDisplayValue("Desenvolver interface")).toBeVisible();
    const filtersToggle = screen.getByRole("button", { name: /^Filtros/ });
    expect(filtersToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Tag")).not.toBeInTheDocument();
    fireEvent.click(filtersToggle);
    expect(filtersToggle).toHaveAttribute("aria-expanded", "true");
    expect(window.localStorage.getItem("chrono-project.filters-expanded")).toBe("true");
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "frontend" } });
    expect(screen.getByText("1 de 2 tarefas")).toBeVisible();
    expect(screen.getByLabelText("1 filtros ativos")).toBeVisible();
    const assigneeSummary = screen.getByText("Todos", { selector: ".filter-multi summary" });
    const assigneeList = assigneeSummary.closest("details") as HTMLDetailsElement;
    fireEvent.click(assigneeSummary);
    assigneeList.open = true;
    fireEvent(assigneeList, new Event("toggle"));
    fireEvent.pointerDown(document.body);
    expect(assigneeList.open).toBe(false);
    fireEvent.click(filtersToggle);
    expect(screen.queryByLabelText("Tag")).not.toBeInTheDocument();
    expect(screen.getByText("1 de 2 tarefas")).toBeVisible();
    expect(screen.queryByDisplayValue("Escrever manual")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));
    expect(screen.getByText("Desenvolver interface")).toBeVisible();
    expect(screen.queryByText("Escrever manual")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(await screen.findByTestId("svar-gantt")).toHaveTextContent("Desenvolver interface");
    expect(screen.getByTestId("svar-gantt")).not.toHaveTextContent("Escrever manual");

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByText("2 de 2 tarefas")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
  });
});
