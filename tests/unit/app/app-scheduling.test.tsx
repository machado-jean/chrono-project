/**
 * @module tests/unit/app/app-scheduling
 * @area table
 * @summary App tests for predecessors, calendars, summary tasks and date locks in the Task Table.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../../../src/app/App";
import { CONTINUOUS_CALENDAR_ID } from "../../../src/domain/calendars/calendar";
import {
  TASK_ID,
  SECOND_TASK_ID,
  THIRD_TASK_ID,
  addPredecessors,
  defaultCalendar,
  continuousCalendar,
  project,
  task,
  scheduledTask,
  dependency,
  MemoryWorkspaceRepository,
} from "./support/app-fixtures";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: predecessoras, calendário e cronograma", () => {
  it("cria predecessora TI com lag zero no mesmo dia do fim", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-28", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
    });
    render(<App repository={repository} />);

    await addPredecessors("Sucessora", ["1. Predecessora"]);

    await waitFor(() => {
      expect(repository.dependencies).toHaveLength(1);
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-08-28");
      expect(repository.tasks.find(({ id }) => id === successor.id)?.endDate).toBe("2026-08-28");
    });
    expect(screen.getAllByRole("button", { name: "Adicionar predecessoras a Sucessora" })[1]).toHaveTextContent("+");
    expect(await screen.findByText("1. Predecessora", { selector: ".dependency-item span" })).toBeVisible();
  });

  it("permite adicionar três predecessoras à mesma atividade", async () => {
    const root = scheduledTask("50000000-0000-4000-8000-000000000001", "Raiz", "2026-08-28");
    const sourceSummary = scheduledTask("50000000-0000-4000-8000-000000000002", "Grupo de origem", "2026-08-28", { parentId: root.id });
    const first = scheduledTask(TASK_ID, "Predecessora A", "2026-08-28", { parentId: sourceSummary.id });
    const second = scheduledTask(SECOND_TASK_ID, "Predecessora B", "2026-08-28", { parentId: sourceSummary.id, position: 1 });
    const third = scheduledTask(THIRD_TASK_ID, "Predecessora C", "2026-08-28", { parentId: sourceSummary.id, position: 2 });
    const targetSummary = scheduledTask("50000000-0000-4000-8000-000000000003", "Grupo de destino", "2026-08-28", { parentId: root.id, position: 1 });
    const successor = scheduledTask(
      "50000000-0000-4000-8000-000000000004",
      "Atividade com três predecessoras",
      "2026-08-28",
      { parentId: targetSummary.id },
    );
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [root, sourceSummary, targetSummary, successor, third, first, second],
    });
    render(<App repository={repository} />);

    const rootRow = (await screen.findByDisplayValue("Raiz")).closest("tr");
    expect(rootRow).not.toBeNull();
    fireEvent.click(within(rootRow as HTMLElement).getByRole("button", { name: "Expandir subtarefas" }));
    const targetRow = (await screen.findByDisplayValue("Grupo de destino")).closest("tr");
    expect(targetRow).not.toBeNull();
    fireEvent.click(within(targetRow as HTMLElement).getByRole("button", { name: "Expandir subtarefas" }));

    const pickerButtons = await screen.findAllByRole("button", {
      name: "Adicionar predecessoras a Atividade com três predecessoras",
    });
    fireEvent.click(pickerButtons[0] as HTMLElement);
    const picker = await screen.findByRole("dialog", { name: "Adicionar predecessoras" });
    const optionLabels = within(picker).getAllByRole("checkbox").map(
      (checkbox) => checkbox.closest("label")?.textContent,
    );
    expect(optionLabels).toEqual([
      "1.1. Grupo de origemResumo",
      "1.1.1. Predecessora A",
      "1.1.2. Predecessora B",
      "1.1.3. Predecessora C",
    ]);
    for (const label of optionLabels.slice(1)) {
      fireEvent.click(within(picker).getByRole("checkbox", { name: label ?? "" }));
    }
    fireEvent.click(within(picker).getByRole("button", { name: "Adicionar 3 predecessoras" }));
    await waitFor(() => { expect(repository.dependencies).toHaveLength(3); });

    expect(repository.dependencies.map(({ predecessorId }) => predecessorId)).toEqual(
      expect.arrayContaining([first.id, second.id, third.id]),
    );
    expect(screen.getByTitle("3 predecessoras adicionadas a 1.2.1. Atividade com três predecessoras")).toBeEnabled();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => { expect(repository.dependencies).toHaveLength(0); });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
    await waitFor(() => { expect(repository.dependencies).toHaveLength(3); });

    const successorRow = (await screen.findByDisplayValue("Atividade com três predecessoras")).closest("tr");
    expect(successorRow).not.toBeNull();
    fireEvent.click(within(successorRow as HTMLElement).getByRole("button", { name: "Gerenciar" }));
    const manager = await screen.findByRole("dialog", { name: "Gerenciar predecessoras" });
    const firstLag = within(manager).getByLabelText("Intervalo de 1.1.1. Predecessora A");
    const secondLag = within(manager).getByLabelText("Intervalo de 1.1.2. Predecessora B");
    expect(firstLag).toHaveValue(0);
    expect(secondLag).toHaveValue(0);
    fireEvent.change(firstLag, { target: { value: "2" } });
    expect(within(manager).getByRole("checkbox", { name: "1.1.1. Predecessora A" })).toBeChecked();
    fireEvent.click(within(manager).getByRole("button", { name: "Aplicar intervalos" }));
    await waitFor(() => {
      expect(repository.dependencies.find(({ predecessorId }) => predecessorId === first.id)?.lagDays).toBe(2);
      expect(repository.dependencies.find(({ predecessorId }) => predecessorId === second.id)?.lagDays).toBe(0);
    });
  });

  it("oferece confirmação compacta e menu de contexto próprio na tarefa", async () => {
    const writeClipboard = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    const readClipboard = vi.fn<() => Promise<string>>().mockResolvedValue(" revisada");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { readText: readClipboard, writeText: writeClipboard },
    });
    const first = scheduledTask(TASK_ID, "Preparar operação", "2026-08-28");
    const second = scheduledTask(SECOND_TASK_ID, "Executar operação", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [first, second],
    });
    render(<App repository={repository} />);

    const secondRow = (await screen.findByDisplayValue("Executar operação")).closest("tr");
    expect(secondRow).not.toBeNull();
    const addPredecessor = within(secondRow as HTMLElement).getByTitle("Adicionar predecessoras");
    expect(addPredecessor).toHaveTextContent("+");

    fireEvent.contextMenu(secondRow as HTMLElement, { clientX: 320, clientY: 240 });
    const menu = screen.getByRole("menu", { name: "Ações de Executar operação" });
    expect(within(menu).getByRole("menuitem", { name: "Abrir detalhes" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Adicionar subtarefa" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Adicionar predecessora" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Duplicar tarefa" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Salvar como template" })).toBeVisible();
    expect(within(menu).getByRole("menuitem", { name: "Excluir tarefa…" })).toBeVisible();

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Adicionar predecessora" }));
    expect(within(secondRow as HTMLElement).getAllByRole("button", { name: "Adicionar predecessoras a Executar operação" })[0]).toHaveFocus();

    const titleInput = within(secondRow as HTMLElement).getByLabelText("Título da tarefa");
    (titleInput as HTMLInputElement).setSelectionRange(0, 8);
    fireEvent.contextMenu(titleInput, { clientX: 360, clientY: 260 });
    const textMenu = screen.getByRole("menu", { name: "Ações de Executar operação" });
    expect(within(textMenu).getByRole("menuitem", { name: "Recortar" })).toBeEnabled();
    expect(within(textMenu).getByRole("menuitem", { name: "Copiar" })).toBeEnabled();
    expect(within(textMenu).getByRole("menuitem", { name: "Colar" })).toBeEnabled();
    expect(within(textMenu).getByRole("menuitem", { name: "Selecionar tudo" })).toBeEnabled();
    expect(within(textMenu).getByRole("menuitem", { name: "Abrir detalhes" })).toBeVisible();
    fireEvent.click(within(textMenu).getByRole("menuitem", { name: "Copiar" }));
    await waitFor(() => { expect(writeClipboard).toHaveBeenCalledWith("Executar"); });
    await waitFor(() => { expect(titleInput).toHaveFocus(); });

    (titleInput as HTMLInputElement).setSelectionRange(17, 17);
    fireEvent.contextMenu(titleInput, { clientX: 360, clientY: 260 });
    fireEvent.click(within(screen.getByRole("menu", { name: "Ações de Executar operação" })).getByRole("menuitem", { name: "Colar" }));
    expect(secondRow?.querySelectorAll(".row-terminal-action")).toHaveLength(1);
    await waitFor(() => { expect(titleInput).toHaveValue("Executar operação revisada"); });
    await waitFor(() => { expect(repository.tasks.find(({ id }) => id === SECOND_TASK_ID)?.title).toBe("Executar operação revisada"); });

    const moreActions = within(secondRow as HTMLElement).getByRole("button", { name: "Mais ações para Executar operação revisada" });
    fireEvent.click(moreActions);
    expect(within(screen.getByRole("menu", { name: "Ações de Executar operação revisada" })).getByRole("menuitem", { name: "Abrir detalhes" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("menu", { name: "Ações de Executar operação revisada" }), { key: "Escape" });
    expect(moreActions).toHaveFocus();

    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));
    const kanbanCard = (await screen.findByText("Executar operação revisada", { selector: ".kanban-card-title strong" })).closest("article");
    expect(kanbanCard).not.toBeNull();
    fireEvent.contextMenu(kanbanCard as HTMLElement, { clientX: 420, clientY: 260 });
    const kanbanMenu = screen.getByRole("menu", { name: "Ações de Executar operação revisada" });
    expect(within(kanbanMenu).getByRole("menuitem", { name: "Mover para Em andamento" })).toBeVisible();
    expect(within(kanbanMenu).getByRole("menuitem", { name: "Duplicar tarefa" })).toBeVisible();
    expect(within(kanbanMenu).getByRole("menuitem", { name: "Excluir tarefa…" })).toBeVisible();

    fireEvent.click(within(kanbanMenu).getByRole("menuitem", { name: "Duplicar tarefa" }));
    await waitFor(() => { expect(repository.tasks).toHaveLength(3); });
  });

  it("sincroniza a barra horizontal sempre disponível com a tabela", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] })} />);

    const table = await screen.findByRole("table", { name: /Tarefas do projeto/ });
    const tableScroll = table.parentElement as HTMLDivElement;
    const horizontalScroll = screen.getByRole("region", { name: "Rolagem horizontal da tabela" });

    horizontalScroll.scrollLeft = 240;
    fireEvent.scroll(horizontalScroll);
    expect(tableScroll.scrollLeft).toBe(240);

    tableScroll.scrollLeft = 80;
    fireEvent.scroll(tableScroll);
    expect(horizontalScroll.scrollLeft).toBe(80);

    fireEvent.wheel(tableScroll, { deltaX: 120 });
    expect(tableScroll.scrollLeft).toBe(200);
    expect(horizontalScroll.scrollLeft).toBe(200);

    fireEvent.wheel(tableScroll, { deltaY: 40, shiftKey: true });
    expect(tableScroll.scrollLeft).toBe(240);
    expect(horizontalScroll.scrollLeft).toBe(240);
  });

  it("substitui o menu nativo por edição clara nos demais campos de texto", async () => {
    const writeClipboard = vi.fn<(text: string) => Promise<void>>().mockRejectedValue(new Error("permissão negada"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { readText: vi.fn<() => Promise<string>>(), writeText: writeClipboard },
    });
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);

    const projectName = await screen.findByLabelText("Nome do projeto");
    (projectName as HTMLInputElement).setSelectionRange(0, 7);
    fireEvent.contextMenu(projectName, { clientX: 240, clientY: 180 });

    const menu = screen.getByRole("menu", { name: "Edição de campo" });
    expect(menu).toHaveClass("app-context-menu");
    expect(within(menu).getByRole("menuitem", { name: "Recortar" })).toBeEnabled();
    expect(within(menu).getByRole("menuitem", { name: "Copiar" })).toBeEnabled();
    expect(within(menu).getByRole("menuitem", { name: "Colar" })).toBeEnabled();
    expect(within(menu).getByRole("menuitem", { name: "Selecionar tudo" })).toBeEnabled();

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Copiar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("permissão negada");
    expect(projectName).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    const dateFilter = screen.getByLabelText("De");
    fireEvent.contextMenu(dateFilter, { clientX: 260, clientY: 200 });
    const dateMenu = screen.getByRole("menu", { name: "Edição de campo" });
    expect(within(dateMenu).getByRole("menuitem", { name: "Copiar valor" })).toBeDisabled();

    fireEvent.keyDown(dateMenu, { key: "Escape" });
    expect(dateFilter).toHaveFocus();
  });

  it("preenche o cronograma de uma nova tarefa ao adicionar predecessora", async () => {
    const predecessor = scheduledTask(TASK_ID, "Descongelamento", "2026-09-14", {
      endDate: "2026-09-15",
      durationDays: 2,
    });
    const successor = {
      ...task(),
      id: SECOND_TASK_ID,
      title: "CBM",
      position: 1,
    };
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
    });
    render(<App repository={repository} />);

    await addPredecessors("CBM", ["1. Descongelamento"]);

    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === successor.id)).toMatchObject({
        startDate: "2026-09-15",
        endDate: "2026-09-15",
        durationDays: 1,
      });
    });
  });

  it("antecipa sucessoras automáticas em cadeia quando a predecessora termina mais cedo", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-09-01", {
      endDate: "2026-09-04",
      durationDays: 4,
    });
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-09-07", {
      position: 1,
    });
    const finalTask = scheduledTask(THIRD_TASK_ID, "Entrega final", "2026-09-08", {
      position: 2,
    });
    const firstRelation = dependency(predecessor.id, successor.id);
    const secondRelation = {
      ...dependency(successor.id, finalTask.id),
      id: "40000000-0000-4000-8000-000000000002",
    };
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor, finalTask],
      dependencies: [firstRelation, secondRelation],
    });
    render(<App repository={repository} />);

    const endFields = await screen.findAllByLabelText("Fim da tarefa");
    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-09-04");
      expect(repository.tasks.find(({ id }) => id === finalTask.id)?.startDate).toBe("2026-09-04");
    });
    fireEvent.change(endFields[0] as HTMLElement, {
      target: { value: "2026-09-02" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === predecessor.id)?.endDate).toBe("2026-09-02");
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-09-02");
      expect(repository.tasks.find(({ id }) => id === finalTask.id)?.startDate).toBe("2026-09-02");
    });
    expect(repository.appliedScheduleChanges.at(-1)?.tasks.map(({ id }) => id)).toEqual(
      expect.arrayContaining([predecessor.id, successor.id, finalTask.id]),
    );

    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === predecessor.id)?.endDate).toBe("2026-09-04");
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-09-04");
      expect(repository.tasks.find(({ id }) => id === finalTask.id)?.startDate).toBe("2026-09-04");
    });

    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === predecessor.id)?.endDate).toBe("2026-09-02");
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-09-02");
      expect(repository.tasks.find(({ id }) => id === finalTask.id)?.startDate).toBe("2026-09-02");
    });
  });

  it("salva tarefa e lag juntos pelo único botão da coluna Ações", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-28", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [dependency(predecessor.id, successor.id)],
    });
    render(<App repository={repository} />);

    const lag = await screen.findByLabelText("Intervalo após 1. Predecessora");
    fireEvent.change(lag, { target: { value: "2" } });
    fireEvent.change(screen.getAllByLabelText("Status da tarefa")[1] as HTMLElement, {
      target: { value: "IN_PROGRESS" },
    });

    expect(repository.dependencies[0]?.lagDays).toBe(0);
    expect(repository.tasks.find(({ id }) => id === successor.id)?.status).toBe("NOT_STARTED");
    const saveButtons = screen.getAllByRole("button", { name: "Salvar" });
    expect(saveButtons).toHaveLength(1);
    expect(saveButtons[0]?.closest("td")).toHaveClass("row-actions");
    fireEvent.click(saveButtons[0] as HTMLElement);

    await waitFor(() => {
      expect(repository.dependencies[0]?.lagDays).toBe(2);
      expect(repository.tasks.find(({ id }) => id === successor.id)?.status).toBe("IN_PROGRESS");
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-09-01");
    });
    expect(repository.appliedScheduleChanges).toHaveLength(1);
    expect(repository.appliedScheduleChanges[0]?.dependenciesToSave[0]?.lagDays).toBe(2);
    expect(
      repository.appliedScheduleChanges[0]?.tasks.some(({ id }) => id === successor.id),
    ).toBe(true);
  });

  it("não salva a tarefa quando o lag da mesma linha é inválido", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-28", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [dependency(predecessor.id, successor.id)],
    });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Intervalo após 1. Predecessora"), {
      target: { value: "-1" },
    });
    fireEvent.change(screen.getAllByLabelText("Status da tarefa")[1] as HTMLElement, {
      target: { value: "IN_PROGRESS" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O intervalo deve ser um número inteiro maior ou igual a zero.",
    );
    expect(repository.dependencies[0]?.lagDays).toBe(0);
    expect(repository.tasks.find(({ id }) => id === successor.id)?.status).toBe("NOT_STARTED");
    expect(repository.appliedScheduleChanges).toHaveLength(0);
  });

  it("preserva tarefa manual e apresenta conflito apenas para sua predecessora declarada", async () => {
    const predecessor = scheduledTask(TASK_ID, "Entrega anterior", "2026-08-28");
    const manual = scheduledTask(SECOND_TASK_ID, "Marco manual", "2026-08-27", {
      position: 1,
      schedulingMode: "MANUAL",
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, manual],
    });
    render(<App repository={repository} />);

    await addPredecessors("Marco manual", ["1. Entrega anterior"]);

    expect(await screen.findByText("1 conflito de agendamento")).toBeVisible();
    expect(screen.getByText(/deveria começar em 2026-08-28 ou depois/)).toBeVisible();
    expect(repository.tasks.find(({ id }) => id === manual.id)?.startDate).toBe("2026-08-27");
  });

  it("usa o calendário da tarefa para permitir propagação no fim de semana", async () => {
    const predecessor = scheduledTask(TASK_ID, "Fechamento", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Plantão", "2026-08-28", {
      position: 1,
      calendarId: CONTINUOUS_CALENDAR_ID,
    });
    const repository = new MemoryWorkspaceRepository({
      calendars: [defaultCalendar, continuousCalendar],
      projects: [project()],
      tasks: [predecessor, successor],
    });
    render(<App repository={repository} />);

    await addPredecessors("Plantão", ["1. Fechamento"], 1);

    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-08-29");
    });
  });

  it("salva uma exceção do calendário e reposiciona tarefa automática em transação", async () => {
    const automaticTask = scheduledTask(TASK_ID, "Atividade útil", "2026-08-31");
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [automaticTask],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByText("Calendário"));
    fireEvent.change(screen.getByLabelText("Data"), {
      target: { value: "2026-08-31" },
    });
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Feriado local" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar exceção" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar calendário" }));

    await waitFor(() => {
      expect(repository.calendars[0]?.exceptions[0]?.date).toBe("2026-08-31");
      expect(repository.tasks[0]?.startDate).toBe("2026-09-01");
      expect(repository.tasks[0]?.endDate).toBe("2026-09-01");
    });
  });

  it("recalcula conflito manual ao alterar o calendário da sucessora", async () => {
    const predecessor = scheduledTask(TASK_ID, "Entrega anterior", "2026-09-04");
    const manual = scheduledTask(SECOND_TASK_ID, "Marco manual", "2026-09-07", {
      position: 1,
      schedulingMode: "MANUAL",
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, manual],
      dependencies: [{ ...dependency(predecessor.id, manual.id), lagDays: 1 }],
    });
    render(<App repository={repository} />);

    expect(await screen.findByDisplayValue("Marco manual")).toBeVisible();
    expect(screen.queryByText("1 conflito de agendamento")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Calendário"));
    fireEvent.change(screen.getByLabelText("Data"), { target: { value: "2026-09-07" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar exceção" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar calendário" }));

    expect(await screen.findByText("1 conflito de agendamento")).toBeVisible();
    expect(screen.getByText(/deveria começar em 2026-09-08 ou depois/)).toBeVisible();
    expect(repository.tasks.find(({ id }) => id === manual.id)?.startDate).toBe("2026-09-07");
  });

  it("reconstrói e mantém conflito persistido ao editar uma tarefa não relacionada", async () => {
    const predecessor = scheduledTask(TASK_ID, "Entrega anterior", "2026-08-28");
    const manual = scheduledTask(SECOND_TASK_ID, "Marco manual", "2026-08-27", {
      position: 1,
      schedulingMode: "MANUAL",
    });
    const unrelated = scheduledTask(THIRD_TASK_ID, "Atividade paralela", "2026-08-28", {
      position: 2,
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, manual, unrelated],
      dependencies: [{ ...dependency(predecessor.id, manual.id), lagDays: 1 }],
    });
    render(<App repository={repository} />);

    expect(await screen.findByText("1 conflito de agendamento")).toBeVisible();
    const statusFields = screen.getAllByLabelText("Status da tarefa");
    fireEvent.change(statusFields[2] as HTMLElement, { target: { value: "IN_PROGRESS" } });
    const saveButtons = screen.getAllByRole("button", { name: "Salvar" });
    fireEvent.click(saveButtons[0] as HTMLElement);

    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === unrelated.id)?.status).toBe("IN_PROGRESS");
    });
    expect(screen.getByText("1 conflito de agendamento")).toBeVisible();
  });

  it("reconcilia e persiste uma cadeia automática ao carregar o workspace", async () => {
    const predecessor = scheduledTask(TASK_ID, "Predecessora", "2026-08-28");
    const successor = scheduledTask(SECOND_TASK_ID, "Sucessora", "2026-08-31", { position: 1 });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [predecessor, successor],
      dependencies: [dependency(predecessor.id, successor.id)],
    });
    render(<App repository={repository} />);

    expect(await screen.findByDisplayValue("Sucessora")).toBeVisible();
    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === successor.id)?.startDate).toBe("2026-08-28");
    });
    expect(screen.getAllByLabelText("Início da tarefa")[1]).toHaveValue("2026-08-28");
  });

  it("deriva e bloqueia as datas da tarefa-resumo a partir da subtarefa", async () => {
    const summary = task();
    const child = scheduledTask(SECOND_TASK_ID, "Subtarefa", "2026-09-01", {
      parentId: summary.id,
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [summary, child],
    });
    render(<App repository={repository} />);

    const expandButton = await screen.findByRole("button", { name: "Expandir subtarefas" });
    expect(expandButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(expandButton);
    expect(screen.getByRole("button", { name: "Recolher subtarefas" })).toHaveAttribute("aria-expanded", "true");
    const starts = screen.getAllByLabelText("Início da tarefa");
    const ends = screen.getAllByLabelText("Fim da tarefa");
    const durations = screen.getAllByLabelText("Duração da tarefa");

    expect(starts[0]).toBeDisabled();
    expect(ends[0]).toBeDisabled();
    expect(durations[0]).toBeDisabled();
    expect(screen.getByText("Resumo")).toBeVisible();
    expect(screen.getByText("Datas derivadas")).toBeVisible();
  });

  it("trava e destrava datas pelo cadeado sem perder o cronograma", async () => {
    const scheduled = scheduledTask(TASK_ID, "Atividade controlada", "2026-09-01");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("button", { name: "Travar datas de Atividade controlada" }));
    await waitFor(() => {
      expect(repository.tasks[0]?.schedulingMode).toBe("MANUAL");
      expect(screen.getByRole("button", { name: "Destravar datas de Atividade controlada" })).toHaveAttribute("aria-pressed", "true");
    });
    expect(repository.tasks[0]?.startDate).toBe("2026-09-01");

    fireEvent.click(screen.getByRole("button", { name: "Destravar datas de Atividade controlada" }));
    await waitFor(() => { expect(repository.tasks[0]?.schedulingMode).toBe("AUTO"); });
  });

  it("trava tarefas selecionadas em massa e alterna pelo atalho", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [
        scheduledTask(TASK_ID, "Primeira selecionada", "2026-09-01"),
        scheduledTask(SECOND_TASK_ID, "Segunda selecionada", "2026-09-02", { position: 1 }),
      ],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("checkbox", { name: "Selecionar Primeira selecionada" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Segunda selecionada" }));
    const actions = screen.getByRole("group", { name: "Ações nas tarefas selecionadas" });
    fireEvent.click(within(actions).getByRole("button", { name: /Travar datas/ }));
    await waitFor(() => {
      expect(repository.tasks.every(({ schedulingMode }) => schedulingMode === "MANUAL")).toBe(true);
    });
    // The shortcut toggles from the rendered state, so wait for the table to show both locks.
    expect(await screen.findByRole("button", { name: "Destravar datas de Primeira selecionada" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("button", { name: "Destravar datas de Segunda selecionada" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.keyDown(document, { key: "L", ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(repository.tasks.every(({ schedulingMode }) => schedulingMode === "AUTO")).toBe(true);
    });
  });

  it("permite escolher uma tarefa-resumo como predecessora de uma folha", async () => {
    const summary = task();
    const child = scheduledTask(SECOND_TASK_ID, "Última etapa do resumo", "2026-09-01", {
      parentId: summary.id,
    });
    const successor = scheduledTask(THIRD_TASK_ID, "Sucessora do resumo", "2026-09-02", {
      position: 1,
    });
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [summary, child, successor],
    });
    render(<App repository={repository} />);

    const buttons = await screen.findAllByRole("button", { name: "Adicionar predecessoras a Sucessora do resumo" });
    fireEvent.click(buttons[0] as HTMLElement);
    const preview = await screen.findByRole("dialog", { name: "Adicionar predecessoras" });
    expect(preview).toHaveTextContent("Resumo");
    fireEvent.click(within(preview).getByRole("checkbox", { name: /Preparar operação/ }));
    expect(preview).toHaveTextContent("Prévia do impacto");
    fireEvent.click(within(preview).getByRole("button", { name: "Adicionar 1 predecessora" }));

    await waitFor(() => {
      expect(repository.dependencies).toHaveLength(1);
      expect(repository.dependencies[0]?.predecessorId).toBe(summary.id);
      expect(repository.dependencies[0]?.successorId).toBe(successor.id);
    });
  });

  it("mostra a prévia antes de remover uma predecessora-resumo", async () => {
    const summary = scheduledTask(TASK_ID, "Resumo fornecedor", "2026-09-01");
    const child = scheduledTask(SECOND_TASK_ID, "Entrega final", "2026-09-01", {
      parentId: summary.id,
    });
    const successor = scheduledTask(THIRD_TASK_ID, "Receber entrega", "2026-09-02", {
      position: 1,
    });
    const relation = dependency(summary.id, successor.id);
    const repository = new MemoryWorkspaceRepository({
      projects: [project()], tasks: [summary, child, successor], dependencies: [relation],
    });
    render(<App repository={repository} />);

    fireEvent.click(await screen.findByRole("button", { name: /Remover predecessora.*Resumo fornecedor/ }));
    const preview = screen.getByRole("dialog", { name: "Prévia do impacto no cronograma" });
    expect(preview).toHaveTextContent("Remover");
    fireEvent.click(within(preview).getByRole("button", { name: "Remover predecessora" }));
    await waitFor(() => { expect(repository.dependencies).toHaveLength(0); });
  });

  it("mantém a dependência do resumo ao adicionar outra subtarefa", async () => {
    const summary = task();
    const child = scheduledTask(SECOND_TASK_ID, "Etapa 1.5", "2026-09-01", {
      parentId: summary.id,
    });
    const successor = scheduledTask(THIRD_TASK_ID, "Etapa 2.1", "2026-09-02", { position: 1 });
    const relation = dependency(summary.id, successor.id);
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [summary, child, successor],
      dependencies: [relation],
    });
    render(<App repository={repository} />);

    const summaryRow = (await screen.findByDisplayValue("Preparar operação")).closest("tr");
    expect(summaryRow).not.toBeNull();
    fireEvent.click(within(summaryRow as HTMLElement).getByRole("button", { name: "+ Subtarefa" }));
    fireEvent.change(screen.getByPlaceholderText("Nova subtarefa"), { target: { value: "Etapa 1.6" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    await waitFor(() => { expect(repository.tasks.some(({ title }) => title === "Etapa 1.6")).toBe(true); });
    expect(screen.queryByRole("dialog", { name: "Transformar em tarefa-resumo?" })).not.toBeInTheDocument();
    expect(repository.dependencies).toEqual([
      expect.objectContaining({ predecessorId: summary.id, successorId: successor.id }),
    ]);
  });
});
