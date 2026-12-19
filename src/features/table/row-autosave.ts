/**
 * @module features/table/row-autosave
 * @area table
 * @summary Row save states and the validity check of an autosave snapshot.
 */
import type { TaskDependency } from "../../domain/scheduling/dependency";
import { type Task, validateTask } from "../../domain/tasks/task";

export type RowSaveState = "SAVED" | "DIRTY" | "SAVING" | "ERROR";

export interface TaskSaveSnapshot {
  readonly task: Task;
  readonly dependencyUpdates: readonly TaskDependency[];
}

export function autosaveSnapshotIsValid(snapshot: TaskSaveSnapshot): boolean {
  try {
    // Status transitions are finalized by the shared review dialog. Validate
    // the remaining fields with a temporary consistent completion state so
    // the request can reach that dialog instead of being rejected locally.
    validateTask(snapshot.task.status === "COMPLETED"
      ? {
          ...snapshot.task,
          progress: 100,
          completedDate: snapshot.task.completedDate ?? snapshot.task.startDate ?? "2000-01-01",
        }
      : { ...snapshot.task, completedDate: null });
    return snapshot.dependencyUpdates.every(
      (dependency) => Number.isInteger(dependency.lagDays) && dependency.lagDays >= 0,
    );
  } catch {
    return false;
  }
}
