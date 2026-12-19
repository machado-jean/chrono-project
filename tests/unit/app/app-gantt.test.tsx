/**
 * @module tests/unit/app/app-gantt
 * @area gantt
 * @summary App tests for the Gantt chart, its inspector and shared edit history.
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
import { ganttHarness } from "./support/gantt-harness";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: Gantt e histórico de edições", () => {
  it("edita cronograma com segurança pelo inspetor do Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    fireEvent.change(await screen.findByLabelText("Tarefa selecionada no Gantt"), {
      target: { value: TASK_ID },
    });
    fireEvent.change(screen.getByLabelText("Início"), { target: { value: "2026-08-31" } });
    fireEvent.change(screen.getByLabelText("Duração útil"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar cronograma" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.startDate).toBe("2026-08-31");
      expect(repository.tasks[0]?.endDate).toBe("2026-09-02");
      expect(repository.tasks[0]?.durationDays).toBe(3);
    });
  });

  it("confirma a conclusão iniciada pelo inspetor do Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28", { progress: 55 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    fireEvent.change(await screen.findByLabelText("Tarefa selecionada no Gantt"), {
      target: { value: TASK_ID },
    });
    fireEvent.change(screen.getByLabelText("Status de Planejar entrega"), {
      target: { value: "COMPLETED" },
    });
    const dialog = await screen.findByRole("alertdialog", { name: "Confirmar conclusão" });
    expect(within(dialog).getByText("55%")).toBeVisible();
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar conclusão" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.status).toBe("COMPLETED");
      expect(repository.tasks[0]?.progress).toBe(100);
      expect(repository.tasks[0]?.completedDate).not.toBeNull();
    });
  });

  it("percorre as atividades do Gantt com a roda do mouse", async () => {
    const scheduled = Array.from({ length: 30 }, (_, index) => scheduledTask(
      `20000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      `Atividade ${String(index + 1)}`,
      "2026-08-28",
      { position: index },
    ));
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: scheduled });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    const verticalScroller = await screen.findByTestId("svar-gantt");
    Object.defineProperties(verticalScroller, {
      clientHeight: { configurable: true, value: 590 },
      scrollHeight: { configurable: true, value: 590 },
    });
    const timeline = screen.getByTestId("svar-gantt-timeline");
    Object.defineProperties(timeline, {
      clientWidth: { configurable: true, value: 500 },
      scrollWidth: { configurable: true, value: 1800 },
    });
    timeline.append(document.createElement("span"));
    await waitFor(() => {
      expect(screen.getByLabelText("Percorrer atividades do Gantt")).toHaveAttribute("max", "850");
      expect(screen.getByTestId("svar-gantt-rows")).toHaveStyle({ minHeight: "1440px" });
    });

    fireEvent.wheel(screen.getByTestId("chronoproject-gantt"), { deltaY: 140 });

    expect(verticalScroller.scrollTop).toBe(140);
    expect(ganttHarness.setScrollState).toHaveBeenCalledWith({ scrollTop: 140 });
    fireEvent.wheel(screen.getByTestId("chronoproject-gantt"), { deltaY: 140 });
    expect(verticalScroller.scrollTop).toBe(280);
    expect(ganttHarness.setScrollState).toHaveBeenCalledWith({ scrollTop: 280 });
    const verticalBar = screen.getByLabelText("Percorrer atividades do Gantt");
    expect(screen.getByTestId("chronoproject-gantt")).not.toContainElement(verticalBar);
    fireEvent.input(verticalBar, { target: { value: "305" } });
    expect(ganttHarness.setScrollState).toHaveBeenCalledWith({ scrollTop: 305 });
    const horizontalScroll = screen.getByRole("region", { name: "Rolagem horizontal do Gantt" });
    expect(screen.getByTestId("chronoproject-gantt")).not.toContainElement(horizontalScroll);
    await waitFor(() => {
      expect(horizontalScroll.firstElementChild).toHaveStyle({ width: "1800px" });
    });
    horizontalScroll.scrollLeft = 320;
    fireEvent.scroll(horizontalScroll);
    expect(timeline.scrollLeft).toBe(320);
    expect(ganttHarness.api.exec).toHaveBeenCalledWith("scroll-chart", { left: 320 });
    timeline.scrollLeft = 480;
    fireEvent.scroll(timeline);
    expect(horizontalScroll.scrollLeft).toBe(480);
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    expect(screen.getByText(/barra inferior para navegar pelas datas/i)).toBeVisible();
  });

  it("mantém filtros e opções do Gantt disponíveis durante a rolagem", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28")],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    expect(screen.getByText("Localizar e filtrar")).toBeVisible();
    expect(screen.getByLabelText("Nome do projeto")).toBeVisible();
    expect(screen.getByText("Localizar e filtrar")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    expect(screen.getByLabelText("Legenda do Gantt")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Foco" })).not.toBeInTheDocument();
    expect(screen.getByText(/barra inferior para navegar pelas datas/i)).toBeVisible();
    fireEvent.pointerDown(screen.getByLabelText("Nome do projeto"));
    expect(screen.queryByText(/barra inferior para navegar pelas datas/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(screen.queryByText(/barra inferior para navegar pelas datas/i)).not.toBeInTheDocument();
  });

  it("move uma tarefa livre pelo evento visual do Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    expect(ganttHarness.intercept("update-task", {
      id: TASK_ID,
      task: { start: new Date(2026, 7, 28), end: new Date(2026, 7, 29) },
      diff: 3,
    })).toBe(true);

    await waitFor(() => {
      expect(repository.tasks[0]?.startDate).toBe("2026-08-31");
      expect(repository.tasks[0]?.endDate).toBe("2026-08-31");
    });
  });

  it("impede arrastar no Gantt quando o cadeado de datas está fechado", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28", {
      schedulingMode: "MANUAL",
    });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    ganttHarness.intercept("update-task", {
      id: TASK_ID,
      task: { start: new Date(2026, 7, 28), end: new Date(2026, 7, 29) },
      diff: 3,
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(/datas travadas/i);
    expect(repository.tasks[0]?.startDate).toBe("2026-08-28");
  });

  it("salva o percentual arrastado no Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28", { progress: 20 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    expect(ganttHarness.intercept("update-task", {
      id: TASK_ID,
      task: { progress: 65 },
      inProgress: false,
    })).toBe(true);

    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(65); });
    expect(await screen.findByRole("status")).toHaveTextContent("conclusão atualizada para 65%");
  });

  it("desfaz e refaz a reordenação de tarefas como uma única operação", async () => {
    const first = scheduledTask(TASK_ID, "Primeira", "2026-08-28");
    const second = scheduledTask(SECOND_TASK_ID, "Segunda", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [first, second] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("button", { name: "Mover Segunda para cima" }));
    await waitFor(() => { expect(repository.tasks.find(({ id }) => id === second.id)?.position).toBe(0); });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => { expect(repository.tasks.find(({ id }) => id === second.id)?.position).toBe(1); });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    await waitFor(() => { expect(repository.tasks.find(({ id }) => id === second.id)?.position).toBe(0); });
  });

  it("desfaz e refaz a duplicação de tarefa", async () => {
    const source = scheduledTask(TASK_ID, "Duplicável", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [source] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("button", { name: "Mais ações para Duplicável" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicar tarefa" }));
    await waitFor(() => { expect(repository.tasks).toHaveLength(2); });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => { expect(repository.tasks).toHaveLength(1); });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    await waitFor(() => { expect(repository.tasks).toHaveLength(2); });
  });

  it("restaura tarefa e dependência ao desfazer uma exclusão", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const predecessor = scheduledTask(TASK_ID, "A excluir", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [dependency(predecessor.id, successor.id)],
    });
    render(<App repository={repository} />);

    const row = (await screen.findByDisplayValue("A excluir")).closest("tr");
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Excluir" }));
    await waitFor(() => {
      expect(repository.tasks).toHaveLength(1);
      expect(repository.dependencies).toHaveLength(0);
    });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => {
      expect(repository.tasks).toHaveLength(2);
      expect(repository.dependencies).toHaveLength(1);
    });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(repository.tasks).toHaveLength(1);
      expect(repository.dependencies).toHaveLength(0);
    });
  });

  it("mantém o histórico compartilhado do Gantt depois de trocar de view", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28", { progress: 20 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });
    ganttHarness.intercept("update-task", {
      id: TASK_ID,
      task: { progress: 65 },
      inProgress: false,
    });
    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(65); });

    fireEvent.click(screen.getByRole("tab", { name: "Tabela" }));
    fireEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    const undo = await screen.findByRole("button", { name: "Desfazer" });
    await waitFor(() => { expect(undo).toBeEnabled(); });
    fireEvent.click(undo);
    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(20); });
  });

  it("não persiste como edição do usuário o recálculo interno de uma tarefa-resumo", async () => {
    const summary = scheduledTask(TASK_ID, "Resumo", "2026-08-28", {
      endDate: "2026-08-28",
      durationDays: 1,
    });
    const child = scheduledTask(SECOND_TASK_ID, "Executar", "2026-08-28", {
      parentId: summary.id,
    });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [summary, child] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    expect(ganttHarness.intercept("update-task", {
      id: TASK_ID,
      task: { start: new Date(2026, 7, 29), end: new Date(2026, 7, 30) },
      eventSource: "update-task",
    })).toBe(true);

    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(repository.tasks[0]?.startDate).toBe("2026-08-28");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("bloqueia alteração visual do início de tarefa com predecessora e permite o fim", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [{ ...dependency(predecessor.id, successor.id), lagDays: 1 }],
    });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    ganttHarness.intercept("update-task", {
      id: SECOND_TASK_ID,
      task: { start: new Date(2026, 7, 31) },
      diff: 1,
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("calculada pelas predecessoras");
    expect(repository.tasks[1]?.startDate).toBe("2026-08-31");

    ganttHarness.intercept("update-task", {
      id: SECOND_TASK_ID,
      task: { end: new Date(2026, 8, 1) },
      diff: 1,
    });
    await waitFor(() => {
      expect(repository.tasks[1]?.startDate).toBe("2026-08-31");
      expect(repository.tasks[1]?.endDate).toBe("2026-09-01");
      expect(repository.tasks[1]?.durationDays).toBe(2);
    });
  });

  it("move tarefa automática com predecessora ajustando o lag FS", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()], tasks: [predecessor, successor],
      dependencies: [{ ...dependency(predecessor.id, successor.id), lagDays: 1 }],
    });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    ganttHarness.intercept("update-task", {
      id: SECOND_TASK_ID,
      task: { start: new Date(2026, 7, 31), end: new Date(2026, 7, 31) },
      diff: 2,
    });

    await waitFor(() => {
      expect(repository.tasks[1]?.startDate).toBe("2026-09-02");
      expect(repository.dependencies[0]?.lagDays).toBe(3);
    });
    expect(screen.getByText(/1 intervalo FS ajustado/)).toBeInTheDocument();
  });

  it("restaura o Gantt e explica quando um arraste cai em dia não útil", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()], tasks: [predecessor, successor],
      dependencies: [{ ...dependency(predecessor.id, successor.id), lagDays: 1 }],
    });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });

    ganttHarness.intercept("update-task", {
      id: SECOND_TASK_ID,
      task: { start: new Date(2026, 7, 29), end: new Date(2026, 7, 29) },
      diff: -2,
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "29/08/2026 não é um dia útil",
    );
    expect(repository.tasks[1]?.startDate).toBe("2026-08-31");
  });

  it("desfaz e refaz uma edição de progresso do Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28", { progress: 20 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("update-task")).toBe(true); });
    ganttHarness.intercept("update-task", { id: TASK_ID, task: { progress: 65 }, inProgress: false });
    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(65); });

    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(20); });
    fireEvent.click(screen.getByRole("button", { name: "Refazer" }));
    await waitFor(() => { expect(repository.tasks[0]?.progress).toBe(65); });
  });

  it("cria uma dependência FS pelo evento visual do Gantt", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [predecessor, successor] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    await screen.findByTestId("svar-gantt");
    await waitFor(() => { expect(ganttHarness.hasInterceptor("add-link")).toBe(true); });

    expect(ganttHarness.intercept("add-link", {
      link: { source: TASK_ID, target: SECOND_TASK_ID, type: "e2s" },
    })).toBe(true);
    await waitFor(() => {
      expect(repository.dependencies).toHaveLength(1);
      expect(repository.dependencies[0]).toMatchObject({
        predecessorId: TASK_ID,
        successorId: SECOND_TASK_ID,
        type: "FS",
        lagDays: 0,
      });
    });
  });

  it("adiciona predecessora FS pelo menu de contexto da tarefa", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [predecessor, successor] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    const successorButton = await screen.findByRole("button", { name: "2. Sucessora" });

    fireEvent.contextMenu(successorButton, { clientX: 400, clientY: 300 });
    const openPicker = screen.getByRole("button", { name: "Adicionar predecessora…" });
    fireEvent.pointerDown(openPicker);
    fireEvent.click(openPicker);
    fireEvent.change(screen.getByLabelText("Predecessora FS"), { target: { value: TASK_ID } });
    fireEvent.click(screen.getByRole("button", { name: "Criar FS" }));

    await waitFor(() => {
      expect(repository.dependencies[0]).toMatchObject({
        predecessorId: TASK_ID,
        successorId: SECOND_TASK_ID,
        type: "FS",
        lagDays: 0,
      });
    });
  });

  it("exclui uma dependência pelo menu de contexto da linha", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const relation = dependency(predecessor.id, successor.id);
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [predecessor, successor], dependencies: [relation] });
    render(<App repository={repository} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    const link = await screen.findByRole("button", { name: `Dependência ${relation.id}` });

    fireEvent.contextMenu(link, { clientX: 400, clientY: 300 });
    fireEvent.click(screen.getByRole("button", { name: "Excluir dependência" }));

    await waitFor(() => { expect(repository.dependencies).toHaveLength(0); });
    expect(screen.getByText("Dependência FS excluída.")).toBeInTheDocument();
  });

  it("sincroniza o inspetor ao selecionar uma barra do Gantt", async () => {
    const scheduled = scheduledTask(TASK_ID, "Planejar entrega", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    fireEvent.click(await screen.findByRole("button", { name: "1. Planejar entrega" }));

    expect(screen.getByLabelText("Tarefa selecionada no Gantt")).toHaveValue(TASK_ID);
    expect(screen.getByLabelText("Início")).toHaveValue("2026-08-28");
    expect(screen.getByLabelText("Duração útil")).toHaveValue(1);
  });

  it("realça uma dependência sem esconder as demais e permite voltar a todas", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", {
      position: 1,
    });
    const third = scheduledTask(THIRD_TASK_ID, "Terceira", "2026-09-01", { position: 2 });
    const relation = dependency(predecessor.id, successor.id);
    const otherRelation = { ...dependency(successor.id, third.id), id: "40000000-0000-4000-8000-000000000099" };
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor, third],
      dependencies: [relation, otherRelation],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    fireEvent.click(screen.getByRole("button", { name: "Opções" }));
    fireEvent.click(await screen.findByRole("button", {
      name: `Dependência ${relation.id}`,
    }));

    expect(screen.getByLabelText("Dependência em foco")).toHaveValue(relation.id);
    expect(screen.getByText(/Em foco: 1\. Predecessora → 2\. Sucessora/)).toBeVisible();
    expect(screen.getByRole("button", { name: `Dependência ${otherRelation.id}` })).toBeVisible();

    fireEvent.change(screen.getByLabelText("Dependência em foco"), {
      target: { value: "" },
    });
    expect(screen.getByLabelText("Dependência em foco")).toHaveValue("");
  });
});
