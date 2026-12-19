/**
 * @module features/gantt/GanttInspector
 * @area gantt
 * @summary Gantt side panel with the selected task, its status and exact schedule form.
 */

import type { SyntheticEvent } from "react";

import type { TaskCriticality } from "../../domain/scheduling/critical-path";
import { TASK_STATUSES, type Task, type TaskStatus } from "../../domain/tasks/task";
import { taskOutlineLabel } from "../../domain/tasks/outline-number";
import { useLanguage } from "../../i18n/language";
import { describeTaskCriticality } from "./gantt-config";

interface GanttInspectorProps {
  readonly tasks: readonly Task[];
  readonly outlineNumbers: ReadonlyMap<string, string>;
  readonly selectedTask: Task | null;
  readonly selectTask: (taskId: string | null) => void;
  readonly selectedTaskCriticality: TaskCriticality | null;
  readonly disabled: boolean;
  readonly savingVisualEdit: boolean;
  readonly isSummary: boolean;
  readonly selectedHasPredecessors: boolean;
  readonly startDate: string;
  readonly setStartDate: (value: string) => void;
  readonly durationDays: number;
  readonly setDurationDays: (value: number) => void;
  readonly saveStatus: (status: TaskStatus) => Promise<void>;
  readonly saveSchedule: (event: SyntheticEvent<HTMLFormElement>) => Promise<void>;
}

export function GanttInspector({
  tasks,
  outlineNumbers,
  selectedTask,
  selectTask,
  selectedTaskCriticality,
  disabled,
  savingVisualEdit,
  isSummary,
  selectedHasPredecessors,
  startDate,
  setStartDate,
  durationDays,
  setDurationDays,
  saveStatus,
  saveSchedule,
}: GanttInspectorProps) {
  const { language, statusLabel, t } = useLanguage();
  const english = language === "en";
  return (
    <aside className="gantt-inspector" aria-labelledby="gantt-inspector-title">
      <h3 id="gantt-inspector-title">{t("gantt.inspector")}</h3>
      <label>
        <span>{t("gantt.task")}</span>
        <select
          aria-label={english ? "Selected Gantt task" : "Tarefa selecionada no Gantt"}
          value={selectedTask?.id ?? ""}
          onChange={(event) => { selectTask(event.target.value || null); }}
        >
          <option value="">{t("gantt.selectOnChart")}</option>
          {tasks.map((task) => <option value={task.id} key={task.id}>{taskOutlineLabel(task, outlineNumbers)}</option>)}
        </select>
      </label>
      {selectedTask === null ? (
        <p className="gantt-inspector-empty">{t("gantt.selectHint")}</p>
      ) : (
        <>
          <dl>
            <div className="gantt-status-row">
              <dt>{t("filters.status")}</dt>
              <dd>
                <select
                  aria-label={`${english ? "Status of" : "Status de"} ${selectedTask.title}`}
                  value={selectedTask.status}
                  disabled={disabled || savingVisualEdit}
                  onChange={(event) => { void saveStatus(event.target.value as TaskStatus); }}
                >
                  {TASK_STATUSES.map((status) => (
                    <option value={status} key={status}>{statusLabel(status)}</option>
                  ))}
                </select>
              </dd>
            </div>
            <div><dt>{t("gantt.dates")}</dt><dd>{selectedTask.schedulingMode === "MANUAL" ? (english ? "🔒 Locked" : "🔒 Travadas") : (english ? "🔓 Automatic" : "🔓 Automáticas")}</dd></div>
            <div><dt>{t("gantt.progress")}</dt><dd>{String(selectedTask.progress)}%</dd></div>
            {selectedTaskCriticality === null ? null : (
              <div>
                <dt>{english ? "CPM float" : "Folga CPM"}</dt>
                <dd>{describeTaskCriticality(selectedTaskCriticality, english)}</dd>
              </div>
            )}
          </dl>
          <form className="gantt-schedule-form" onSubmit={(event) => { void saveSchedule(event); }}>
            <label>
              <span>{t("gantt.start")}</span>
              <input
                type="date"
                required
                value={startDate}
                disabled={disabled || isSummary || selectedHasPredecessors}
                onChange={(event) => { setStartDate(event.target.value); }}
              />
            </label>
            <label>
              <span>{t("gantt.duration")}</span>
              <input
                type="number"
                min={1}
                required
                value={durationDays}
                disabled={disabled || isSummary}
                onChange={(event) => { setDurationDays(Number(event.target.value)); }}
              />
            </label>
            {isSummary ? (
              <p className="gantt-summary-note">{english ? "Summary task dates are derived from subtasks." : "Datas de tarefas-resumo são derivadas das subtarefas."}</p>
            ) : selectedTask.schedulingMode === "MANUAL" ? (
              <p className="gantt-summary-note">{english ? "🔒 Locked dates: dragging is disabled. Use exact values here or unlock using the context menu." : "🔒 Datas travadas: o arrasto está bloqueado. Use valores exatos aqui ou destrave pelo menu de contexto."}</p>
            ) : selectedHasPredecessors ? (
              <p className="gantt-summary-note">{english ? "Start date follows predecessors. Moving the bar automatically adjusts FS lag; duration remains editable." : "A data inicial segue as predecessoras. Mover a barra ajusta automaticamente o lag FS; a duração continua editável."}</p>
            ) : (
              <button className="primary-button" type="submit" disabled={disabled}>
                {t("gantt.saveSchedule")}
              </button>
            )}
            {!isSummary && selectedHasPredecessors ? (
              <button className="primary-button" type="submit" disabled={disabled}>{english ? "Save duration" : "Salvar duração"}</button>
            ) : null}
          </form>
        </>
      )}
    </aside>
  );
}
