/**
 * @module tests/unit/app/support/app-fixtures
 * @area state
 * @summary Shared fixtures and in-memory repository for the App tests.
 */

import { fireEvent, screen, within } from "@testing-library/react";

import {
  CONTINUOUS_CALENDAR_ID,
  DEFAULT_CALENDAR_ID,
  type Calendar,
} from "../../../../src/domain/calendars/calendar";
import type { Project } from "../../../../src/domain/projects/project";
import type {
  BaselineBundle,
  BaselineTask,
  ProjectBaseline,
} from "../../../../src/domain/planning/baseline";
import type { Task } from "../../../../src/domain/tasks/task";
import type { TaskDependency } from "../../../../src/domain/scheduling/dependency";
import type {
  TaskTemplate,
  TaskTemplateBundle,
  TaskTemplateDependency,
  TaskTemplateItem,
} from "../../../../src/domain/templates/template";
import type {
  BackupResult,
  DuplicationBundle,
  ExportResult,
  ImportPackagePreview,
  ImportResult,
  ImportSelection,
  RestoreResult,
  ScheduleChangeSet,
  WorkspaceRepository,
  WorkspaceSnapshot,
} from "../../../../src/repositories/workspace-repository";
import type { GanttHistoryState } from "../../../../src/domain/history/gantt-history";

export const NOW = "2026-08-27T15:00:00.000Z";
export const PROJECT_ID = "10000000-0000-4000-8000-000000000001";
export const TASK_ID = "20000000-0000-4000-8000-000000000001";
export const SECOND_TASK_ID = "20000000-0000-4000-8000-000000000002";
export const THIRD_TASK_ID = "20000000-0000-4000-8000-000000000003";

export async function addPredecessors(
  successorTitle: string,
  predecessorLabels: readonly string[],
  lagDays = 0,
): Promise<void> {
  const buttons = await screen.findAllByRole("button", {
    name: `Adicionar predecessoras a ${successorTitle}`,
  });
  const openButton = buttons[0];
  if (openButton === undefined) throw new Error("Botão de predecessoras não encontrado.");
  fireEvent.click(openButton);
  const dialog = await screen.findByRole("dialog", { name: "Adicionar predecessoras" });
  for (const label of predecessorLabels) {
    fireEvent.click(within(dialog).getByRole("checkbox", { name: label }));
  }
  if (lagDays !== 0) {
    fireEvent.change(within(dialog).getByLabelText("Intervalo comum (dias úteis)"), {
      target: { value: String(lagDays) },
    });
  }
  fireEvent.click(within(dialog).getByRole("button", {
    name: `Adicionar ${String(predecessorLabels.length)} predecessora${predecessorLabels.length === 1 ? "" : "s"}`,
  }));
}

export const defaultCalendar: Calendar = {
  id: DEFAULT_CALENDAR_ID,
  name: "Calendário padrão",
  workingDays: [1, 2, 3, 4, 5],
  exceptions: [],
  isDefault: true,
  createdAt: NOW,
  updatedAt: NOW,
};

export const continuousCalendar: Calendar = {
  id: CONTINUOUS_CALENDAR_ID,
  name: "Todos os dias",
  workingDays: [1, 2, 3, 4, 5, 6, 7],
  exceptions: [],
  isDefault: false,
  createdAt: NOW,
  updatedAt: NOW,
};

