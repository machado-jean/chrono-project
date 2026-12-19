/**
 * @module state/workspace-types
 * @area state
 * @summary Inputs, history entries and the WorkspaceController contract of useWorkspace.
 */
import type { Calendar } from "../domain/calendars/calendar";
import type { Project } from "../domain/projects/project";
import type { BaselineTask, ProjectBaseline } from "../domain/planning/baseline";
import type { TaskDependency } from "../domain/scheduling/dependency";
import type { SchedulingConflict } from "../domain/scheduling/scheduler";
import type { SchedulingMode, Task } from "../domain/tasks/task";
import type { TaskTemplate, TaskTemplateDependency, TaskTemplateItem } from "../domain/templates/template";
import type { GanttHistoryState } from "../domain/history/gantt-history";

export interface CreateProjectInput {
  readonly name: string;
  readonly description: string | null;
}

export interface CreateTaskInput {
  readonly title: string;
  readonly parentId: string | null;
  readonly parentDependencyPolicy?: "KEEP" | "TRANSFER" | "REMOVE";
}

export interface DependencyInput {
  readonly predecessorId: string;
  readonly successorId: string;
  readonly lagDays: number;
}

export interface CreateDependenciesOptions {
  readonly historyLabel?: string;
}

export interface CreateTemplateInput {
  readonly rootTaskId: string;
  readonly name: string;
  readonly description: string | null;
}

export interface SaveTaskOptions {
  readonly recordHistory?: boolean;
  readonly historyLabel?: string;
}

export interface TaskEditHistoryEntry {
  readonly projectId: string;
  readonly label: string;
  readonly beforeTasks: readonly Task[];
  readonly afterTasks: readonly Task[];
  readonly beforeDependencies: readonly TaskDependency[];
  readonly afterDependencies: readonly TaskDependency[];
}

export interface TaskEditHistoryStacks {
  readonly undoEntries: TaskEditHistoryEntry[];
  readonly redoEntries: TaskEditHistoryEntry[];
}

export type MoveDirection = "up" | "down";

export interface WorkspaceController {
  readonly calendars: readonly Calendar[];
  readonly projects: readonly Project[];
  readonly tasks: readonly Task[];
  readonly dependencies: readonly TaskDependency[];
  readonly baselines: readonly ProjectBaseline[];
  readonly baselineTasks: readonly BaselineTask[];
  readonly templates: readonly TaskTemplate[];
  readonly templateItems: readonly TaskTemplateItem[];
  readonly templateDependencies: readonly TaskTemplateDependency[];
  readonly schedulingConflicts: readonly SchedulingConflict[];
  readonly selectedProjectId: string | null;
  readonly selectedProject: Project | null;
  readonly selectedProjectTasks: readonly Task[];
  readonly selectedProjectDependencies: readonly TaskDependency[];
  readonly selectedProjectBaselines: readonly ProjectBaseline[];
  readonly activeBaseline: ProjectBaseline | null;
  readonly activeBaselineTasks: readonly BaselineTask[];
  readonly isLoading: boolean;
  readonly isSaving: boolean;
  readonly error: string | null;
  readonly selectProject: (projectId: string) => void;
  readonly clearError: () => void;
  readonly reloadWorkspace: () => void;
  readonly createProject: (input: CreateProjectInput) => Promise<Project | null>;
  readonly saveProject: (project: Project) => Promise<boolean>;
  readonly moveProject: (projectId: string, direction: MoveDirection) => Promise<boolean>;
  readonly removeProject: (projectId: string) => Promise<boolean>;
  readonly saveCalendar: (calendar: Calendar) => Promise<boolean>;
  readonly createBaseline: (name: string) => Promise<ProjectBaseline | null>;
  readonly removeProjectBaselines: () => Promise<boolean>;
  readonly createTask: (input: CreateTaskInput) => Promise<Task | null>;
  readonly saveTask: (
    task: Task,
    dependencyUpdates?: readonly TaskDependency[],
    options?: SaveTaskOptions,
  ) => Promise<boolean>;
  readonly canUndoTaskEdit: boolean;
  readonly canRedoTaskEdit: boolean;
  readonly undoTaskEditLabel: string | null;
  readonly redoTaskEditLabel: string | null;
  readonly taskEditHistoryEntries: readonly {
    readonly label: string;
    readonly state: "APPLIED" | "UNDONE";
  }[];
  readonly undoTaskEdit: () => Promise<boolean>;
  readonly redoTaskEdit: () => Promise<boolean>;
  readonly setTasksSchedulingMode: (
    taskIds: readonly string[],
    schedulingMode: SchedulingMode,
  ) => Promise<boolean>;
  readonly loadGanttHistory: (projectId: string) => Promise<GanttHistoryState>;
  readonly saveGanttHistory: (projectId: string, state: GanttHistoryState) => Promise<void>;
  readonly moveTask: (taskId: string, direction: MoveDirection) => Promise<boolean>;
  readonly removeTaskTree: (taskId: string) => Promise<boolean>;
  readonly createDependency: (input: DependencyInput) => Promise<TaskDependency | null>;
  readonly createDependencies: (
    inputs: readonly DependencyInput[],
    options?: CreateDependenciesOptions,
  ) => Promise<readonly TaskDependency[] | null>;
  readonly saveDependency: (dependency: TaskDependency) => Promise<boolean>;
  readonly saveDependencies: (
    dependencies: readonly TaskDependency[],
    historyLabel?: string,
  ) => Promise<boolean>;
  readonly removeDependency: (dependencyId: string) => Promise<boolean>;
  readonly removeDependencies: (
    dependencyIds: readonly string[],
    historyLabel?: string,
  ) => Promise<boolean>;
  readonly duplicateTask: (taskId: string, includeDescendants: boolean) => Promise<Task | null>;
  readonly duplicateProject: (projectId: string) => Promise<Project | null>;
  readonly createTemplate: (input: CreateTemplateInput) => Promise<TaskTemplate | null>;
  readonly applyTemplate: (templateId: string, startDate: string) => Promise<Task | null>;
  readonly removeTemplate: (templateId: string) => Promise<boolean>;
}
