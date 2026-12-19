/**
 * @module features/table/task-row-types
 * @area table
 * @summary Props of a Task Table row.
 */
import type { Calendar } from "../../domain/calendars/calendar";
import type { BaselineTask } from "../../domain/planning/baseline";
import type { TaskDependency } from "../../domain/scheduling/dependency";
import type { SchedulingConflict } from "../../domain/scheduling/scheduler";
import type { TaskCriticality } from "../../domain/scheduling/critical-path";
import type { VisibleTask } from "../../domain/tasks/hierarchy";
import type { Task } from "../../domain/tasks/task";
import type { TaskTableProps } from "./task-table-types";

export interface TaskRowProps {
  readonly row: VisibleTask;
  readonly outlineNumber: string;
  readonly outlineNumbers: ReadonlyMap<string, string>;
  readonly tasks: readonly Task[];
  readonly calendars: readonly Calendar[];
  readonly projectCalendarId: string;
  readonly dependencies: readonly TaskDependency[];
  readonly conflicts: readonly SchedulingConflict[];
  readonly baselineTask: BaselineTask | null;
  readonly criticality: TaskCriticality | null;
  readonly showBaselineColumns: boolean;
  readonly todayDate: string;
  readonly selected: boolean;
  readonly expanded: boolean;
  readonly disabled: boolean;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
  readonly onSelect: (selected: boolean) => void;
  readonly onToggleExpanded: () => void;
  readonly onPrepareSubtask: () => void;
  readonly onSave: TaskTableProps["onSave"];
  readonly onMove: (direction: "up" | "down") => void;
  readonly onDelete: () => void;
  readonly onCreateDependencies: TaskTableProps["onCreateDependencies"];
  readonly onSaveDependencies: TaskTableProps["onSaveDependencies"];
  readonly onDeleteDependency: TaskTableProps["onDeleteDependency"];
  readonly onDeleteDependencies: TaskTableProps["onDeleteDependencies"];
  readonly onDuplicate: (includeDescendants: boolean) => void;
  readonly onPrepareTemplate: () => void;
}