export function project(): Project {
  return {
    id: PROJECT_ID,
    name: "Projeto Alfa",
    description: null,
    status: "ACTIVE",
    calendarId: DEFAULT_CALENDAR_ID,
    position: 0,
    isArchived: false,
    criticalPathEnabled: false,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export function task(): Task {
  return {
    id: TASK_ID,
    code: null,
    projectId: PROJECT_ID,
    parentId: null,
    calendarId: null,
    title: "Preparar operação",
    description: null,
    status: "NOT_STARTED",
    priority: "NORMAL",
    progress: 0,
    startDate: null,
    endDate: null,
    durationDays: null,
    deadlineDate: null,
    completedDate: null,
    schedulingMode: "AUTO",
    position: 0,
    assignee: null,
    tags: [],
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export function scheduledTask(
  id: string,
  title: string,
  startDate: string,
  options: Partial<Task> = {},
): Task {
  return {
    ...task(),
    id,
    title,
    startDate,
    endDate: startDate,
    durationDays: 1,
    ...options,
  };
}

export function dependency(predecessorId: string, successorId: string): TaskDependency {
  return {
    id: "40000000-0000-4000-8000-000000000001",
    projectId: PROJECT_ID,
    predecessorId,
    successorId,
    type: "FS",
    lagDays: 0,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export class MemoryWorkspaceRepository implements WorkspaceRepository {
  readonly calendars: Calendar[];
  readonly projects: Project[];
  readonly tasks: Task[];
  readonly dependencies: TaskDependency[];
  readonly baselines: ProjectBaseline[];
  readonly baselineTasks: BaselineTask[];
  readonly templates: TaskTemplate[];
  readonly templateItems: TaskTemplateItem[];
  readonly templateDependencies: TaskTemplateDependency[];
  readonly appliedScheduleChanges: ScheduleChangeSet[] = [];
  private readonly ganttHistory = new Map<string, GanttHistoryState>();
  importPreview: ImportPackagePreview | null = null;
  restorePreview: ImportPackagePreview | null = null;
  lastImportSelection: ImportSelection | null = null;

  constructor(snapshot: Partial<WorkspaceSnapshot> = {}) {
    this.calendars = [...(snapshot.calendars ?? [defaultCalendar])];
    this.projects = [...(snapshot.projects ?? [])];
    this.tasks = [...(snapshot.tasks ?? [])];
    this.dependencies = [...(snapshot.dependencies ?? [])];
    this.baselines = [...(snapshot.baselines ?? [])];
    this.baselineTasks = [...(snapshot.baselineTasks ?? [])];
    this.templates = [...(snapshot.templates ?? [])];
    this.templateItems = [...(snapshot.templateItems ?? [])];
    this.templateDependencies = [...(snapshot.templateDependencies ?? [])];
  }

  load(): Promise<WorkspaceSnapshot> {
    return Promise.resolve({
      calendars: [...this.calendars],
      projects: [...this.projects],
      tasks: [...this.tasks],
      dependencies: [...this.dependencies],
      baselines: [...this.baselines],
      baselineTasks: [...this.baselineTasks],
      templates: [...this.templates],
      templateItems: [...this.templateItems],
      templateDependencies: [...this.templateDependencies],
    });
  }

  saveCalendar(savedCalendar: Calendar): Promise<void> {
    const index = this.calendars.findIndex((candidate) => candidate.id === savedCalendar.id);
    if (index === -1) this.calendars.push(savedCalendar);
    else this.calendars[index] = savedCalendar;
    return Promise.resolve();
  }

  saveBaseline(bundle: BaselineBundle): Promise<void> {
    this.baselines.forEach((baseline, index) => {
      if (baseline.projectId === bundle.baseline.projectId && baseline.isActive) {
        this.baselines[index] = {
          ...baseline,
          isActive: false,
          replacedAt: bundle.baseline.createdAt,
        };
      }
    });
    this.baselines.push(bundle.baseline);
    this.baselineTasks.push(...bundle.tasks);
    return Promise.resolve();
  }

  deleteProjectBaselines(projectId: string): Promise<void> {
    const removedIds = new Set(this.baselines.filter((item) => item.projectId === projectId).map((item) => item.id));
    for (let index = this.baselines.length - 1; index >= 0; index -= 1) {
      if (this.baselines[index]?.projectId === projectId) this.baselines.splice(index, 1);
    }
    for (let index = this.baselineTasks.length - 1; index >= 0; index -= 1) {
      const task = this.baselineTasks[index];
      if (task !== undefined && removedIds.has(task.baselineId)) this.baselineTasks.splice(index, 1);
    }
    return Promise.resolve();
  }

  saveProject(savedProject: Project): Promise<void> {
    const index = this.projects.findIndex((candidate) => candidate.id === savedProject.id);
    if (index === -1) this.projects.push(savedProject);
    else this.projects[index] = savedProject;
    return Promise.resolve();
  }

  reorderProjects(projectIds: readonly string[]): Promise<void> {
    projectIds.forEach((projectId, position) => {
      const project = this.projects.find((candidate) => candidate.id === projectId);
      if (project === undefined) throw new Error("Projeto não encontrado.");
      this.projects[this.projects.indexOf(project)] = { ...project, position };
    });
    return Promise.resolve();
  }

  deleteProject(projectId: string): Promise<void> {
    const projectIndex = this.projects.findIndex((candidate) => candidate.id === projectId);
    if (projectIndex >= 0) this.projects.splice(projectIndex, 1);
    for (let index = this.tasks.length - 1; index >= 0; index -= 1) {
      if (this.tasks[index]?.projectId === projectId) this.tasks.splice(index, 1);
    }
    return Promise.resolve();
  }

  saveTask(savedTask: Task): Promise<void> {
    const index = this.tasks.findIndex((candidate) => candidate.id === savedTask.id);
    if (index === -1) this.tasks.push(savedTask);
    else this.tasks[index] = savedTask;
    return Promise.resolve();
  }

  reorderTasks(taskIds: readonly string[]): Promise<void> {
    taskIds.forEach((taskId, position) => {
      const task = this.tasks.find((candidate) => candidate.id === taskId);
      if (task === undefined) throw new Error("Tarefa não encontrada.");
      this.tasks[this.tasks.indexOf(task)] = { ...task, position };
    });
    return Promise.resolve();
  }

  async applyScheduleChanges(changes: ScheduleChangeSet): Promise<void> {
    this.appliedScheduleChanges.push(changes);
    for (const calendar of changes.calendarsToSave) await this.saveCalendar(calendar);
    for (const taskId of changes.taskTreeIdsToDelete) await this.deleteTaskTree(taskId);
    for (const dependencyId of changes.dependencyIdsToDelete) {
      const index = this.dependencies.findIndex((dependency) => dependency.id === dependencyId);
      if (index >= 0) this.dependencies.splice(index, 1);
    }
    for (const dependency of changes.dependenciesToSave) {
      const index = this.dependencies.findIndex((candidate) => candidate.id === dependency.id);
      if (index === -1) this.dependencies.push(dependency);
      else this.dependencies[index] = dependency;
    }
    for (const task of changes.tasks) await this.saveTask(task);
  }

  loadGanttHistory(projectId: string): Promise<GanttHistoryState> {
    return Promise.resolve(this.ganttHistory.get(projectId) ?? { undoEntries: [], redoEntries: [] });
  }

  saveGanttHistory(projectId: string, state: GanttHistoryState): Promise<void> {
    this.ganttHistory.set(projectId, state);
    return Promise.resolve();
  }

  deleteTaskTree(taskId: string): Promise<void> {
    const pending = [taskId];
    const removed = new Set<string>();
    while (pending.length > 0) {
      const current = pending.pop();
      if (current === undefined || removed.has(current)) continue;
      removed.add(current);
      pending.push(...this.tasks.filter((candidate) => candidate.parentId === current).map(({ id }) => id));
    }
    for (let index = this.tasks.length - 1; index >= 0; index -= 1) {
      const candidate = this.tasks[index];
      if (candidate !== undefined && removed.has(candidate.id)) this.tasks.splice(index, 1);
    }
    return Promise.resolve();
  }

  async saveDuplicationBundle(bundle: DuplicationBundle): Promise<void> {
    if (bundle.project !== null) await this.saveProject(bundle.project);
    for (const task of bundle.tasks) await this.saveTask(task);
    for (const dependency of bundle.dependencies) {
      const index = this.dependencies.findIndex((candidate) => candidate.id === dependency.id);
      if (index === -1) this.dependencies.push(dependency);
      else this.dependencies[index] = dependency;
    }
  }

  saveTemplateBundle(bundle: TaskTemplateBundle): Promise<void> {
    const templateIndex = this.templates.findIndex(
      (candidate) => candidate.id === bundle.template.id,
    );
    if (templateIndex === -1) this.templates.push(bundle.template);
    else this.templates[templateIndex] = bundle.template;
    for (let index = this.templateItems.length - 1; index >= 0; index -= 1) {
      if (this.templateItems[index]?.templateId === bundle.template.id) {
        this.templateItems.splice(index, 1);
      }
    }
    for (let index = this.templateDependencies.length - 1; index >= 0; index -= 1) {
      if (this.templateDependencies[index]?.templateId === bundle.template.id) {
        this.templateDependencies.splice(index, 1);
      }
    }
    this.templateItems.push(...bundle.items);
    this.templateDependencies.push(...bundle.dependencies);
    return Promise.resolve();
  }

  deleteTemplate(templateId: string): Promise<void> {
    const templateIndex = this.templates.findIndex((candidate) => candidate.id === templateId);
    if (templateIndex >= 0) this.templates.splice(templateIndex, 1);
    for (let index = this.templateItems.length - 1; index >= 0; index -= 1) {
      if (this.templateItems[index]?.templateId === templateId) this.templateItems.splice(index, 1);
    }
    for (let index = this.templateDependencies.length - 1; index >= 0; index -= 1) {
      if (this.templateDependencies[index]?.templateId === templateId) {
        this.templateDependencies.splice(index, 1);
      }
    }
    return Promise.resolve();
  }

  exportProject(): Promise<ExportResult | null> {
    return Promise.resolve({ path: "C:\\exports\\projeto.chronoproject", projectCount: 1, templateCount: 0 });
  }

  exportWorkspace(): Promise<ExportResult | null> {
    return Promise.resolve({ path: "C:\\exports\\workspace.chronoproject", projectCount: this.projects.length, templateCount: this.templates.length });
  }

  savePdfReport(): Promise<{ readonly path: string } | null> {
    return Promise.resolve({ path: "C:\\exports\\relatorio.pdf" });
  }

  chooseImportPackage(): Promise<ImportPackagePreview | null> {
    return Promise.resolve(this.importPreview);
  }

  applyImportPackage(_packagePath: string, selection: ImportSelection): Promise<ImportResult> {
    this.lastImportSelection = selection;
    return Promise.resolve({
      backupPath: "C:\\backups\\antes-importacao.sqlite",
      importedProjectCount: selection.projects.filter(({ mode }) => mode === "REPLACE").length,
      copiedProjectCount: selection.projects.filter(({ mode }) => mode === "COPY").length,
      importedTemplateCount: selection.templateIds.length,
    });
  }

  createBackup(): Promise<BackupResult | null> {
    return Promise.resolve({ path: "C:\\backups\\manual.sqlite" });
  }

  openBackupFolder(): Promise<void> {
    return Promise.resolve();
  }

  chooseRestoreBackup(): Promise<ImportPackagePreview | null> {
    return Promise.resolve(this.restorePreview);
  }

  restoreBackup(): Promise<RestoreResult> {
    return Promise.resolve({ safetyBackupPath: "C:\\backups\\seguranca.sqlite", projectCount: this.projects.length, templateCount: this.templates.length });
  }
}
