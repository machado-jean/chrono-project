/**
 * @module tests/unit/app/app-reuse-and-planning
 * @area reuse
 * @summary App tests for duplication, templates, critical path and baselines.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../../../src/app/App";
import {
  TASK_ID,
  SECOND_TASK_ID,
  THIRD_TASK_ID,
  project,
  scheduledTask,
  dependency,
  MemoryWorkspaceRepository,
} from "./support/app-fixtures";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: duplicação, templates, caminho crítico e plano de referência", () => {
  it("duplica uma árvore e preserva somente sua dependência interna", async () => {
    const root = scheduledTask(TASK_ID, "Entrega", "2026-08-28", {
      endDate: "2026-08-31",
      durationDays: 2,
    });
    const first = scheduledTask(SECOND_TASK_ID, "Preparar", "2026-08-28", {
      parentId: root.id,
      position: 0,
    });
    const second = scheduledTask(THIRD_TASK_ID, "Executar", "2026-08-31", {
      parentId: root.id,
      position: 1,
    });
    const relation = dependency(first.id, second.id);
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [root, first, second],
      dependencies: [relation],
    });
    render(<App repository={repository} />);

    fireEvent.click((await screen.findAllByRole("button", { name: "Detalhes" }))[0] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Duplicar árvore" }));

    await waitFor(() => {
      expect(repository.tasks).toHaveLength(6);
      expect(repository.dependencies).toHaveLength(2);
    });
    const copiedIds = new Set(repository.tasks.slice(3).map(({ id }) => id));
    expect([...copiedIds].some((id) => [root.id, first.id, second.id].includes(id))).toBe(false);
    expect(copiedIds.has(repository.dependencies[1]?.predecessorId ?? "")).toBe(true);
    expect(copiedIds.has(repository.dependencies[1]?.successorId ?? "")).toBe(true);
  });

  it("duplica um projeto completo e seleciona a cópia independente", async () => {
    const first = scheduledTask(TASK_ID, "Preparar", "2026-08-28");
    const second = scheduledTask(SECOND_TASK_ID, "Executar", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [first, second],
      dependencies: [dependency(first.id, second.id)],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByText("Editar"));
    fireEvent.click(screen.getByRole("button", { name: "Duplicar projeto" }));

    await waitFor(() => {
      expect(repository.projects).toHaveLength(2);
      expect(screen.getByLabelText("Nome do projeto")).toHaveValue("Projeto Alfa — cópia");
    });
    expect(repository.tasks).toHaveLength(4);
    expect(repository.dependencies).toHaveLength(2);
    expect(repository.tasks.slice(2).every((candidate) => candidate.projectId === repository.projects[1]?.id)).toBe(true);
  });

  it("salva, aplica e exclui um template global sem alterar tarefas aplicadas", async () => {
    const root = scheduledTask(TASK_ID, "Entrega", "2026-08-28", {
      endDate: "2026-08-31",
      durationDays: 2,
    });
    const first = scheduledTask(SECOND_TASK_ID, "Preparar", "2026-08-28", {
      parentId: root.id,
      position: 0,
      priority: "HIGH",
      tags: ["modelo"],
      assignee: "Jean",
      progress: 40,
    });
    const second = scheduledTask(THIRD_TASK_ID, "Executar", "2026-08-31", {
      parentId: root.id,
      position: 1,
      tags: ["modelo"],
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [root, first, second],
      dependencies: [dependency(first.id, second.id)],
    });
    render(<App repository={repository} />);

    fireEvent.click((await screen.findAllByRole("button", { name: "Detalhes" }))[0] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Salvar árvore como template" }));
    const templateDialog = screen.getByRole("dialog", { name: "Salvar árvore como template" });
    fireEvent.change(within(templateDialog).getByLabelText("Nome"), { target: { value: "Entrega padrão" } });
    fireEvent.change(within(templateDialog).getByLabelText("Descrição"), {
      target: { value: "Fluxo reutilizável" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar template" }));

    await waitFor(() => { expect(repository.templates).toHaveLength(1); });
    fireEvent.click(screen.getByText("Templates"));
    fireEvent.change(screen.getByLabelText("Data inicial"), {
      target: { value: "2026-09-04" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));

    await waitFor(() => {
      expect(repository.tasks).toHaveLength(6);
      expect(repository.dependencies).toHaveLength(2);
    });
    const applied = repository.tasks.slice(3);
    expect(applied.every((candidate) => candidate.progress === 0)).toBe(true);
    expect(applied.every((candidate) => candidate.assignee === null)).toBe(true);
    expect(applied.find((candidate) => candidate.title === "Executar")?.startDate).toBe("2026-09-04");

    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    const templateCard = screen.getByText("Entrega padrão").closest("li");
    expect(templateCard).not.toBeNull();
    fireEvent.click(within(templateCard as HTMLElement).getByRole("button", { name: "Excluir" }));
    await waitFor(() => { expect(repository.templates).toHaveLength(0); });
    expect(repository.tasks).toHaveLength(6);
  });

  it("transfere dependências ao transformar uma tarefa em resumo", async () => {
    const predecessor = scheduledTask(TASK_ID, "Planejamento", "2026-09-10");
    const successor = scheduledTask(SECOND_TASK_ID, "Execução", "2026-09-11", { position: 1 });
    const relation = dependency(predecessor.id, successor.id);
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [relation],
    });
    render(<App repository={repository} />);

    await screen.findByRole("heading", { name: "Tabela de tarefas" });
    const predecessorRow = screen.getByDisplayValue("Planejamento").closest("tr");
    expect(predecessorRow).not.toBeNull();
    fireEvent.click(within(predecessorRow as HTMLElement).getByRole("button", { name: "+ Subtarefa" }));
    fireEvent.change(screen.getByPlaceholderText("Nova subtarefa"), { target: { value: "Detalhar plano" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));
    const dialog = screen.getByRole("dialog", { name: "Transformar em tarefa-resumo?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Transferir para a nova subtarefa" }));

    await waitFor(() => { expect(repository.tasks).toHaveLength(3); });
    const child = repository.tasks.find((task) => task.parentId === predecessor.id);
    expect(child).toBeDefined();
    expect(repository.dependencies[0]?.predecessorId).toBe(child?.id);
    expect(repository.dependencies[0]?.successorId).toBe(successor.id);
  });

  it("esquece a tarefa-pai escolhida na criação rápida quando ela é excluída", async () => {
    const first = scheduledTask(TASK_ID, "Planejamento", "2026-09-10");
    const second = scheduledTask(SECOND_TASK_ID, "Execução", "2026-09-11", { position: 1 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [first, second] });
    render(<App repository={repository} />);

    const secondRow = (await screen.findByDisplayValue("Execução")).closest("tr");
    expect(secondRow).not.toBeNull();
    fireEvent.click(within(secondRow as HTMLElement).getByRole("button", { name: "+ Subtarefa" }));
    expect(screen.getByPlaceholderText("Nova subtarefa")).toBeVisible();

    vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    fireEvent.contextMenu(secondRow as HTMLElement, { clientX: 320, clientY: 240 });
    fireEvent.click(within(screen.getByRole("menu", { name: "Ações de Execução" })).getByRole("menuitem", { name: "Excluir tarefa…" }));
    await waitFor(() => { expect(repository.tasks).toHaveLength(1); });

    const title = await screen.findByPlaceholderText("Nova tarefa");
    expect(screen.getByLabelText("Tarefa-pai")).toHaveValue("");
    fireEvent.change(title, { target: { value: "Revisão" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    await waitFor(() => { expect(repository.tasks).toHaveLength(2); });
    expect(repository.tasks.find((task) => task.title === "Revisão")?.parentId).toBeNull();
  });

  it("permite manter uma dependência de saída ao transformar a predecessora em resumo", async () => {
    const predecessor = scheduledTask(TASK_ID, "Planejamento", "2026-09-10");
    const successor = scheduledTask(SECOND_TASK_ID, "Execução", "2026-09-11", { position: 1 });
    const relation = dependency(predecessor.id, successor.id);
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [relation],
    });
    render(<App repository={repository} />);

    const predecessorRow = (await screen.findByDisplayValue("Planejamento")).closest("tr");
    expect(predecessorRow).not.toBeNull();
    fireEvent.click(within(predecessorRow as HTMLElement).getByRole("button", { name: "+ Subtarefa" }));
    fireEvent.change(screen.getByPlaceholderText("Nova subtarefa"), { target: { value: "Detalhar plano" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));
    const dialog = screen.getByRole("dialog", { name: "Transformar em tarefa-resumo?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Manter no novo resumo" }));

    await waitFor(() => { expect(repository.tasks).toHaveLength(3); });
    expect(repository.dependencies).toEqual([
      expect.objectContaining({ predecessorId: predecessor.id, successorId: successor.id }),
    ]);
  });

  it("habilita o caminho crítico, deriva a meta e separa sua margem da folga da rede", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [
        scheduledTask(TASK_ID, "Preparar operação", "2026-10-05", { deadlineDate: "2026-10-20" }),
        scheduledTask(SECOND_TASK_ID, "Entrega final", "2026-10-06", { deadlineDate: "2026-10-30" }),
        scheduledTask(THIRD_TASK_ID, "Cancelada", "2026-11-10", { status: "CANCELLED", deadlineDate: "2026-11-10" }),
      ],
      dependencies: [dependency(TASK_ID, SECOND_TASK_ID)],
    });
    render(<App repository={repository} />);

    const criticalPathSwitch = await screen.findByRole("switch", { name: "Exibir análise do caminho crítico" });
    expect(criticalPathSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(criticalPathSwitch);
    await waitFor(() => {
      expect(repository.projects[0]?.criticalPathEnabled).toBe(true);
      expect(screen.getByRole("switch", { name: "Exibir análise do caminho crítico" })).toHaveAttribute("aria-checked", "true");
    });

    const dialog = await screen.findByRole("dialog", { name: "Caminho crítico e meta do projeto" });
    expect(within(dialog).getByText(/O caminho crítico é a rota mais longa da rede/)).toBeVisible();
    expect(within(dialog).getByText(/A → C → D → E/)).toBeVisible();
    expect(within(dialog).getByText("Término previsto")).toBeVisible();
    expect(within(dialog).getByText("05/10/2026")).toBeVisible();
    expect(within(dialog).getByText("Meta final")).toBeVisible();
    expect(within(dialog).getByText("30/10/2026")).toBeVisible();
    expect(within(dialog).getByText("Margem global")).toBeVisible();
    expect(within(dialog).getByText("+19 dias úteis")).toBeVisible();
    expect(within(dialog).queryByText("Análise indisponível:")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Entendi" }));
    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    fireEvent.click(await screen.findByRole("button", { name: "Opções" }));
    const ganttLegend = screen.getByLabelText("Legenda do Gantt");
    expect(within(ganttLegend).getByText("Crítica")).toBeVisible();
    expect(within(ganttLegend).getByText("Quase crítica")).toBeVisible();
    fireEvent.click(await screen.findByRole("button", { name: "1. Preparar operação" }));
    expect(screen.getByText("Folga CPM")).toBeVisible();
    expect(screen.getByText("Crítica · 0 dias úteis de folga")).toBeVisible();
    await waitFor(() => {
      const gantt = screen.getByTestId("svar-gantt");
      expect(gantt.querySelector(`[data-task-id=":${TASK_ID}"]`)).toHaveClass("critical-path-task");
      expect(gantt.querySelector(`[data-task-id=":${SECOND_TASK_ID}"]`)).toHaveClass("critical-path-task");
    });
  });

  it("explica por que o caminho crítico ainda não pode ser calculado", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [{ ...project(), criticalPathEnabled: true }],
      tasks: [
        scheduledTask(TASK_ID, "Preparar operação", "2026-10-05"),
        scheduledTask(SECOND_TASK_ID, "Entrega final", "2026-10-06", { position: 1 }),
      ],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("button", { name: "Entender caminho crítico" }));
    const dialog = await screen.findByRole("dialog", { name: "Caminho crítico e meta do projeto" });

    expect(within(dialog).getByText("Análise indisponível:")).toBeVisible();
    expect(within(dialog).getByText("Adicione dependências entre tarefas programadas para calcular o caminho crítico.")).toBeVisible();
    expect(within(dialog).getByText("Indisponível")).toBeVisible();
  });

  it("registra plano de referência, mantém histórico e salva prazo-limite na mesma tarefa", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Entrega controlada", "2026-09-10")],
    });
    render(<App repository={repository} />);

    await screen.findByRole("heading", { name: "Tabela de tarefas" });
    expect(screen.queryByLabelText("Informação sobre Início planejado")).not.toBeInTheDocument();

    const baselineButton = screen.getByRole("button", { name: "Criar plano de referência" });
    expect(baselineButton.closest("header")).toHaveClass("project-header");
    fireEvent.click(baselineButton);
    const dialog = screen.getByRole("dialog", { name: "Criar plano de referência" });
    fireEvent.change(within(dialog).getByLabelText("Nome do plano de referência"), {
      target: { value: "Plano aprovado" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Registrar plano" }));

    await waitFor(() => {
      expect(repository.baselines).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Plano de referência: Plano aprovado" })).toBeVisible();
    });
    const plannedStartHelp = screen.getByLabelText("Informação sobre Início planejado");
    expect(plannedStartHelp).toHaveAttribute("aria-describedby");
    const deadline = screen.getByLabelText("Prazo-limite da tarefa");
    fireEvent.change(deadline, { target: { value: "2026-09-09" } });
    const row = deadline.closest("tr");
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.deadlineDate).toBe("2026-09-09");
    });
    expect(screen.getByText("Atrasada")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Atualizar plano de referência" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar plano" }));
    await waitFor(() => {
      expect(repository.baselines).toHaveLength(2);
      expect(repository.baselines.filter((baseline) => baseline.isActive)).toHaveLength(1);
      expect(repository.baselines.filter((baseline) => !baseline.isActive)[0]?.replacedAt).not.toBeNull();
    });

    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: /Plano de referência:/ }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir plano e histórico" }));
    await waitFor(() => {
      expect(repository.baselines).toHaveLength(0);
      expect(repository.baselineTasks).toHaveLength(0);
      expect(repository.tasks).toHaveLength(1);
    });
    expect(screen.queryByLabelText("Informação sobre Início planejado")).not.toBeInTheDocument();
  });
});
