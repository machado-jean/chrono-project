/**
 * @module features/table/TaskRow
 * @area table
 * @summary Editable Task Table row with inline fields, autosave and context menu.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from "react";
import { isWorkingDay } from "../../domain/calendars/working-calendar";
import { compareTaskWithBaseline } from "../../domain/planning/baseline";
import { applyScheduleEdit, type ScheduleEdit } from "../../domain/scheduling/schedule-edit";
import { ContextMenu, type ContextMenuItem } from "../../components/ContextMenu";
import { clipboardErrorMessage, copyTextSelection, isEditableTextControl, pasteTextSelection, selectionFromControl, type TextSelection } from "../../components/text-clipboard";
import { canTaskHaveChild, collectTaskTreeIds, MAX_TASK_HIERARCHY_LEVELS } from "../../domain/tasks/hierarchy";
import { taskOutlineLabel, titleWithoutMatchingOutline } from "../../domain/tasks/outline-number";
import { TASK_PRIORITIES, TASK_STATUSES, type Task, type TaskPriority, type TaskStatus } from "../../domain/tasks/task";
import { taskSaveWasCancelled, type TaskSaveResult } from "../../domain/tasks/task-save";
import { useLanguage } from "../../i18n/language";
import { HealthBadge } from "./HealthBadge";
import { PredecessorCell } from "./PredecessorCell";
import { SafeDateInput } from "./SafeDateInput";
import { type RowSaveState, type TaskSaveSnapshot, autosaveSnapshotIsValid } from "./row-autosave";
import type { TaskRowProps } from "./task-row-types";

export function TaskRow({
  row,
  outlineNumber,
  outlineNumbers,
  tasks,
  calendars,
  projectCalendarId,
  dependencies,
  conflicts,
  baselineTask,
  criticality,
  showBaselineColumns,
  todayDate,
  selected,
  expanded,
  disabled,
  canMoveUp,
  canMoveDown,
  onSelect,
  onToggleExpanded,
  onPrepareSubtask,
  onSave,
  onMove,
  onDelete,
  onCreateDependencies,
  onSaveDependencies,
  onDeleteDependency,
  onDeleteDependencies,
  onDuplicate,
  onPrepareTemplate,
}: TaskRowProps) {
  const { language, priorityLabel, statusLabel } = useLanguage();
  const english = language === "en";
  const [draft, setDraft] = useState(row.task);
  const [tagsText, setTagsText] = useState(row.task.tags.join(", "));
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<RowSaveState>("SAVED");
  const [lagDrafts, setLagDrafts] = useState<Readonly<Record<string, number>>>({});
  const [showDetails, setShowDetails] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ readonly x: number; readonly y: number } | null>(null);
  const [textEditContext, setTextEditContext] = useState<TextSelection | null>(null);
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const detailsButtonRef = useRef<HTMLButtonElement>(null);
  const contextMenuButtonRef = useRef<HTMLButtonElement>(null);
  const contextMenuOriginRef = useRef<HTMLElement | null>(null);
  const predecessorSelectRef = useRef<HTMLButtonElement>(null);
  const draftRef = useRef(row.task);
  const tagsTextRef = useRef(row.task.tags.join(", "));
  const lagDraftsRef = useRef<Readonly<Record<string, number>>>({});
  const dependenciesRef = useRef(dependencies);
  const onSaveRef = useRef(onSave);
  const dirtyRef = useRef(false);
  const mountedRef = useRef(true);
  const editRevisionRef = useRef(0);
  const latestQueuedRevisionRef = useRef(0);
  const lastQueuedFingerprintRef = useRef<string | null>(null);
  const saveQueueRef = useRef<Promise<TaskSaveResult>>(Promise.resolve(true));
  const visibleDraft = dirty ? draft : row.task;
  const visibleTagsText = dirty ? tagsText : row.task.tags.join(", ");
  const detailsId = `task-details-${row.task.id}`;
  const codeHelpId = `task-code-help-${row.task.id}`;
  // Estes dados só aparecem no painel Detalhes. Evitar percorrer a árvore inteira
  // para cada linha enquanto ela está apenas sendo exibida ou expandida.
  const invalidParentIds = useMemo(
    () => showDetails ? collectTaskTreeIds(tasks, row.task.id) : new Set<string>(),
    [row.task.id, showDetails, tasks],
  );
  const dependencyTaskIds = showDetails
    ? new Set(dependencies.flatMap(({ predecessorId, successorId }) => [predecessorId, successorId]))
    : new Set<string>();
  const parentOptions = showDetails
    ? tasks.filter(
        (task) => !invalidParentIds.has(task.id) && !dependencyTaskIds.has(task.id) && canTaskHaveChild(tasks, task.id),
      )
    : [];
  const taskCalendar = calendars.find(
    (calendar) => calendar.id === (visibleDraft.calendarId ?? projectCalendarId),
  ) ?? calendars[0];
  const taskConflicts = conflicts.filter((conflict) => conflict.taskId === row.task.id);
  const comparison = taskCalendar === undefined
    ? null
    : compareTaskWithBaseline(visibleDraft, baselineTask, taskCalendar, todayDate);
  const canHaveSubtask = row.depth < MAX_TASK_HIERARCHY_LEVELS - 1;
  const existingPredecessorIds = new Set(
    dependencies
      .filter((dependency) => dependency.successorId === row.task.id)
      .map((dependency) => dependency.predecessorId),
  );
  const canAddPredecessor = tasks.some(
    (candidate) =>
      candidate.id !== row.task.id &&
      !existingPredecessorIds.has(candidate.id),
  );
  const subtaskTitle = canHaveSubtask
    ? (english ? "Create subtask" : "Criar subtarefa")
    : (english ? "Hierarchy has already reached the five-level limit." : "A hierarquia já atingiu o limite de cinco níveis.");
  const dependencyUpdates = dependencies
    .filter((dependency) => dependency.successorId === row.task.id)
    .flatMap((dependency) => {
      const lagDays = lagDrafts[dependency.id];
      return lagDays === undefined || lagDays === dependency.lagDays
        ? []
        : [{ ...dependency, lagDays }];
    });
  const hasUnsavedChanges = dirty || dependencyUpdates.length > 0;
  const manualNonWorkingDate =
    visibleDraft.schedulingMode === "MANUAL" &&
    taskCalendar !== undefined &&
    [visibleDraft.startDate, visibleDraft.endDate].some(
      (date) => date !== null && !isWorkingDay(taskCalendar, date),
    );
  const datesLocked = visibleDraft.schedulingMode === "MANUAL";

  // A layout effect closes the one-frame window where a fast edit could use
  // an older dependency graph before a passive effect had run.
  useLayoutEffect(() => { dependenciesRef.current = dependencies; }, [dependencies]);
  useLayoutEffect(() => { onSaveRef.current = onSave; }, [onSave]);

  const buildSaveSnapshot = useCallback((): TaskSaveSnapshot => {
    const task = {
      ...draftRef.current,
      tags: tagsTextRef.current.split(",").map((tag) => tag.trim()).filter((tag) => tag.length > 0),
    };
    const dependencyUpdates = dependenciesRef.current
      .filter((dependency) => dependency.successorId === row.task.id)
      .flatMap((dependency) => {
        const lagDays = lagDraftsRef.current[dependency.id];
        return lagDays === undefined || lagDays === dependency.lagDays
          ? []
          : [{ ...dependency, lagDays }];
      });
    return { task, dependencyUpdates };
  }, [row.task.id]);

  const queueSave = useCallback((reportInvalid = false): Promise<TaskSaveResult> => {
    if (!dirtyRef.current) return saveQueueRef.current;
    const snapshot = buildSaveSnapshot();
    if (!reportInvalid && !autosaveSnapshotIsValid(snapshot)) return Promise.resolve(false);

    const fingerprint = JSON.stringify(snapshot);
    if (lastQueuedFingerprintRef.current === fingerprint) return saveQueueRef.current;
    lastQueuedFingerprintRef.current = fingerprint;
    const revision = editRevisionRef.current;
    latestQueuedRevisionRef.current = revision;
    if (mountedRef.current) setSaveState("SAVING");

    const operation = async (): Promise<TaskSaveResult> => {
      let saved: TaskSaveResult;
      try {
        saved = await onSaveRef.current(snapshot.task, snapshot.dependencyUpdates);
      } catch {
        saved = false;
      }
      if (saved !== true) lastQueuedFingerprintRef.current = null;
      if (!mountedRef.current || latestQueuedRevisionRef.current !== revision) return saved;
      if (saved === true && editRevisionRef.current === revision) {
        dirtyRef.current = false;
        lagDraftsRef.current = {};
        setDirty(false);
        setLagDrafts({});
        setSaveState("SAVED");
      } else if (taskSaveWasCancelled(saved)) {
        const revertedTask = { ...snapshot.task, status: row.task.status };
        draftRef.current = revertedTask;
        setDraft(revertedTask);
        editRevisionRef.current += 1;
        setSaveState("DIRTY");
      } else if (saved === false) {
        setSaveState("ERROR");
      } else {
        setSaveState("DIRTY");
      }
      return saved;
    };

    saveQueueRef.current = saveQueueRef.current.catch(() => false).then(operation);
    return saveQueueRef.current;
  }, [buildSaveSnapshot, row.task.status]);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => { void queueSave(); }, 700);
    return () => { window.clearTimeout(timer); };
  }, [dirty, draft, lagDrafts, queueSave, tagsText]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (dirtyRef.current) void queueSave();
    };
  }, [queueSave]);

  const closeDetailsOnEscape = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key !== "Escape" || !showDetails) return;
    event.preventDefault();
    event.stopPropagation();
    setShowDetails(false);
    detailsButtonRef.current?.focus();
  };

  const markDirty = (): void => {
    dirtyRef.current = true;
    editRevisionRef.current += 1;
    setDirty(true);
    setSaveState("DIRTY");
  };

  const requestImmediateSave = (): void => {
    window.setTimeout(() => { void queueSave(); }, 0);
  };

  const update = (patch: Partial<Task>, saveImmediately = false): void => {
    const baseDraft = dirtyRef.current ? draftRef.current : row.task;
    const nextDraft = { ...baseDraft, ...patch };
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    markDirty();
    if (saveImmediately) requestImmediateSave();
  };

  const updateSchedule = (edit: ScheduleEdit): void => {
    if (taskCalendar === undefined) return;
    const baseDraft = dirtyRef.current ? draftRef.current : row.task;
    if (edit.field === "durationDays" && edit.value !== null && edit.value < 1) {
      update({ durationDays: edit.value });
      return;
    }
    if (
      edit.field === "endDate" &&
      edit.value !== null &&
      baseDraft.startDate !== null &&
      edit.value < baseDraft.startDate
    ) {
      update({ endDate: edit.value });
      return;
    }
    if (
      edit.field === "startDate" &&
      edit.value !== null &&
      baseDraft.endDate !== null &&
      baseDraft.durationDays === null &&
      edit.value > baseDraft.endDate
    ) {
      update({ startDate: edit.value });
      return;
    }
    const nextDraft = applyScheduleEdit(baseDraft, edit, taskCalendar);
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    markDirty();
    if (edit.field !== "durationDays") requestImmediateSave();
  };

  const updateCalendar = (calendarId: string | null): void => {
    const calendar = calendars.find((candidate) => candidate.id === (calendarId ?? projectCalendarId));
    const baseDraft = dirtyRef.current ? draftRef.current : row.task;
    let nextDraft = { ...baseDraft, calendarId };
    if (calendar !== undefined && baseDraft.startDate !== null && baseDraft.durationDays !== null) {
      nextDraft = applyScheduleEdit(
        nextDraft,
        { field: "durationDays", value: baseDraft.durationDays },
        calendar,
      );
    }
    draftRef.current = nextDraft;
    setDraft(nextDraft);
    markDirty();
    requestImmediateSave();
  };

  const toggleDateLock = (): void => {
    if (row.hasChildren) return;
    update({ schedulingMode: datesLocked ? "AUTO" : "MANUAL" }, true);
  };

  const save = async (): Promise<void> => {
    await queueSave(true);
  };

  const saveOnEditorBlur = (event: FocusEvent<HTMLElement>): void => {
    if (!(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)) return;
    void queueSave();
  };

  const updateLag = (dependencyId: string, lagDays: number): void => {
    const nextLagDrafts = { ...lagDraftsRef.current, [dependencyId]: lagDays };
    lagDraftsRef.current = nextLagDrafts;
    setLagDrafts(nextLagDrafts);
    markDirty();
  };

  const closeContextMenu = useCallback((): void => {
    setContextMenu(null);
    setTextEditContext(null);
  }, []);

  const openContextMenu = (event: MouseEvent<HTMLElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    const target = event.target;
    contextMenuOriginRef.current = target instanceof HTMLElement ? target : event.currentTarget;
    setClipboardError(null);
    const textControl = target instanceof Element ? target.closest("input, textarea") : null;
    if (isEditableTextControl(textControl)) {
      setTextEditContext(selectionFromControl(textControl));
    } else {
      setTextEditContext(null);
    }
    setContextMenu({ x: event.clientX, y: event.clientY });
  };

  const runClipboardAction = (action: () => Promise<void>): void => {
    void action()
      .catch((error: unknown) => { setClipboardError(clipboardErrorMessage(error)); })
      .finally(() => { contextMenuOriginRef.current?.focus(); });
  };

  const hasSelectedText = textEditContext !== null && textEditContext.end > textEditContext.start;

  const contextMenuItems: readonly ContextMenuItem[] = [
    ...(textEditContext === null ? [] : [
      {
        id: "cut-text",
        label: english ? "Cut" : "Recortar",
        disabled: !hasSelectedText || textEditContext.control.disabled || textEditContext.control.readOnly,
        onSelect: () => { runClipboardAction(() => copyTextSelection(textEditContext, true)); },
      },
      {
        id: "copy-text",
        label: english ? "Copy" : "Copiar",
        disabled: !hasSelectedText,
        onSelect: () => { runClipboardAction(() => copyTextSelection(textEditContext, false)); },
      },
      {
        id: "paste-text",
        label: english ? "Paste" : "Colar",
        disabled: textEditContext.control.disabled || textEditContext.control.readOnly,
        onSelect: () => { runClipboardAction(() => pasteTextSelection(textEditContext)); },
      },
      {
        id: "select-all-text",
        label: english ? "Select all" : "Selecionar tudo",
        onSelect: () => {
          textEditContext.control.focus();
          textEditContext.control.select();
        },
      },
    ] satisfies readonly ContextMenuItem[]),
    {
      id: "details",
      label: showDetails ? (english ? "Hide details" : "Ocultar detalhes") : (english ? "Open details" : "Abrir detalhes"),
      separatorBefore: textEditContext !== null,
      onSelect: () => { setShowDetails((visible) => !visible); },
    },
    {
      id: "subtask",
      label: english ? "Add subtask" : "Adicionar subtarefa",
      disabled: disabled || !canHaveSubtask,
      onSelect: onPrepareSubtask,
    },
    {
      id: "predecessor",
      label: english ? "Add predecessor" : "Adicionar predecessora",
      disabled: disabled || row.hasChildren || !canAddPredecessor,
      onSelect: () => { predecessorSelectRef.current?.focus(); },
    },
    {
      id: "date-lock",
      label: datesLocked ? (english ? "Unlock dates" : "Destravar datas") : (english ? "Lock dates" : "Travar datas"),
      disabled: disabled || row.hasChildren,
      onSelect: toggleDateLock,
    },
    {
      id: "duplicate",
      label: english ? "Duplicate task" : "Duplicar tarefa",
      separatorBefore: true,
      disabled,
      onSelect: () => { onDuplicate(false); },
    },
    ...(row.hasChildren ? [{
      id: "duplicate-tree",
      label: english ? "Duplicate task and subtasks" : "Duplicar tarefa e subtarefas",
      disabled,
      onSelect: () => { onDuplicate(true); },
    } satisfies ContextMenuItem] : []),
    {
      id: "template",
      label: english ? "Save as template" : "Salvar como template",
      disabled,
      onSelect: onPrepareTemplate,
    },
    {
      id: "delete",
      label: english ? "Delete task…" : "Excluir tarefa…",
      danger: true,
      separatorBefore: true,
      disabled,
      onSelect: onDelete,
    },
  ];

  return (
    <>
    <tr className={`task-row${hasUnsavedChanges ? " dirty" : ""}${taskConflicts.length > 0 ? " schedule-conflict" : ""}`} onBlur={saveOnEditorBlur} onContextMenu={openContextMenu}>
      <td className="selection-cell"><input type="checkbox" checked={selected} aria-label={`Selecionar ${row.task.title}`} onChange={(event) => { onSelect(event.target.checked); }} /></td>
      <td className="task-title-cell">
        <div className="task-title-line" style={{ paddingLeft: `${String(row.depth * 1.25)}rem` }}>
          {row.hasChildren ? <button className="tree-toggle" type="button" aria-label={expanded ? (english ? "Collapse subtasks" : "Recolher subtarefas") : (english ? "Expand subtasks" : "Expandir subtarefas")} aria-expanded={expanded} onClick={onToggleExpanded}>{expanded ? "▾" : "▸"}</button> : <span className="tree-spacer" />}
          <span className="task-outline-number" aria-label={`${english ? "Outline" : "Estrutura"} ${outlineNumber}`}>{outlineNumber}.</span>
          <input className="cell-input title-input" aria-label={english ? "Task title" : "Título da tarefa"} value={titleWithoutMatchingOutline(visibleDraft.title, outlineNumber)} disabled={disabled} onChange={(event) => { update({ title: event.target.value }); }} />
          {row.hasChildren ? <span className="summary-badge">{english ? "Summary" : "Resumo"}</span> : null}
          {criticality === null ? null : criticality.isCritical ? (
            <span className="criticality-badge critical" title={english ? "Zero float in the network: this task belongs to the path that controls predicted completion" : "Folga zero na rede: esta tarefa pertence ao caminho que controla o término previsto"}>◆ {english ? "Critical" : "Crítica"}</span>
          ) : criticality.isNearCritical ? (
            <span className="criticality-badge near" title={`${String(criticality.totalSlackDays)} dia(s) útil(eis) de folga total`}>◇ +{String(criticality.totalSlackDays)}d</span>
          ) : null}
          <button
            className={`schedule-lock-button${datesLocked ? " locked" : ""}`}
            type="button"
            disabled={disabled || row.hasChildren}
            aria-label={datesLocked ? `${english ? "Unlock dates for" : "Destravar datas de"} ${visibleDraft.title}` : `${english ? "Lock dates for" : "Travar datas de"} ${visibleDraft.title}`}
            aria-pressed={datesLocked}
            title={row.hasChildren ? (english ? "Dates calculated from subtasks" : "Datas calculadas pelas subtarefas") : datesLocked ? (english ? "Locked dates: scheduler and dragging will not move this task" : "Datas travadas: o scheduler e o arrasto não deslocam esta tarefa") : (english ? "Automatic dates: click to lock" : "Datas automáticas: clique para travar")}
            onClick={toggleDateLock}
          >
            <span aria-hidden="true">{datesLocked ? "🔒" : "🔓"}</span>
          </button>
        </div>
        <div className="task-row-links" style={{ paddingLeft: `${String(row.depth * 1.25 + 1.6)}rem` }}>
          <button className="inline-link" type="button" disabled={disabled || !canHaveSubtask} title={subtaskTitle} onClick={onPrepareSubtask}>+ {english ? "Subtask" : "Subtarefa"}</button>
          <button ref={detailsButtonRef} className="inline-link" type="button" aria-expanded={showDetails} aria-controls={detailsId} onKeyDown={closeDetailsOnEscape} onClick={() => { setShowDetails((visible) => !visible); }}>{showDetails ? (english ? "Hide details" : "Ocultar detalhes") : (english ? "Details" : "Detalhes")}</button>
        </div>
        {taskConflicts.map((conflict) => <p className="conflict-message" key={`${conflict.kind}-${conflict.requiredStartDate}`}>{conflict.message}</p>)}
      </td>
      <td><PredecessorCell task={row.task} tasks={tasks} dependencies={dependencies} calendars={calendars} projectCalendarId={projectCalendarId} lagDrafts={lagDrafts} isSummary={row.hasChildren} disabled={disabled} selectRef={predecessorSelectRef} onCreateMany={onCreateDependencies} onSaveMany={onSaveDependencies} onLagChange={updateLag} onDelete={onDeleteDependency} onDeleteMany={onDeleteDependencies} /></td>
      <td><select className="cell-select" aria-label={english ? "Task status" : "Status da tarefa"} value={visibleDraft.status} disabled={disabled} onChange={(event) => { update({ status: event.target.value as TaskStatus }, true); }}>{TASK_STATUSES.map((status) => <option value={status} key={status}>{statusLabel(status)}</option>)}</select></td>
      <td><select className="cell-select" aria-label={english ? "Task priority" : "Prioridade da tarefa"} value={visibleDraft.priority} disabled={disabled} onChange={(event) => { update({ priority: event.target.value as TaskPriority }, true); }}>{TASK_PRIORITIES.map((priority) => <option value={priority} key={priority}>{priorityLabel(priority)}</option>)}</select></td>
      <td><div className="progress-editor"><input className="cell-input number-input" type="number" min={0} max={100} aria-label={english ? "Task progress" : "Progresso da tarefa"} title={visibleDraft.status === "COMPLETED" ? (english ? "Reopen the task to change progress" : "Reabra a atividade para alterar o progresso") : ""} value={visibleDraft.progress} disabled={disabled || visibleDraft.status === "COMPLETED"} onChange={(event) => { update({ progress: Number(event.target.value) }); }} /><span>%</span></div></td>
      <td><SafeDateInput className="cell-input date-input" ariaLabel={english ? "Task start" : "Início da tarefa"} value={visibleDraft.startDate} disabled={disabled || row.hasChildren} title={row.hasChildren ? (english ? "Date calculated from subtasks" : "Data calculada pelas subtarefas") : ""} onCommit={(value) => { updateSchedule({ field: "startDate", value }); }} /></td>
      <td><SafeDateInput className="cell-input date-input" ariaLabel={english ? "Task finish" : "Fim da tarefa"} value={visibleDraft.endDate} disabled={disabled || row.hasChildren} title={row.hasChildren ? (english ? "Date calculated from subtasks" : "Data calculada pelas subtarefas") : ""} onCommit={(value) => { updateSchedule({ field: "endDate", value }); }} /></td>
      <td><input className="cell-input duration-input" type="number" min={1} aria-label={english ? "Task duration" : "Duração da tarefa"} value={visibleDraft.durationDays ?? ""} disabled={disabled || row.hasChildren} title={row.hasChildren ? (english ? "Duration calculated from subtasks" : "Duração calculada pelas subtarefas") : ""} onChange={(event) => { updateSchedule({ field: "durationDays", value: event.target.value === "" ? null : Number(event.target.value) }); }} /></td>
      {showBaselineColumns ? (
        <>
          <td className="baseline-date-cell">{baselineTask?.startDate ?? "—"}</td>
          <td className="baseline-date-cell">{baselineTask?.endDate ?? "—"}</td>
          <td className={`variance-cell${(comparison?.endVarianceDays ?? 0) > 0 ? " delayed" : ""}`}>
            {comparison === null || comparison.endVarianceDays === null
              ? "—"
              : `${comparison.endVarianceDays > 0 ? "+" : ""}${String(comparison.endVarianceDays)}d`}
          </td>
        </>
      ) : null}
      <td><SafeDateInput className="cell-input date-input" ariaLabel={english ? "Task deadline" : "Prazo-limite da tarefa"} value={visibleDraft.deadlineDate} disabled={disabled} onCommit={(value) => { update({ deadlineDate: value }, true); }} /></td>
      <td><HealthBadge health={comparison?.health ?? "NO_DEADLINE"} /></td>
      <td><input className="cell-input" aria-label={english ? "Task assignee" : "Responsável pela tarefa"} value={visibleDraft.assignee ?? ""} disabled={disabled} onChange={(event) => { update({ assignee: event.target.value || null }); }} /></td>
      <td><input className="cell-input tags-input" aria-label={english ? "Task tags" : "Tags da tarefa"} placeholder="tag, tag" value={visibleTagsText} disabled={disabled} onChange={(event) => { tagsTextRef.current = event.target.value; setTagsText(event.target.value); markDirty(); }} /></td>
      <td className="row-actions">
        <div className="row-actions-toolbar">
          <div className="order-buttons row-order-buttons" aria-label={`Ordenação de ${row.task.title}`}><button type="button" disabled={disabled || !canMoveUp} aria-label={`Mover ${row.task.title} para cima`} title="Mover para cima" onClick={() => { onMove("up"); }}>↑</button><button type="button" disabled={disabled || !canMoveDown} aria-label={`Mover ${row.task.title} para baixo`} title="Mover para baixo" onClick={() => { onMove("down"); }}>↓</button></div>
          <button ref={contextMenuButtonRef} className="task-more-button" type="button" aria-label={`${english ? "More actions for" : "Mais ações para"} ${row.task.title}`} aria-haspopup="menu" aria-expanded={contextMenu !== null} disabled={disabled} onClick={(event) => { const bounds = event.currentTarget.getBoundingClientRect(); contextMenuOriginRef.current = event.currentTarget; setTextEditContext(null); setClipboardError(null); setContextMenu({ x: bounds.right, y: bounds.bottom }); }}>⋯</button>
          <span
            className={`save-state-indicator ${saveState.toLocaleLowerCase()}`}
            role="status"
            aria-label={saveState === "SAVING" ? (english ? "Saving change" : "Salvando alteração") : saveState === "ERROR" ? (english ? "Save error" : "Erro ao salvar") : saveState === "DIRTY" ? (english ? "Pending change" : "Alteração pendente") : undefined}
            title={saveState === "SAVING" ? (english ? "Saving change" : "Salvando alteração") : saveState === "ERROR" ? (english ? "Save error" : "Erro ao salvar") : saveState === "DIRTY" ? (english ? "Pending change" : "Alteração pendente") : undefined}
          >{saveState === "SAVING" ? "↻" : saveState === "ERROR" ? "!" : saveState === "DIRTY" ? "•" : ""}</span>
        </div>
        {hasUnsavedChanges
          ? <button className="save-row-button row-terminal-action" type="button" disabled={disabled} onClick={() => { void save(); }}>{english ? "Save" : "Salvar"}</button>
          : <button className="delete-row-button row-terminal-action" type="button" disabled={disabled} onClick={onDelete}>{english ? "Delete" : "Excluir"}</button>}
      </td>
    </tr>
    {showDetails ? (
      <tr className="task-details-row" onBlur={saveOnEditorBlur} onContextMenu={openContextMenu}>
        <td className="selection-cell" />
        <td colSpan={16}>
          <div className="task-details" id={detailsId} style={{ marginLeft: `${String(row.depth * 1.25)}rem` }} onKeyDown={closeDetailsOnEscape}>
            <header className="task-details-header wide-detail">
              <div>
                <h3>{english ? "Task details" : "Detalhes da tarefa"}</h3>
                <span>{outlineNumber}. {visibleDraft.title}</span>
              </div>
              <span className="task-details-close-hint">{english ? "Esc to close" : "Esc para fechar"}</span>
              <button type="button" aria-label={`${english ? "Close details for" : "Fechar detalhes de"} ${visibleDraft.title}`} onClick={() => { setShowDetails(false); detailsButtonRef.current?.focus(); }}>×</button>
            </header>
            <section className="task-detail-group wide-detail" aria-labelledby={`${detailsId}-structure`}>
              <h3 id={`${detailsId}-structure`}>{english ? "Structure and schedule" : "Estrutura e agenda"}</h3>
              <div className="task-detail-fields">
                <label>
                  <span className="detail-label">
                    {english ? "Code" : "Código"}
                    <span className="field-help" tabIndex={0} aria-label={english ? "Help about visual code" : "Ajuda sobre o código visual"} aria-describedby={codeHelpId} title={english ? "Optional visual identifier, such as DEV-01 or 1.2. It does not change the task's internal UUID." : "Identificador visual opcional, como DEV-01 ou 1.2. Ele não altera o UUID interno da tarefa."}>
                      i
                      <span className="field-help-text" id={codeHelpId} role="tooltip">{english ? "Optional visual identifier, such as DEV-01 or 1.2. It does not change the task's internal UUID." : "Identificador visual opcional, como DEV-01 ou 1.2. Ele não altera o UUID interno da tarefa."}</span>
                    </span>
                  </span>
                  <input aria-label={english ? "Task visual code" : "Código visual da tarefa"} disabled={disabled} value={visibleDraft.code ?? ""} onChange={(event) => { update({ code: event.target.value || null }); }} />
                </label>
                <label>{english ? "Parent task" : "Tarefa-pai"}<select disabled={disabled} value={visibleDraft.parentId ?? ""} onChange={(event) => { update({ parentId: event.target.value || null }, true); }}><option value="">{english ? "No parent task" : "Sem tarefa-pai"}</option>{parentOptions.map((task) => <option value={task.id} key={task.id}>{taskOutlineLabel(task, outlineNumbers)}</option>)}</select></label>
                <label>
                  {english ? "Date policy" : "Política das datas"}
                  <button className={`detail-lock-button${datesLocked ? " locked" : ""}`} type="button" disabled={disabled || row.hasChildren} aria-pressed={datesLocked} onClick={toggleDateLock}>
                    <span aria-hidden="true">{datesLocked ? "🔒" : "🔓"}</span>
                    {datesLocked ? (english ? "Locked" : "Travadas") : (english ? "Automatic" : "Automáticas")}
                  </button>
                </label>
                <label>{english ? "Calendar" : "Calendário"}<select disabled={disabled || row.hasChildren} value={visibleDraft.calendarId ?? ""} onChange={(event) => { updateCalendar(event.target.value || null); }}><option value="">{english ? "Project calendar" : "Calendário do projeto"}</option>{calendars.filter((calendar) => calendar.id !== projectCalendarId).map((calendar) => <option value={calendar.id} key={calendar.id}>{calendar.name}</option>)}</select></label>
              </div>
            </section>
            <section className="task-detail-group wide-detail" aria-labelledby={`${detailsId}-content`}>
              <h3 id={`${detailsId}-content`}>{english ? "Content" : "Conteúdo"}</h3>
              <div className="task-detail-text-fields">
                <label>{english ? "Description" : "Descrição"}<textarea disabled={disabled} rows={3} value={visibleDraft.description ?? ""} onChange={(event) => { update({ description: event.target.value || null }); }} /></label>
                <label>{english ? "Notes" : "Observações"}<textarea disabled={disabled} rows={3} value={visibleDraft.notes ?? ""} onChange={(event) => { update({ notes: event.target.value || null }); }} /></label>
              </div>
            </section>
            {manualNonWorkingDate ? <p className="calendar-warning wide-detail">{english ? "The manual task uses a non-working date. The date will be preserved; choose “Every day” if it should automatically include weekends." : "A tarefa manual usa uma data não útil. A data será preservada; escolha “Todos os dias” se ela deve participar automaticamente de fins de semana."}</p> : null}
            <div className="task-reuse-actions wide-detail">
              <div>
                <strong>{english ? "Reuse" : "Reutilização"}</strong>
                <span>{english ? "Copies receive new identities; external relationships are not copied." : "As cópias recebem novas identidades; relações externas não são copiadas."}</span>
              </div>
              <button type="button" disabled={disabled} onClick={() => { onDuplicate(false); }}>{english ? "Duplicate task" : "Duplicar tarefa"}</button>
              {row.hasChildren ? <button type="button" disabled={disabled} onClick={() => { onDuplicate(true); }}>{english ? "Duplicate tree" : "Duplicar árvore"}</button> : null}
              <button type="button" disabled={disabled} onClick={onPrepareTemplate}>{english ? "Save tree as template" : "Salvar árvore como template"}</button>
            </div>
          </div>
        </td>
      </tr>
    ) : null}
    {contextMenu === null ? null : (
      <ContextMenu
        ariaLabel={`${english ? "Actions for" : "Ações de"} ${row.task.title}`}
        heading={row.task.title}
        items={contextMenuItems}
        returnFocusRef={contextMenuOriginRef}
        x={contextMenu.x}
        y={contextMenu.y}
        onClose={closeContextMenu}
      />
    )}
    {clipboardError === null ? null : <div className="clipboard-error-toast" role="alert">{clipboardError}</div>}
    </>
  );
}
