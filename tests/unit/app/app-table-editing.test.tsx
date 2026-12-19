/**
 * @module tests/unit/app/app-table-editing
 * @area table
 * @summary App tests for Task Table editing, autosave, undo and validation.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../../../src/app/App";
import type { Task } from "../../../src/domain/tasks/task";
import {
  TASK_ID,
  project,
  task,
  scheduledTask,
  MemoryWorkspaceRepository,
} from "./support/app-fixtures";

vi.mock("@svar-ui/react-gantt", () => import("./support/gantt-mock"));

describe("aplicação Chrono Project: edição e salvamento na Tabela", () => {
  it("cria e edita uma tarefa na tabela", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()] });
    render(<App repository={repository} />);

    const quickTask = await screen.findByLabelText("Título da nova tarefa");
    fireEvent.change(quickTask, { target: { value: "Validar escopo" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar tarefa" }));

    const title = await screen.findByLabelText("Título da tarefa");
    fireEvent.change(title, { target: { value: "Validar escopo aprovado" } });
    fireEvent.change(screen.getByLabelText("Status da tarefa"), {
      target: { value: "IN_PROGRESS" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.title).toBe("Validar escopo aprovado");
      expect(repository.tasks[0]?.status).toBe("IN_PROGRESS");
    });
  });

  it("salva texto ao sair do campo sem exigir o botão Salvar", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    const title = await screen.findByLabelText("Título da tarefa");
    fireEvent.change(title, { target: { value: "Escopo salvo automaticamente" } });
    expect(screen.getByRole("status", { name: "Alteração pendente" })).toBeVisible();
    fireEvent.blur(title);

    await waitFor(() => {
      expect(repository.tasks[0]?.title).toBe("Escopo salvo automaticamente");
      expect(screen.getByRole("status")).toHaveClass("saved");
    });
  });

  it("salva texto após uma pausa curta mesmo quando o campo continua em foco", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Responsável pela tarefa"), {
      target: { value: "Planejamento" },
    });

    await waitFor(() => {
      expect(repository.tasks[0]?.assignee).toBe("Planejamento");
    }, { timeout: 2_000 });
  });

  it("salva seleções e datas válidas assim que a alteração é confirmada", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28")],
    });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Prioridade da tarefa"), {
      target: { value: "HIGH" },
    });
    await waitFor(() => { expect(repository.tasks[0]?.priority).toBe("HIGH"); });

    fireEvent.change(screen.getByLabelText("Prazo-limite da tarefa"), {
      target: { value: "2026-09-04" },
    });
    await waitFor(() => { expect(repository.tasks[0]?.deadlineDate).toBe("2026-09-04"); });
  });

  it("desfaz e refaz uma alteração de prioridade pelos atalhos globais", async () => {
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [scheduledTask(TASK_ID, "Preparar operação", "2026-08-28")],
    });
    render(<App repository={repository} />);

    const priority = await screen.findByLabelText("Prioridade da tarefa");
    fireEvent.change(priority, { target: { value: "HIGH" } });
    await waitFor(() => { expect(repository.tasks[0]?.priority).toBe("HIGH"); });

    fireEvent.keyDown(priority, { key: "z", ctrlKey: true });
    await waitFor(() => {
      expect(repository.tasks[0]?.priority).toBe("NORMAL");
      expect(priority).toHaveValue("NORMAL");
    });

    fireEvent.keyDown(priority, { key: "Z", ctrlKey: true, shiftKey: true });
    await waitFor(() => {
      expect(repository.tasks[0]?.priority).toBe("HIGH");
      expect(priority).toHaveValue("HIGH");
    });
  });

  it("preserva o desfazer nativo enquanto um campo de texto está sendo editado", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    const priority = await screen.findByLabelText("Prioridade da tarefa");
    fireEvent.change(priority, { target: { value: "HIGH" } });
    await waitFor(() => { expect(repository.tasks[0]?.priority).toBe("HIGH"); });

    const title = screen.getByLabelText("Título da tarefa");
    fireEvent.keyDown(title, { key: "z", ctrlKey: true });
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(repository.tasks[0]?.priority).toBe("HIGH");
  });

  it("salva a edição pendente antes de desmontar a tabela ao trocar de visualização", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Responsável pela tarefa"), {
      target: { value: "Equipe de implantação" },
    });
    fireEvent.click(screen.getByRole("tab", { name: "Kanban" }));

    expect(await screen.findByRole("heading", { name: "Quadro Kanban" })).toBeVisible();
    await waitFor(() => {
      expect(repository.tasks[0]?.assignee).toBe("Equipe de implantação");
    });
  });

  it("serializa salvamentos rápidos e preserva a edição mais recente", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    const persistChanges = repository.applyScheduleChanges.bind(repository);
    let releaseFirstSave!: () => void;
    const firstSaveGate = new Promise<void>((resolve) => { releaseFirstSave = resolve; });
    let saveCount = 0;
    vi.spyOn(repository, "applyScheduleChanges").mockImplementation(async (changes) => {
      saveCount += 1;
      if (saveCount === 1) await firstSaveGate;
      await persistChanges(changes);
    });
    render(<App repository={repository} />);

    const title = await screen.findByLabelText("Título da tarefa");
    fireEvent.change(title, { target: { value: "Primeira edição" } });
    fireEvent.blur(title);
    await waitFor(() => { expect(saveCount).toBe(1); });

    fireEvent.change(title, { target: { value: "Edição definitiva" } });
    fireEvent.blur(title);
    releaseFirstSave();

    await waitFor(() => {
      expect(saveCount).toBe(2);
      expect(repository.tasks[0]?.title).toBe("Edição definitiva");
    });
  });

  it("mantém a edição local e permite tentar novamente após falha", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    const persistChanges = repository.applyScheduleChanges.bind(repository);
    let shouldFail = true;
    vi.spyOn(repository, "applyScheduleChanges").mockImplementation(async (changes) => {
      if (shouldFail) {
        shouldFail = false;
        throw new Error("Falha de escrita simulada.");
      }
      await persistChanges(changes);
    });
    render(<App repository={repository} />);

    const title = await screen.findByLabelText("Título da tarefa");
    fireEvent.change(title, { target: { value: "Edição preservada" } });
    fireEvent.blur(title);

    expect(await screen.findByRole("status", { name: "Erro ao salvar" })).toBeVisible();
    expect(title).toHaveValue("Edição preservada");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.title).toBe("Edição preservada");
      expect(screen.getByRole("status")).toHaveClass("saved");
    });
  });

  it("carrega uma tarefa persistida", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] })} />);

    expect(await screen.findByDisplayValue("Preparar operação")).toBeVisible();
    expect(screen.getByDisplayValue("Não iniciada")).toBeVisible();
  });

  it("mantém os detalhes abertos ao clicar fora e fecha com Escape", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] })} />);

    const detailsButton = await screen.findByRole("button", { name: "Detalhes" });
    expect(detailsButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(detailsButton);

    const code = screen.getByLabelText("Código visual da tarefa");
    const detailsRow = code.closest("tr");
    expect(detailsRow).toHaveClass("task-details-row");
    expect(code.closest("td")).toHaveAttribute("colspan", "16");
    expect(screen.getByLabelText("Ajuda sobre o código visual")).toHaveAttribute(
      "title",
      expect.stringContaining("DEV-01"),
    );
    expect(screen.getByText(/Ele não altera o UUID interno da tarefa/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Detalhes da tarefa" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ocultar detalhes" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("table")).toHaveAccessibleName(/Tarefas do projeto/);

    fireEvent.pointerDown(screen.getByRole("heading", { name: "Tabela de tarefas" }));
    expect(screen.getByLabelText("Código visual da tarefa")).toBeInTheDocument();

    code.focus();
    fireEvent.keyDown(code, { key: "Escape" });
    expect(screen.queryByLabelText("Código visual da tarefa")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Detalhes" })).toHaveFocus();
  });

  it("apresenta os atalhos pelo menu Ajuda e pelo teclado", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    fireEvent.click(screen.getByText("Ajuda"));
    const shortcutsButton = screen.getByRole("button", { name: /Atalhos de teclado/ });
    expect(shortcutsButton).toHaveAttribute("aria-keyshortcuts", "Control+/");
    fireEvent.click(shortcutsButton);
    expect(screen.getByRole("dialog", { name: "Atalhos de teclado" })).toBeVisible();
    expect(screen.getByText("Desfazer a última edição salva de tarefa")).toBeVisible();
    expect(screen.getByText("Refazer a última edição desfeita")).toBeVisible();
    expect(screen.getByText("Fechar menu, diálogo ou detalhes da tarefa")).toBeVisible();
    fireEvent.keyDown(screen.getByRole("button", { name: "Fechar" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Atalhos de teclado" })).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: "/", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Atalhos de teclado" })).toBeVisible();
  });

  it("identifica o projeto atual e fecha o menu superior com Escape ou clique externo", async () => {
    render(<App repository={new MemoryWorkspaceRepository({ projects: [project()] })} />);
    await screen.findByRole("heading", { name: "Tabela de tarefas" });

    expect(screen.getByRole("button", { name: /Projeto Alfa/ })).toHaveAttribute("aria-current", "page");
    const fileSummary = screen.getByText("Arquivo");
    fireEvent.click(fileSummary);
    const fileMenu = fileSummary.closest("details");
    expect(fileMenu).toHaveAttribute("open");

    const importButton = screen.getByRole("button", { name: "Importar pacote" });
    importButton.focus();
    fireEvent.keyDown(importButton, { key: "Escape" });
    expect(fileMenu).not.toHaveAttribute("open");
    expect(fileSummary).toHaveFocus();

    fireEvent.click(fileSummary);
    expect(fileMenu).toHaveAttribute("open");
    fireEvent.pointerDown(screen.getByRole("heading", { name: "Tabela de tarefas" }));
    expect(fileMenu).not.toHaveAttribute("open");
  });

  it("apresenta erros de validação em português sem persistir dados incompletos", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    const startDate = await screen.findByLabelText("Início da tarefa");
    fireEvent.change(startDate, { target: { value: "2026-09-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Início, fim e duração devem ser informados juntos.",
    );
    expect(repository.tasks[0]?.startDate).toBeNull();
  });

  it("reordena tarefas irmãs e persiste as novas posições", async () => {
    const firstTask = task();
    const secondTask: Task = {
      ...task(),
      id: "20000000-0000-4000-8000-000000000002",
      title: "Executar operação",
      position: 1,
    };
    const repository = new MemoryWorkspaceRepository({
      projects: [project()],
      tasks: [firstTask, secondTask],
    });
    render(<App repository={repository} />);

    const moveDown = await screen.findByRole("button", {
      name: "Mover Preparar operação para baixo",
    });
    fireEvent.click(moveDown);

    await waitFor(() => {
      expect(repository.tasks.find(({ id }) => id === firstTask.id)?.position).toBe(1);
      expect(repository.tasks.find(({ id }) => id === secondTask.id)?.position).toBe(0);
    });
    expect(
      screen
        .getAllByLabelText("Título da tarefa")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["Executar operação", "Preparar operação"]);
  });

  it("calcula o fim ao informar início e duração", async () => {
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [task()] });
    render(<App repository={repository} />);

    fireEvent.change(await screen.findByLabelText("Início da tarefa"), {
      target: { value: "2026-08-31" },
    });
    fireEvent.change(screen.getByLabelText("Duração da tarefa"), {
      target: { value: "3" },
    });

    expect(screen.getByLabelText("Fim da tarefa")).toHaveValue("2026-09-02");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(repository.tasks[0]?.startDate).toBe("2026-08-31");
      expect(repository.tasks[0]?.endDate).toBe("2026-09-02");
      expect(repository.tasks[0]?.durationDays).toBe(3);
    });
  });

  it("ignora um ano parcial na data sem derrubar a tabela", async () => {
    const scheduled = scheduledTask(TASK_ID, "Preparar operação", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    const startDate = await screen.findByLabelText("Início da tarefa");
    fireEvent.change(startDate, { target: { value: "0002-08-28" } });

    expect(screen.getByRole("heading", { name: "Tabela de tarefas" })).toBeVisible();
    expect(screen.queryByText("Não foi possível exibir a tabela de tarefas.")).not.toBeInTheDocument();
    expect(repository.tasks[0]?.startDate).toBe("2026-08-28");

    fireEvent.blur(startDate);
    expect(startDate).toHaveValue("2026-08-28");

    fireEvent.change(startDate, { target: { value: "2027-08-30" } });
    expect(startDate).toHaveValue("2027-08-30");
  });

  it("preserva o cronograma enquanto o ano da data ainda está sendo digitado", async () => {
    const scheduled = scheduledTask(TASK_ID, "Preparar operação", "2026-08-28");
    const repository = new MemoryWorkspaceRepository({ projects: [project()], tasks: [scheduled] });
    render(<App repository={repository} />);

    const startDate = await screen.findByLabelText("Início da tarefa");
    const endDate = screen.getByLabelText("Fim da tarefa");
    startDate.focus();

    // Um input date nativo expõe value="" temporariamente durante a digitação
    // segmentada de dd/mm/aaaa no WebView2.
    fireEvent.change(startDate, { target: { value: "" } });

    expect(endDate).toHaveValue("2026-08-28");
    expect(repository.tasks[0]?.startDate).toBe("2026-08-28");

    fireEvent.change(startDate, { target: { value: "2026-10-01" } });
    fireEvent.blur(startDate);

    await waitFor(() => {
      expect(repository.tasks[0]?.startDate).toBe("2026-10-01");
    });
  });
});
