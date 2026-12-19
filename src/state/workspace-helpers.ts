/**
 * @module state/workspace-helpers
 * @area state
 * @summary Pure helpers of useWorkspace: ordering, task replacement and conflict bookkeeping.
 */
import type { Calendar } from "../domain/calendars/calendar";
import type { Project } from "../domain/projects/project";
import type { TaskDependency } from "../domain/scheduling/dependency";
import { rescheduleAffectedTasks, type SchedulingConflict } from "../domain/scheduling/scheduler";
import { validateTask, type Task } from "../domain/tasks/task";
import type { MoveDirection } from "./workspace-types";

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "Ocorreu um erro inesperado.";
}

export function nowUtc(): string {
  return new Date().toISOString();
}

export function nextPosition(items: readonly { readonly position: number }[]): number {
  return items.reduce((highest, item) => Math.max(highest, item.position), -1) + 1;
}

export function orderAfterMove(
  items: readonly { readonly id: string; readonly position: number; readonly createdAt: string }[],
  itemId: string,
  direction: MoveDirection,
): readonly string[] | null {
  const orderedIds = [...items]
    .sort(
      (left, right) =>
        left.position - right.position || left.createdAt.localeCompare(right.createdAt),
    )
    .map(({ id }) => id);
  const currentIndex = orderedIds.indexOf(itemId);
  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= orderedIds.length) return null;

  const currentId = orderedIds[currentIndex];
  const targetId = orderedIds[targetIndex];
  if (currentId === undefined || targetId === undefined) return null;
  orderedIds[currentIndex] = targetId;
  orderedIds[targetIndex] = currentId;
  return orderedIds;
}

export function positionsById(orderedIds: readonly string[]): ReadonlyMap<string, number> {
  return new Map(orderedIds.map((id, position) => [id, position]));
}

export function replaceTasks(
  currentTasks: readonly Task[],
  replacements: readonly Task[],
  removedIds: ReadonlySet<string> = new Set(),
): readonly Task[] {
  const replacementsById = new Map(replacements.map((task) => [task.id, task]));
  const existingIds = new Set(currentTasks.map(({ id }) => id));
  return [
    ...currentTasks
      .filter((task) => !removedIds.has(task.id))
      .map((task) => replacementsById.get(task.id) ?? task),
    ...replacements.filter((task) => !existingIds.has(task.id)),
  ];
}

export function uniqueTasks(tasks: readonly Task[]): readonly Task[] {
  return [...new Map(tasks.map((task) => [task.id, task])).values()];
}

export function stampedScheduledTasks(
  scheduledTasks: readonly Task[],
  taskIds: ReadonlySet<string>,
  updatedAt: string,
): readonly Task[] {
  return scheduledTasks.map((task) =>
    taskIds.has(task.id) ? validateTask({ ...task, updatedAt }) : task,
  );
}

export function projectSchedulingConflicts(
  project: Project,
  projectTasks: readonly Task[],
  projectDependencies: readonly TaskDependency[],
  calendars: readonly Calendar[],
): readonly SchedulingConflict[] {
  return rescheduleAffectedTasks({
    tasks: projectTasks,
    dependencies: projectDependencies,
    calendars,
    projectCalendarId: project.calendarId,
    changedTaskIds: projectTasks.map(({ id }) => id),
  }).conflicts;
}

export function workspaceSchedulingConflicts(
  projects: readonly Project[],
  tasks: readonly Task[],
  dependencies: readonly TaskDependency[],
  calendars: readonly Calendar[],
): readonly SchedulingConflict[] {
  return projects.flatMap((project) =>
    projectSchedulingConflicts(
      project,
      tasks.filter((task) => task.projectId === project.id),
      dependencies.filter((dependency) => dependency.projectId === project.id),
      calendars,
    ),
  );
}

export function replaceProjectConflicts(
  current: readonly SchedulingConflict[],
  projectTaskIds: ReadonlySet<string>,
  next: readonly SchedulingConflict[],
): readonly SchedulingConflict[] {
  return [...current.filter((conflict) => !projectTaskIds.has(conflict.taskId)), ...next];
}
