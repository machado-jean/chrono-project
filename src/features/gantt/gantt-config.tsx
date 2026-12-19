/**
 * @module features/gantt/gantt-config
 * @area gantt
 * @summary Gantt constants, scale and column configuration, and pure display helpers.
 */

import type { IApi, IColumnConfig, IScaleConfig } from "@svar-ui/react-gantt";

import type { TaskCriticality } from "../../domain/scheduling/critical-path";

/** Faixa da barra de rolagem horizontal abaixo do gráfico. */
export const GANTT_SCROLLBAR_ROW_HEIGHT = 24;
/** Largura em que o SVAR Gantt passa a exibir um único painel. */
export const GANTT_COMPACT_WIDTH = 650;
export type GanttScale = "DAY" | "WEEK" | "MONTH";
export const GANTT_CELL_HEIGHT = 48;

export interface GanttContextMenuState {
  readonly x: number;
  readonly y: number;
  readonly taskId: string | null;
  readonly dependencyId: string | null;
  readonly addPredecessor: boolean;
}

export interface GanttVirtualScrollState {
  readonly _tasks?: readonly unknown[];
  readonly _chartHeight?: number;
  readonly _scales?: { readonly height?: number };
  readonly cellHeight?: number;
  readonly scrollTop?: number;
}

export function ensureFullVerticalScrollRange(
  shell: HTMLElement,
  api: IApi | null,
  fallbackTaskCount: number,
): void {
  const pseudoRows = shell.querySelector<HTMLElement>(".wx-pseudo-rows");
  if (pseudoRows === null) return;
  const state = api?.getState() as GanttVirtualScrollState | undefined;
  const taskCount = Math.max(state?._tasks?.length ?? 0, fallbackTaskCount);
  const cellHeight = state?.cellHeight ?? GANTT_CELL_HEIGHT;
  const scaleHeight = state?._scales?.height ?? 0;
  const requiredHeight = scaleHeight + taskCount * cellHeight;
  pseudoRows.style.setProperty("min-height", `${String(requiredHeight)}px`, "important");
}

export function calculateVerticalMaximum(
  api: IApi | null,
  fallbackTaskCount: number,
  fallbackViewportHeight: number,
): number {
  const state = api?.getState() as GanttVirtualScrollState | undefined;
  const taskCount = Math.max(state?._tasks?.length ?? 0, fallbackTaskCount);
  const cellHeight = state?.cellHeight ?? GANTT_CELL_HEIGHT;
  const scaleHeight = state?._scales?.height ?? 0;
  const viewportHeight = fallbackViewportHeight > 0
    ? fallbackViewportHeight
    : state?._chartHeight ?? 0;
  return Math.max(0, scaleHeight + taskCount * cellHeight - viewportHeight);
}

export function ganttColumns(english: boolean): IColumnConfig[] {
  return [
  {
    id: "text",
    header: english ? "Task" : "Tarefa",
    width: 270,
    flexgrow: 1,
    resize: false,
    cell: ({ row }) => {
      const title = String(row.text ?? "");
      return <span className="gantt-task-title" title={title}>{title}</span>;
    },
  },
  { id: "start", header: english ? "Start" : "Início", width: 105, resize: false },
  { id: "workDuration", header: english ? "Duration" : "Duração", width: 102, align: "right", resize: false },
  ];
}

export const MONTH_NAMES = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
] as const;

export function scalesFor(scale: GanttScale, english: boolean): { readonly scales: IScaleConfig[]; readonly cellWidth: number } {
  if (scale === "MONTH") {
    return {
      cellWidth: 110,
      scales: [
        { unit: "year", step: 1, format: (date) => String(date.getFullYear()) },
        { unit: "month", step: 1, format: (date) => MONTH_NAMES[date.getMonth()] ?? "" },
      ],
    };
  }
  if (scale === "WEEK") {
    return {
      cellWidth: 82,
      scales: [
        { unit: "month", step: 1, format: (date) => `${MONTH_NAMES[date.getMonth()] ?? ""} ${String(date.getFullYear())}` },
        { unit: "week", step: 1, format: (date) => `${english ? "Wk" : "Sem."} ${String(date.getDate()).padStart(2, "0")}` },
      ],
    };
  }
  return {
    cellWidth: 42,
    scales: [
      { unit: "month", step: 1, format: (date) => `${MONTH_NAMES[date.getMonth()] ?? ""} ${String(date.getFullYear())}` },
      { unit: "day", step: 1, format: (date) => String(date.getDate()).padStart(2, "0") },
    ],
  };
}

export function displayDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day ?? ""}/${month ?? ""}/${year ?? ""}`;
}

export function describeTaskCriticality(criticality: TaskCriticality, english: boolean): string {
  const days = criticality.totalSlackDays;
  const absoluteDays = Math.abs(days);
  const unit = english ? (absoluteDays === 1 ? "working day" : "working days") : (absoluteDays === 1 ? "dia útil" : "dias úteis");
  const slack = days < 0
    ? english ? `${String(absoluteDays)} ${unit} beyond target` : `${String(absoluteDays)} ${unit} além da meta`
    : english ? `${String(days)} ${unit} of float` : `${String(days)} ${unit} de folga`;
  if (criticality.isCritical) return `${english ? "Critical" : "Crítica"} · ${slack}`;
  if (criticality.isNearCritical) return `${english ? "Near critical" : "Quase crítica"} · ${slack}`;
  return slack;
}
