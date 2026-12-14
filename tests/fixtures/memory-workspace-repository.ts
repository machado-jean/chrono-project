import { DEFAULT_CALENDAR_ID, type Calendar } from "../../src/domain/calendars/calendar";
import type { Project } from "../../src/domain/projects/project";
import type {
  BaselineBundle,
  BaselineTask,
  ProjectBaseline,
} from "../../src/domain/planning/baseline";
import type { TaskDependency } from "../../src/domain/scheduling/dependency";
import type { Task } from "../../src/domain/tasks/task";
import type {
  TaskTemplate,
  TaskTemplateBundle,
  TaskTemplateDependency,
  TaskTemplateItem,
} from "../../src/domain/templates/template";
import type {
  BackupResult,
  DuplicationBundle,
  ExportResult,
  ImportPackagePreview,
  ImportResult,
  RestoreResult,
  ScheduleChangeSet,
  WorkspaceRepository,
  WorkspaceSnapshot,
} from "../../src/repositories/workspace-repository";
import type { GanttHistoryState } from "../../src/domain/history/gantt-history";

export const FIXTURE_NOW = "2026-09-01T12:00:00.000Z";
export const defaultCalendar: Calendar = {
  id: DEFAULT_CALENDAR_ID,
  name: "Calendário padrão",
  workingDays: [1, 2, 3, 4, 5],
  exceptions: [],
  isDefault: true,
  createdAt: FIXTURE_NOW,
  updatedAt: FIXTURE_NOW,
};

/**
 * In-memory WorkspaceRepository shared by the application E2E journey and the
 * visual harness. It keeps the workspace in plain arrays and never touches
 * Tauri, SQLite or the filesystem.
 */
export class MemoryWorkspaceRepository implements WorkspaceRepository {
  private readonly ganttHistory = new Map<string, GanttHistoryState>();
  calendars: Calendar[] = [defaultCalendar];
  projects: Project[] = [];
  tasks: Task[] = [];
  dependencies: TaskDependency[] = [];
  baselines: ProjectBaseline[] = [];
  baselineTasks: BaselineTask[] = [];
  templates: TaskTemplate[] = [];
  templateItems: TaskTemplateItem[] = [];
  templateDependencies: TaskTemplateDependency[] = [];
  private exportedSnapshot: WorkspaceSnapshot | null = null;

  load(): Promise<WorkspaceSnapshot> {
    return Promise.resolve(structuredClone({
      calendars: this.calendars,
      projects: this.projects,
      tasks: this.tasks,
      dependencies: this.dependencies,
      baselines: this.baselines,
      baselineTasks: this.baselineTasks,
      templates: this.templates,
      templateItems: this.templateItems,
      templateDependencies: this.templateDependencies,
    }));
  }

  saveCalendar(calendar: Calendar): Promise<void> { this.upsert(this.calendars, calendar); return Promise.resolve(); }
  saveProject(project: Project): Promise<void> { this.upsert(this.projects, project); return Promise.resolve(); }
  saveTask(task: Task): Promise<void> { this.upsert(this.tasks, task); return Promise.resolve(); }
  saveBaseline(bundle: BaselineBundle): Promise<void> {
    this.baselines = [
      ...this.baselines.map((baseline) =>
        baseline.projectId === bundle.baseline.projectId && baseline.isActive
          ? { ...baseline, isActive: false, replacedAt: bundle.baseline.createdAt }
          : baseline,
      ),
      bundle.baseline,
    ];
    this.baselineTasks.push(...bundle.tasks);
    return Promise.resolve();
  }

  deleteProjectBaselines(projectId: string): Promise<void> {
    const removedIds = new Set(this.baselines.filter((item) => item.projectId === projectId).map((item) => item.id));
    this.baselines = this.baselines.filter((item) => item.projectId !== projectId);
    this.baselineTasks = this.baselineTasks.filter((item) => !removedIds.has(item.baselineId));
    return Promise.resolve();
  }

  reorderProjects(projectIds: readonly string[]): Promise<void> {
    projectIds.forEach((id, position) => { const item = this.projects.find((candidate) => candidate.id === id); if (item !== undefined) this.upsert(this.projects, { ...item, position }); });
    return Promise.resolve();
  }

  reorderTasks(taskIds: readonly string[]): Promise<void> {
    taskIds.forEach((id, position) => { const item = this.tasks.find((candidate) => candidate.id === id); if (item !== undefined) this.upsert(this.tasks, { ...item, position }); });
    return Promise.resolve();
  }

  deleteProject(projectId: string): Promise<void> {
    this.projects = this.projects.filter(({ id }) => id !== projectId);
    const taskIds = new Set(this.tasks.filter(({ projectId: id }) => id === projectId).map(({ id }) => id));
    this.tasks = this.tasks.filter(({ id }) => !taskIds.has(id));
    this.dependencies = this.dependencies.filter(({ predecessorId, successorId }) => !taskIds.has(predecessorId) && !taskIds.has(successorId));
    return Promise.resolve();
  }

