/**
 * @module features/table/column-widths
 * @area table
 * @summary Persisted widths of the Task and Predecessors columns (localStorage keys and limits).
 */

export const TASK_COLUMN_WIDTH_STORAGE_KEY = "chrono-project.task-table.task-column-width";
export const DEFAULT_TASK_COLUMN_WIDTH = 380;
export const MIN_TASK_COLUMN_WIDTH = 300;
export const MAX_TASK_COLUMN_WIDTH = 760;
export const PREDECESSORS_COLUMN_WIDTH_STORAGE_KEY = "chrono-project.task-table.predecessors-column-width";
export const DEFAULT_PREDECESSORS_COLUMN_WIDTH = 240;
export const MIN_PREDECESSORS_COLUMN_WIDTH = 160;
export const MAX_PREDECESSORS_COLUMN_WIDTH = 620;

export function clampTaskColumnWidth(width: number): number {
  return Math.min(MAX_TASK_COLUMN_WIDTH, Math.max(MIN_TASK_COLUMN_WIDTH, Math.round(width)));
}

export function initialTaskColumnWidth(): number {
  try {
    const storedWidth = Number(window.localStorage.getItem(TASK_COLUMN_WIDTH_STORAGE_KEY));
    return Number.isFinite(storedWidth) && storedWidth > 0
      ? clampTaskColumnWidth(storedWidth)
      : DEFAULT_TASK_COLUMN_WIDTH;
  } catch {
    return DEFAULT_TASK_COLUMN_WIDTH;
  }
}

export function clampPredecessorsColumnWidth(width: number): number {
  return Math.min(MAX_PREDECESSORS_COLUMN_WIDTH, Math.max(MIN_PREDECESSORS_COLUMN_WIDTH, Math.round(width)));
}

export function initialPredecessorsColumnWidth(): number {
  try {
    const storedWidth = Number(window.localStorage.getItem(PREDECESSORS_COLUMN_WIDTH_STORAGE_KEY));
    return Number.isFinite(storedWidth) && storedWidth > 0
      ? clampPredecessorsColumnWidth(storedWidth)
      : DEFAULT_PREDECESSORS_COLUMN_WIDTH;
  } catch {
    return DEFAULT_PREDECESSORS_COLUMN_WIDTH;
  }
}
