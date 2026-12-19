/**
 * @module features/table/TaskTable
 * @area table
 * @summary Task Table container: hierarchy, selection, filters, scrolling and column layout.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type SyntheticEvent, type WheelEvent } from "react";
import { canTaskHaveChild, flattenVisibleTasks } from "../../domain/tasks/hierarchy";
import { buildTaskOutlineNumbers, taskOutlineLabel } from "../../domain/tasks/outline-number";
import type { Task, SchedulingMode } from "../../domain/tasks/task";
import { measureViewportHeight } from "../views/scroll-layout";
import { ModalDialog } from "../../components/ModalDialog";
import { useLanguage } from "../../i18n/language";
import { TableColumnHeader } from "./TableColumnHeader";
import { TaskRow } from "./TaskRow";
import { DEFAULT_PREDECESSORS_COLUMN_WIDTH, DEFAULT_TASK_COLUMN_WIDTH, MAX_PREDECESSORS_COLUMN_WIDTH, MAX_TASK_COLUMN_WIDTH, MIN_PREDECESSORS_COLUMN_WIDTH, MIN_TASK_COLUMN_WIDTH, PREDECESSORS_COLUMN_WIDTH_STORAGE_KEY, TASK_COLUMN_WIDTH_STORAGE_KEY, clampPredecessorsColumnWidth, clampTaskColumnWidth, initialPredecessorsColumnWidth, initialTaskColumnWidth } from "./column-widths";
import { localTodayDate, millisecondsUntilNextLocalDay } from "./table-dates";
import type { TaskTableProps } from "./task-table-types";

/** Faixa da barra de rolagem horizontal abaixo da área de dados. */
const TABLE_SCROLLBAR_ROW_HEIGHT = 18;
export function TaskTable({
  tasks,
  focusNewTaskRequest = 0,
  visibleTaskIds,
  calendars,
  projectCalendarId,
  dependencies,
  conflicts,
  baselineTasks,
  criticalityByTaskId,
  disabled,
  onCreate,
  onSave,
  onSetSchedulingMode,
  onMove,
  onDelete,
  onCreateDependencies,
  onSaveDependencies,
  onDeleteDependency,
  onDeleteDependencies,
  onDuplicate,
  onCreateTemplate,
}: TaskTableProps) {
  const { language, t } = useLanguage();
  const showBaselineColumns = baselineTasks.length > 0;
  const [newTitle, setNewTitle] = useState("");
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [expandedTaskIds, setExpandedTaskIds] = useState<ReadonlySet<string>>(new Set());
  const [selectedTaskIds, setSelectedTaskIds] = useState<ReadonlySet<string>>(new Set());
  const [templateSource, setTemplateSource] = useState<Task | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [dependencyParentId, setDependencyParentId] = useState<string | null>(null);
  // A parent chosen in the quick form can disappear (deleted, moved, undone); never keep pointing at it.
  const newParentAvailable = newParentId !== null && tasks.some((task) => task.id === newParentId) && canTaskHaveChild(tasks, newParentId);
  const activeParentId = newParentAvailable ? newParentId : null;
  if (newParentId !== null && !newParentAvailable) setNewParentId(null);
  const titleInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusNewTaskRequest > 0) titleInput.current?.focus();
  }, [focusNewTaskRequest]);
  const tableShellRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const horizontalScrollRef = useRef<HTMLDivElement>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const [tableViewportHeight, setTableViewportHeight] = useState(590);
  const [taskColumnWidth, setTaskColumnWidth] = useState(initialTaskColumnWidth);
  const taskColumnResize = useRef<{ readonly pointerId: number; readonly startX: number; readonly startWidth: number } | null>(null);
  const [predecessorsColumnWidth, setPredecessorsColumnWidth] = useState(initialPredecessorsColumnWidth);
  const predecessorsColumnResize = useRef<{ readonly pointerId: number; readonly startX: number; readonly startWidth: number } | null>(null);
  const [todayDate, setTodayDate] = useState(localTodayDate);
  const forcedExpandedIds = useMemo(() => new Set(
    tasks
      .filter(
        (task) =>
          visibleTaskIds?.has(task.id) === true &&
          task.parentId !== null &&
          visibleTaskIds.has(task.parentId),
      )
      .map((task) => task.parentId as string),
  ), [tasks, visibleTaskIds]);
  const effectiveExpandedIds = useMemo(
    () => new Set([...expandedTaskIds, ...forcedExpandedIds]),
    [expandedTaskIds, forcedExpandedIds],
  );
  const visibleTasks = useMemo(
    () => flattenVisibleTasks(tasks, effectiveExpandedIds).filter(
      ({ task }) => visibleTaskIds === undefined || visibleTaskIds.has(task.id),
    ),
    [effectiveExpandedIds, tasks, visibleTaskIds],
  );
  const outlineNumbers = useMemo(() => buildTaskOutlineNumbers(tasks), [tasks]);
  const dependencyTaskIds = useMemo(
    () => new Set(dependencies.flatMap(({ predecessorId, successorId }) => [predecessorId, successorId])),
    [dependencies],
  );
  const summaryIds = useMemo(
    () => new Set(tasks.flatMap((task) => task.parentId === null ? [] : [task.parentId])),
    [tasks],
  );
  const selectedEditableTasks = useMemo(
    () => tasks.filter((task) => selectedTaskIds.has(task.id) && !summaryIds.has(task.id)),
    [selectedTaskIds, summaryIds, tasks],
  );

  useEffect(() => {
    let timeoutId = 0;
    const scheduleNextDay = (): void => {
      timeoutId = window.setTimeout(() => {
        setTodayDate(localTodayDate());
        scheduleNextDay();
      }, millisecondsUntilNextLocalDay());
    };
    const refreshWhenVisible = (): void => {
      if (document.visibilityState === "visible") setTodayDate(localTodayDate());
    };
    scheduleNextDay();
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  const setSelectedSchedulingMode = useCallback(async (mode: SchedulingMode): Promise<void> => {
    if (selectedEditableTasks.length === 0) return;
    await onSetSchedulingMode(selectedEditableTasks.map(({ id }) => id), mode);
  }, [onSetSchedulingMode, selectedEditableTasks]);

  useEffect(() => {
    const toggleSelectedLocks = (event: globalThis.KeyboardEvent): void => {
      if (!event.ctrlKey || !event.shiftKey || event.key.toLocaleLowerCase() !== "l") return;
      const target = event.target;
      if (target instanceof HTMLElement && (
        target.isContentEditable || target.matches("input, textarea, select")
      )) return;
      if (selectedEditableTasks.length === 0) return;
      event.preventDefault();
      const nextMode: SchedulingMode = selectedEditableTasks.every(
        ({ schedulingMode }) => schedulingMode === "MANUAL",
      ) ? "AUTO" : "MANUAL";
      void setSelectedSchedulingMode(nextMode);
    };
    document.addEventListener("keydown", toggleSelectedLocks);
    return () => { document.removeEventListener("keydown", toggleSelectedLocks); };
  }, [selectedEditableTasks, setSelectedSchedulingMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TASK_COLUMN_WIDTH_STORAGE_KEY, String(taskColumnWidth));
    } catch {
      // A preferência é opcional quando o armazenamento do WebView está indisponível.
    }
  }, [taskColumnWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PREDECESSORS_COLUMN_WIDTH_STORAGE_KEY, String(predecessorsColumnWidth));
    } catch {
      // A preferência é opcional quando o armazenamento do WebView está indisponível.
    }
  }, [predecessorsColumnWidth]);

  useEffect(() => {
    const tableScroll = tableScrollRef.current;
    if (tableScroll === null) return;
    const updateWidth = (): void => {
      setTableScrollWidth(Math.max(tableScroll.clientWidth, tableScroll.scrollWidth));
    };
    updateWidth();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateWidth);
    observer?.observe(tableScroll);
    if (tableScroll.firstElementChild instanceof Element) observer?.observe(tableScroll.firstElementChild);
    window.addEventListener("resize", updateWidth);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateWidth);
    };
  }, [predecessorsColumnWidth, showBaselineColumns, taskColumnWidth, tasks.length]);

  useEffect(() => {
    const tableShell = tableShellRef.current;
    if (tableShell === null) return;
    const syncHeight = (): void => {
      // Igual ao Gantt: a altura é do painel de dados; a barra horizontal tem
      // uma faixa própria dentro do mesmo contêiner, sempre visível no rodapé.
      const nextHeight = measureViewportHeight(tableShell, TABLE_SCROLLBAR_ROW_HEIGHT);
      setTableViewportHeight((current) => current === nextHeight ? current : nextHeight);
    };
    const workspace = tableShell.closest<HTMLElement>(".workspace-main");
    syncHeight();
    window.addEventListener("resize", syncHeight);
    workspace?.addEventListener("scroll", syncHeight, { passive: true });
    return () => {
      window.removeEventListener("resize", syncHeight);
      workspace?.removeEventListener("scroll", syncHeight);
    };
  }, [conflicts.length, tasks.length]);

  const handleTaskColumnResizeStart = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    taskColumnResize.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: taskColumnWidth,
    };
  };

  const handleTaskColumnResizeMove = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    const resize = taskColumnResize.current;
    if (resize === null || resize.pointerId !== event.pointerId) return;
    setTaskColumnWidth(clampTaskColumnWidth(resize.startWidth + event.clientX - resize.startX));
  };

  const handleTaskColumnResizeEnd = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    if (taskColumnResize.current?.pointerId !== event.pointerId) return;
    taskColumnResize.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleTaskColumnResizeKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setTaskColumnWidth((current) => clampTaskColumnWidth(current + (event.key === "ArrowRight" ? 16 : -16)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setTaskColumnWidth(MIN_TASK_COLUMN_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      setTaskColumnWidth(MAX_TASK_COLUMN_WIDTH);
    }
  };

  const handlePredecessorsColumnResizeStart = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    predecessorsColumnResize.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: predecessorsColumnWidth,
    };
  };

  const handlePredecessorsColumnResizeMove = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    const resize = predecessorsColumnResize.current;
    if (resize === null || resize.pointerId !== event.pointerId) return;
    setPredecessorsColumnWidth(clampPredecessorsColumnWidth(resize.startWidth + event.clientX - resize.startX));
  };

  const handlePredecessorsColumnResizeEnd = (event: ReactPointerEvent<HTMLSpanElement>): void => {
    if (predecessorsColumnResize.current?.pointerId !== event.pointerId) return;
    predecessorsColumnResize.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handlePredecessorsColumnResizeKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setPredecessorsColumnWidth((current) => clampPredecessorsColumnWidth(current + (event.key === "ArrowRight" ? 16 : -16)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setPredecessorsColumnWidth(MIN_PREDECESSORS_COLUMN_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      setPredecessorsColumnWidth(MAX_PREDECESSORS_COLUMN_WIDTH);
    }
  };

  const handleCreate = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const parentAlreadySummary = activeParentId !== null && tasks.some((task) => task.parentId === activeParentId);
    if (activeParentId !== null && dependencyTaskIds.has(activeParentId) && !parentAlreadySummary) {
      setDependencyParentId(activeParentId);
      return;
    }
    const created = await onCreate({ title: newTitle, parentId: activeParentId });
    if (created !== null) {
      setNewTitle("");
      if (activeParentId !== null) setExpandedTaskIds((current) => new Set([...current, activeParentId]));
      titleInput.current?.focus();
    }
  };

  const createWithDependencyPolicy = async (policy: "KEEP" | "TRANSFER" | "REMOVE"): Promise<void> => {
    if (dependencyParentId === null) return;
    const created = await onCreate({
      title: newTitle,
      parentId: dependencyParentId,
      parentDependencyPolicy: policy,
    });
    if (created !== null) {
      setNewTitle("");
      setExpandedTaskIds((current) => new Set([...current, dependencyParentId]));
      setDependencyParentId(null);
      titleInput.current?.focus();
    }
  };


  const prepareSubtask = (parentId: string): void => {
    setNewParentId(parentId);
    setExpandedTaskIds((current) => new Set([...current, parentId]));
    titleInput.current?.focus();
  };

  const prepareTemplate = (task: Task): void => {
    setTemplateSource(task);
    setTemplateName(task.title);
    setTemplateDescription(task.description ?? "");
  };

  const saveTemplate = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (templateSource === null) return;
    const created = await onCreateTemplate({
      rootTaskId: templateSource.id,
      name: templateName,
      description: templateDescription || null,
    });
    if (created !== null) setTemplateSource(null);
  };

  const handleTableWheel = (event: WheelEvent<HTMLDivElement>): void => {
    const horizontalDelta = event.deltaX !== 0 ? event.deltaX : event.shiftKey ? event.deltaY : 0;
    if (horizontalDelta === 0) return;
    event.preventDefault();
    event.currentTarget.scrollLeft += horizontalDelta;
    if (horizontalScrollRef.current !== null) {
      horizontalScrollRef.current.scrollLeft = event.currentTarget.scrollLeft;
    }
  };

  return (
    <section className="task-section" aria-labelledby="task-table-title">
      <div className="task-toolbar">
        <div className="task-toolbar-heading">
          <h2 id="task-table-title">{t("table.title")}</h2>
          {selectedTaskIds.size === 0 ? <p>{t("table.scheduleHint")}</p> : (
            <div className="bulk-task-actions" role="group" aria-label={language === "en" ? "Selected task actions" : "Ações nas tarefas selecionadas"}>
              <strong>{`${String(selectedTaskIds.size)} ${selectedTaskIds.size === 1 ? t("filters.selected") : t("filters.selectedPlural")}`}</strong>
              <span className="bulk-task-editable">{selectedEditableTasks.length === selectedTaskIds.size ? `${String(selectedEditableTasks.length)} ${language === "en" ? "editable" : `editável${selectedEditableTasks.length === 1 ? "" : "is"}`}` : language === "en" ? `${String(selectedEditableTasks.length)} of ${String(selectedTaskIds.size)} editable` : `${String(selectedEditableTasks.length)} de ${String(selectedTaskIds.size)} editáveis`}</span>
              <button type="button" disabled={disabled || selectedEditableTasks.length === 0} aria-keyshortcuts="Control+Shift+L" onClick={() => { void setSelectedSchedulingMode("MANUAL"); }}>🔒 {language === "en" ? "Lock dates" : "Travar datas"}</button>
              <button type="button" disabled={disabled || selectedEditableTasks.length === 0} onClick={() => { void setSelectedSchedulingMode("AUTO"); }}>🔓 {language === "en" ? "Unlock dates" : "Destravar datas"}</button>
              <button type="button" onClick={() => { setSelectedTaskIds(new Set()); }}>{language === "en" ? "Clear selection" : "Limpar seleção"}</button>
            </div>
          )}
        </div>
        <form className="quick-task-form" onSubmit={(event) => { void handleCreate(event); }}>
          <label className="sr-only" htmlFor="quick-task-title">{t("table.newTaskLabel")}</label><input id="quick-task-title" ref={titleInput} required placeholder={activeParentId === null ? t("table.newTask") : t("table.newSubtask")} value={newTitle} disabled={disabled} onChange={(event) => { setNewTitle(event.target.value); }} />
          <label className="sr-only" htmlFor="quick-task-parent">{t("table.parentTask")}</label><select id="quick-task-parent" value={activeParentId ?? ""} disabled={disabled} onChange={(event) => { setNewParentId(event.target.value || null); }}><option value="">{t("table.noParentTask")}</option>{tasks.filter((task) => canTaskHaveChild(tasks, task.id)).map((task) => <option value={task.id} key={task.id}>{taskOutlineLabel(task, outlineNumbers)}{dependencyTaskIds.has(task.id) ? ` — ${t("table.parentDependenciesReviewed")}` : ""}</option>)}</select>
          <button className="primary-button" type="submit" disabled={disabled}><span className="add-sign" aria-hidden="true">+</span>{t("table.addTask")}</button>
        </form>
      </div>
      {conflicts.length > 0 ? <div className="schedule-conflict-summary" role="status"><strong>{conflicts.length} {language === "en" ? `scheduling conflict${conflicts.length === 1 ? "" : "s"}` : conflicts.length === 1 ? "conflito de agendamento" : "conflitos de agendamento"}</strong><span>{language === "en" ? "Manual tasks were preserved. Open the corresponding row to review the indicated minimum date." : "Tarefas manuais foram preservadas. Abra a linha correspondente para revisar a data mínima indicada."}</span></div> : null}
      <div ref={tableShellRef} className="table-scroll-shell" data-scroll-anchor style={{ "--table-viewport-height": `${String(tableViewportHeight)}px` } as CSSProperties}>
      <div ref={tableScrollRef} className="table-scroll" onScroll={(event) => { if (horizontalScrollRef.current !== null) horizontalScrollRef.current.scrollLeft = event.currentTarget.scrollLeft; }} onWheel={handleTableWheel}>
        <table
          className="task-table"
          style={{
            "--task-column-width": `${String(taskColumnWidth)}px`,
            "--predecessors-column-width": `${String(predecessorsColumnWidth)}px`,
            "--task-table-min-width": `${String((showBaselineColumns ? 2240 : 1900) + taskColumnWidth - DEFAULT_TASK_COLUMN_WIDTH + predecessorsColumnWidth - DEFAULT_PREDECESSORS_COLUMN_WIDTH)}px`,
          } as CSSProperties}
        >
          <caption className="sr-only">{language === "en" ? "Project tasks with schedule, predecessors, and editing actions" : "Tarefas do projeto com cronograma, predecessoras e ações de edição"}</caption>
          <thead>
            <tr>
              <th className="selection-cell"><span className="sr-only">{language === "en" ? "Select" : "Selecionar"}</span></th>
              <TableColumnHeader
                className="task-column"
                label={language === "en" ? "Task" : "Tarefa"}
                help={language === "en" ? "Task name. Numbering shows its position in the project hierarchy. Drag the right edge to adjust width." : "Nome da atividade. A numeração mostra sua posição na hierarquia do projeto. Arraste a borda direita para ajustar a largura."}
                alignTooltip="left"
                resizeHandle={(
                  <span
                    className="table-column-resize-handle"
                    role="separator"
                    aria-label={language === "en" ? "Resize Task column" : "Ajustar largura da coluna Tarefa"}
                    aria-orientation="vertical"
                    aria-valuemin={MIN_TASK_COLUMN_WIDTH}
                    aria-valuemax={MAX_TASK_COLUMN_WIDTH}
                    aria-valuenow={taskColumnWidth}
                    tabIndex={0}
                    title={language === "en" ? "Drag to resize; double click restores the default width" : "Arraste para ajustar; duplo clique restaura a largura padrão"}
                    onDoubleClick={() => { setTaskColumnWidth(DEFAULT_TASK_COLUMN_WIDTH); }}
                    onKeyDown={handleTaskColumnResizeKeyDown}
                    onPointerDown={handleTaskColumnResizeStart}
                    onPointerMove={handleTaskColumnResizeMove}
                    onPointerUp={handleTaskColumnResizeEnd}
                    onPointerCancel={handleTaskColumnResizeEnd}
                  />
                )}
              />
              <TableColumnHeader
                className="predecessors-column"
                label={t("table.predecessors")}
                help={language === "en" ? "Tasks that need to finish before this one starts. Lag defines waiting time in working days. Drag the right edge to adjust width." : "Tarefas que precisam terminar antes desta começar. O intervalo define a espera em dias úteis. Arraste a borda direita para ajustar a largura."}
                resizeHandle={(
                  <span
                    className="table-column-resize-handle"
                    role="separator"
                    aria-label={language === "en" ? "Resize Predecessors column" : "Ajustar largura da coluna Predecessoras"}
                    aria-orientation="vertical"
                    aria-valuemin={MIN_PREDECESSORS_COLUMN_WIDTH}
                    aria-valuemax={MAX_PREDECESSORS_COLUMN_WIDTH}
                    aria-valuenow={predecessorsColumnWidth}
                    tabIndex={0}
                    title={language === "en" ? "Drag to resize; double click restores the default width" : "Arraste para ajustar; duplo clique restaura a largura padrão"}
                    onDoubleClick={() => { setPredecessorsColumnWidth(DEFAULT_PREDECESSORS_COLUMN_WIDTH); }}
                    onKeyDown={handlePredecessorsColumnResizeKeyDown}
                    onPointerDown={handlePredecessorsColumnResizeStart}
                    onPointerMove={handlePredecessorsColumnResizeMove}
                    onPointerUp={handlePredecessorsColumnResizeEnd}
                    onPointerCancel={handlePredecessorsColumnResizeEnd}
                  />
                )}
              />
              <TableColumnHeader className="status-column" label={t("filters.status")} help={language === "en" ? "Current task status, such as not started, in progress, blocked, or completed." : "Situação atual da tarefa, como não iniciada, em andamento, bloqueada ou concluída."} />
              <TableColumnHeader className="priority-column" label={t("filters.priority")} help={language === "en" ? "Relative importance of the task. It does not automatically change dates." : "Importância relativa da tarefa. Não altera automaticamente suas datas."} />
              <TableColumnHeader className="progress-column" label={t("table.progress")} help={language === "en" ? "Task completion percentage, from 0% to 100%." : "Percentual concluído da tarefa, de 0% a 100%."} />
              <TableColumnHeader className="date-column" label={t("table.start")} help={language === "en" ? "Current planned task start date." : "Data atual prevista para começar a tarefa."} />
              <TableColumnHeader className="date-column" label={t("table.end")} help={language === "en" ? "Current planned task finish date." : "Data atual prevista para terminar a tarefa."} />
              <TableColumnHeader className="duration-column" label={t("table.duration")} help={language === "en" ? "Working days between start and finish, including the first day." : "Quantidade de dias úteis entre o início e o fim, incluindo o primeiro dia."} />
              {showBaselineColumns ? (
                <>
                  <TableColumnHeader className="baseline-column" label={language === "en" ? "Planned start" : "Início planejado"} help={language === "en" ? "Start date recorded in the active baseline." : "Data de início guardada no plano de referência ativo."} />
                  <TableColumnHeader className="baseline-column" label={language === "en" ? "Planned finish" : "Fim planejado"} help={language === "en" ? "Finish date recorded in the active baseline." : "Data de término guardada no plano de referência ativo."} />
                  <TableColumnHeader className="variance-column" label={language === "en" ? "Variance" : "Desvio"} help={language === "en" ? "Difference in working days between planned and current finish. A positive value indicates delay." : "Diferença, em dias úteis, entre o fim planejado e o fim atual. Valor positivo indica atraso."} />
                </>
              ) : null}
              <TableColumnHeader className="deadline-column" label={t("table.deadline")} help={language === "en" ? "Desired maximum completion date. It signals risk but does not move the task." : "Data máxima desejada para conclusão. Ela informa risco, mas não movimenta a tarefa."} />
              <TableColumnHeader className="health-column" label={t("table.health")} help={language === "en" ? "Compares deadline with today and predicted finish. An open task becomes overdue after its deadline, even without dates; it is at risk on deadline day, without a predicted finish, or when finish is later than deadline." : "Compara o prazo-limite com hoje e com o fim previsto. Uma tarefa aberta fica atrasada após o prazo, mesmo sem datas; fica em risco no dia do prazo, sem fim previsto ou com fim posterior ao limite."} />
              <TableColumnHeader className="assignee-column" label={t("table.assignee")} help={language === "en" ? "Person or reference responsible for tracking the task." : "Pessoa ou referência responsável por acompanhar a tarefa."} />
              <TableColumnHeader className="tags-column" label="Tags" help={language === "en" ? "Comma-separated keywords used to organize and filter tasks." : "Palavras-chave separadas por vírgulas, usadas para organizar e filtrar tarefas."} />
              <TableColumnHeader className="actions-column" label={t("table.actions")} help={language === "en" ? "Reorder the task or open the menu for details, duplication, and deletion. Changes save automatically." : "Reordene a tarefa ou abra o menu para detalhes, duplicação e exclusão. Alterações são salvas automaticamente."} alignTooltip="right" />
            </tr>
          </thead>
          <tbody>
            {visibleTasks.length === 0 ? <tr><td className="empty-table" colSpan={showBaselineColumns ? 17 : 14}><div className="empty-table-content"><strong>{tasks.length === 0 ? t("table.noTasks") : t("table.noMatchingTasks")}</strong><span>{tasks.length === 0 ? t("table.startHint") : t("table.adjustFilters")}</span>{tasks.length === 0 ? <button className="primary-button" type="button" disabled={disabled} onClick={() => { titleInput.current?.focus(); }}><span className="add-sign" aria-hidden="true">+</span>{t("table.createFirstTask")}</button> : null}</div></td></tr> : visibleTasks.map((row) => {
              const siblings = tasks.filter((task) => task.projectId === row.task.projectId && task.parentId === row.task.parentId).sort((left, right) => left.position - right.position || left.createdAt.localeCompare(right.createdAt));
              const siblingIndex = siblings.findIndex((task) => task.id === row.task.id);
              return <TaskRow key={row.task.id} row={row} outlineNumber={outlineNumbers.get(row.task.id) ?? ""} outlineNumbers={outlineNumbers} tasks={tasks} calendars={calendars} projectCalendarId={projectCalendarId} dependencies={dependencies} conflicts={conflicts} baselineTask={baselineTasks.find((task) => task.taskId === row.task.id) ?? null} criticality={criticalityByTaskId.get(row.task.id) ?? null} showBaselineColumns={showBaselineColumns} todayDate={todayDate} disabled={disabled} selected={selectedTaskIds.has(row.task.id)} expanded={effectiveExpandedIds.has(row.task.id)} canMoveUp={siblingIndex > 0} canMoveDown={siblingIndex >= 0 && siblingIndex < siblings.length - 1} onSelect={(selected) => { setSelectedTaskIds((current) => { const next = new Set(current); if (selected) next.add(row.task.id); else next.delete(row.task.id); return next; }); }} onToggleExpanded={() => { setExpandedTaskIds((current) => { const next = new Set(current); if (next.has(row.task.id)) next.delete(row.task.id); else next.add(row.task.id); return next; }); }} onPrepareSubtask={() => { prepareSubtask(row.task.id); }} onSave={onSave} onMove={(direction) => { void onMove(row.task.id, direction); }} onCreateDependencies={onCreateDependencies} onSaveDependencies={onSaveDependencies} onDeleteDependency={onDeleteDependency} onDeleteDependencies={onDeleteDependencies} onDuplicate={(includeDescendants) => { void onDuplicate(row.task.id, includeDescendants).then((copy) => { if (copy !== null && includeDescendants) setExpandedTaskIds((current) => new Set([...current, copy.id])); }); }} onPrepareTemplate={() => { prepareTemplate(row.task); }} onDelete={() => { if (window.confirm(language === "en" ? `Delete “${row.task.title}” and all its subtasks? You can undo this while the app remains open.` : `Excluir “${row.task.title}” e todas as suas subtarefas? Você poderá desfazer esta operação enquanto o aplicativo permanecer aberto.`)) void onDelete(row.task.id); }} />;
            })}
          </tbody>
        </table>
      </div>
      <div ref={horizontalScrollRef} className="table-horizontal-scrollbar" role="region" aria-label={language === "en" ? "Table horizontal scrolling" : "Rolagem horizontal da tabela"} tabIndex={0} title={language === "en" ? "Scroll horizontally to view every column" : "Role horizontalmente para visualizar todas as colunas"} onScroll={(event) => { if (tableScrollRef.current !== null) tableScrollRef.current.scrollLeft = event.currentTarget.scrollLeft; }}>
        <div style={{ width: `${String(tableScrollWidth)}px` }} />
      </div>
      </div>
      {templateSource === null ? null : (
        <ModalDialog
          className="template-dialog"
          backdropClassName="dialog-backdrop"
          labelledBy="template-dialog-title"
          describedBy="template-dialog-description"
          closeDisabled={disabled}
          onClose={() => { setTemplateSource(null); }}
        >
            <div>
              <h2 id="template-dialog-title">{language === "en" ? "Save tree as template" : "Salvar árvore como template"}</h2>
              <p id="template-dialog-description">“{templateSource.title}” e suas subtarefas ficarão disponíveis em todo o workspace.</p>
            </div>
            <form onSubmit={(event) => { void saveTemplate(event); }}>
              <label>{language === "en" ? "Name" : "Nome"}<input required autoFocus value={templateName} disabled={disabled} onChange={(event) => { setTemplateName(event.target.value); }} /></label>
              <label>{language === "en" ? "Description" : "Descrição"}<textarea rows={3} value={templateDescription} disabled={disabled} onChange={(event) => { setTemplateDescription(event.target.value); }} /></label>
              <div className="dialog-actions">
                <button type="button" disabled={disabled} onClick={() => { setTemplateSource(null); }}>{t("app.cancel")}</button>
                <button className="primary-button" type="submit" disabled={disabled}>{language === "en" ? "Save template" : "Salvar template"}</button>
              </div>
            </form>
        </ModalDialog>
      )}
      {dependencyParentId === null ? null : (
        <ModalDialog className="template-dialog" labelledBy="dependency-parent-title" describedBy="dependency-parent-description" onClose={() => { setDependencyParentId(null); }}>
          <h2 id="dependency-parent-title">{language === "en" ? "Turn into a summary task?" : "Transformar em tarefa-resumo?"}</h2>
          <p id="dependency-parent-description">{language === "en" ? "This task participates in dependencies. When creating the subtask, choose how to handle these relationships." : "Esta tarefa participa de dependências. Ao criar a subtarefa, escolha como tratar essas relações."}</p>
          <div className="dialog-actions">
            <button type="button" onClick={() => { setDependencyParentId(null); }}>{t("app.cancel")}</button>
            <button type="button" onClick={() => { void createWithDependencyPolicy("REMOVE"); }}>{language === "en" ? "Remove dependencies" : "Remover dependências"}</button>
            <button className="primary-button" type="button" onClick={() => { void createWithDependencyPolicy("TRANSFER"); }}>{language === "en" ? "Transfer to new subtask" : "Transferir para a nova subtarefa"}</button>
            {dependencies.some((dependency) => dependency.successorId === dependencyParentId) ? null : (
              <button type="button" onClick={() => { void createWithDependencyPolicy("KEEP"); }}>{language === "en" ? "Keep on new summary" : "Manter no novo resumo"}</button>
            )}
          </div>
        </ModalDialog>
      )}
    </section>
  );
}