  async applyScheduleChanges(changes: ScheduleChangeSet): Promise<void> {
    for (const calendar of changes.calendarsToSave) this.upsert(this.calendars, calendar);
    for (const taskId of changes.taskTreeIdsToDelete) await this.deleteTaskTree(taskId);
    this.dependencies = this.dependencies.filter(({ id }) => !changes.dependencyIdsToDelete.includes(id));
    for (const dependency of changes.dependenciesToSave) this.upsert(this.dependencies, dependency);
    for (const task of changes.tasks) this.upsert(this.tasks, task);
  }

  loadGanttHistory(projectId: string): Promise<GanttHistoryState> {
    return Promise.resolve(this.ganttHistory.get(projectId) ?? { undoEntries: [], redoEntries: [] });
  }

  saveGanttHistory(projectId: string, state: GanttHistoryState): Promise<void> {
    this.ganttHistory.set(projectId, state);
    return Promise.resolve();
  }

  deleteTaskTree(taskId: string): Promise<void> {
    const removed = new Set([taskId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const task of this.tasks) {
        if (task.parentId !== null && removed.has(task.parentId) && !removed.has(task.id)) {
          removed.add(task.id); changed = true;
        }
      }
    }
    this.tasks = this.tasks.filter(({ id }) => !removed.has(id));
    this.dependencies = this.dependencies.filter(({ predecessorId, successorId }) => !removed.has(predecessorId) && !removed.has(successorId));
    return Promise.resolve();
  }

  saveDuplicationBundle(bundle: DuplicationBundle): Promise<void> {
    if (bundle.project !== null) this.upsert(this.projects, bundle.project);
    for (const task of bundle.tasks) this.upsert(this.tasks, task);
    for (const dependency of bundle.dependencies) this.upsert(this.dependencies, dependency);
    return Promise.resolve();
  }

  saveTemplateBundle(bundle: TaskTemplateBundle): Promise<void> {
    this.upsert(this.templates, bundle.template);
    this.templateItems = [...this.templateItems.filter(({ templateId }) => templateId !== bundle.template.id), ...bundle.items];
    this.templateDependencies = [...this.templateDependencies.filter(({ templateId }) => templateId !== bundle.template.id), ...bundle.dependencies];
    return Promise.resolve();
  }

  deleteTemplate(templateId: string): Promise<void> {
    this.templates = this.templates.filter(({ id }) => id !== templateId);
    this.templateItems = this.templateItems.filter(({ templateId: id }) => id !== templateId);
    this.templateDependencies = this.templateDependencies.filter(({ templateId: id }) => id !== templateId);
    return Promise.resolve();
  }

  exportProject(): Promise<ExportResult | null> { return Promise.resolve(null); }

  async exportWorkspace(): Promise<ExportResult | null> {
    this.exportedSnapshot = await this.load();
    return { path: "C:\\e2e\\workspace.chronoproject", projectCount: this.projects.length, templateCount: this.templates.length };
  }

  savePdfReport(): Promise<{ readonly path: string } | null> {
    return Promise.resolve({ path: "C:\\e2e\\relatorio.pdf" });
  }

  chooseImportPackage(): Promise<ImportPackagePreview | null> {
    const project = this.exportedSnapshot?.projects[0];
    if (project === undefined || this.exportedSnapshot === null) return Promise.resolve(null);
    return Promise.resolve({
      packagePath: "C:\\e2e\\workspace.chronoproject",
      exportType: "workspace",
      exportedAt: FIXTURE_NOW,
      schemaVersion: 4,
      projects: [{ id: project.id, name: project.name, updatedAt: project.updatedAt, taskCount: this.exportedSnapshot.tasks.length, existsLocally: false, localUpdatedAt: null }],
      templates: [],
    });
  }

  applyImportPackage(): Promise<ImportResult> {
    if (this.exportedSnapshot === null) throw new Error("Nenhum workspace foi exportado.");
    const snapshot = structuredClone(this.exportedSnapshot);
    this.calendars = [...snapshot.calendars]; this.projects = [...snapshot.projects]; this.tasks = [...snapshot.tasks];
    this.dependencies = [...snapshot.dependencies]; this.templates = [...snapshot.templates];
    this.templateItems = [...snapshot.templateItems]; this.templateDependencies = [...snapshot.templateDependencies];
    return Promise.resolve({ backupPath: "C:\\e2e\\backup.sqlite", importedProjectCount: 1, copiedProjectCount: 0, importedTemplateCount: 0 });
  }

  createBackup(): Promise<BackupResult | null> { return Promise.resolve(null); }
  openBackupFolder(): Promise<void> { return Promise.resolve(); }
  chooseRestoreBackup(): Promise<ImportPackagePreview | null> { return Promise.resolve(null); }
  restoreBackup(): Promise<RestoreResult> { return Promise.reject(new Error("Restauração fora desta jornada.")); }

  clearWorkspace(): void {
    this.projects = []; this.tasks = []; this.dependencies = []; this.templates = [];
    this.templateItems = []; this.templateDependencies = [];
  }

  private upsert<T extends { readonly id: string }>(items: T[], item: T): void {
    const index = items.findIndex(({ id }) => id === item.id);
    if (index === -1) items.push(item); else items[index] = item;
  }
}
