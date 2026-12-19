/**
 * @module features/table/task-table-types
 * @area table
 * @summary Public props of the Task Table, shared by its row and cell components.
 */
import type { Calendar } from "../../domain/calendars/calendar";
import type { BaselineTask } from "../../domain/planning/baseline";
import type { TaskDependency } from "../../domain/scheduling/dependency";
import type { SchedulingConflict } from "../../domain/scheduling/scheduler";
import type { TaskCriticality } from "../../domain/scheduling/critical-path";
import type { Task, SchedulingMode } from "../../domain/tasks/task";
import type { TaskSaveResult } from "../../domain/tasks/task-save";

export interface TaskTableProps {
  readonly tasks: readonly Task[];
  /** Incrementado para levar o foco ao campo de nova tarefa. */
  readonly focusNewTaskRequest?: number;
  readonly visibleTaskIds?: ReadonlySet<string>;
  readonly calendars: readonly Calendar[];
  readonly projectCalendarId: string;
  readonly dependencies: readonly TaskDependency[];
  readonly conflicts: readonly SchedulingConflict[];
  readonly baselineTasks: readonly BaselineTask[];
  readonly criticalityByTaskId: ReadonlyMap<string, TaskCriticality>;
  readonly disabled: boolean;
  readonly onCreate: (input: { readonly title: string; readonly parentId: string | null; readonly parentDependencyPolicy?: "KEEP" | "TRANSFER" | "REMOVE" }) => Promise<Task | null>;
  readonly onSave: (
    task: Task,
    dependencyUpdates: readonly TaskDependency[],
  ) => Promise<TaskSaveResult>;
  readonly onSetSchedulingMode: (
    taskIds: readonly string[],
    schedulingMode: SchedulingMode,
  ) => Promise<boolean>;
  readonly onMove: (taskId: string, direction: "up" | "down") => Promise<boolean>;
  readonly onDelete: (taskId: string) => Promise<boolean>;
  readonly onCreateDependencies: (inputs: readonly { readonly predecessorId: string; readonly successorId: string; readonly lagDays: number }[]) => Promise<readonly TaskDependency[] | null>;
  readonly onSaveDependencies: (dependencies: readonly TaskDependency[], historyLabel?: string) => Promise<boolean>;
  readonly onDeleteDependency: (dependencyId: string) => Promise<boolean>;
  readonly onDeleteDependencies: (dependencyIds: readonly string[], historyLabel?: string) => Promise<boolean>;
  readonly onDuplicate: (taskId: string, includeDescendants: boolean) => Promise<Task | null>;
  readonly onCreateTemplate: (input: {
    readonly rootTaskId: string;
    readonly name: string;
    readonly description: string | null;
  }) => Promise<unknown>;
}
