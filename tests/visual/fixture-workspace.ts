import { endDateForDuration, nextWorkingDay } from "../../src/domain/calendars/working-calendar";
import type { Project } from "../../src/domain/projects/project";
import type { TaskDependency } from "../../src/domain/scheduling/dependency";
import { recalculateSummaryTasks } from "../../src/domain/scheduling/summary";
import type { SchedulingMode, Task, TaskPriority, TaskStatus } from "../../src/domain/tasks/task";
import {
  FIXTURE_NOW,
  MemoryWorkspaceRepository,
  defaultCalendar,
} from "../fixtures/memory-workspace-repository";

/**
 * Deterministic, fictional workspace for visual regression captures. It covers
 * hierarchy, every status and priority, FS chains with lag, manual tasks, a
 * missed deadline, long titles and tasks with and without assignees.
 */

let sequence = 0;
function nextId(): string {
  sequence += 1;
  return `00000000-0000-4000-8000-${sequence.toString(16).padStart(12, "0")}`;
}

interface LeafSpec {
  readonly key: string;
  readonly title: string;
  readonly duration: number;
  readonly after?: readonly (readonly [string, number])[];
  readonly status?: TaskStatus;
  readonly priority?: TaskPriority;
  readonly progress?: number;
  readonly assignee?: string;
  readonly tags?: readonly string[];
  readonly mode?: SchedulingMode;
  readonly start?: string;
  readonly deadline?: string;
}

interface PhaseSpec {
  readonly title: string;
  readonly children: readonly LeafSpec[];
}

interface ProjectSpec {
  readonly name: string;
  readonly description: string;
  readonly start: string;
  readonly criticalPath: boolean;
  readonly phases: readonly PhaseSpec[];
}

const PROJECTS: readonly ProjectSpec[] = [
  {
    name: "Modernização da subestação Norte",
    description: "Retrofit de proteção e controle com comissionamento por etapas.",
    start: "2026-09-01",
    criticalPath: true,
    phases: [
      {
        title: "Engenharia",
        children: [
          { key: "levantamento", title: "Levantamento de campo e diagramas existentes", duration: 4, status: "COMPLETED", progress: 100, assignee: "Ana Souza", tags: ["campo"] },
          { key: "estudo", title: "Estudo de seletividade", duration: 6, after: [["levantamento", 0]], status: "COMPLETED", progress: 100, priority: "HIGH", assignee: "Bruno Lima" },
          { key: "projeto", title: "Projeto executivo de proteção, controle e supervisão com revisão de interfaces do fornecedor", duration: 8, after: [["estudo", 0]], status: "IN_PROGRESS", progress: 60, priority: "CRITICAL", assignee: "Ana Souza", tags: ["projeto", "revisão"] },
          { key: "aprovacao", title: "Aprovação do cliente", duration: 3, after: [["projeto", 2]], priority: "HIGH", deadline: "2026-09-25" },
        ],
      },
      {
        title: "Suprimentos",
        children: [
          { key: "compra", title: "Compra de relés e painéis", duration: 5, after: [["estudo", 0]], status: "IN_PROGRESS", progress: 40, assignee: "Carla Dias", tags: ["compras"] },
          { key: "fabricacao", title: "Fabricação dos painéis", duration: 15, after: [["compra", 0]], status: "BLOCKED", priority: "CRITICAL", assignee: "Fornecedor" },
          { key: "teste-fabrica", title: "Teste de aceitação em fábrica", duration: 3, after: [["fabricacao", 0]], assignee: "Bruno Lima" },
        ],
      },
      {
        title: "Montagem e comissionamento",
        children: [
          { key: "montagem", title: "Montagem eletromecânica", duration: 10, after: [["teste-fabrica", 0], ["aprovacao", 0]], priority: "HIGH", assignee: "Equipe de campo" },
          { key: "parametrizacao", title: "Parametrização dos IEDs", duration: 4, after: [["montagem", 0]], assignee: "Ana Souza" },
          { key: "comissionamento", title: "Comissionamento e testes funcionais", duration: 6, after: [["parametrizacao", 0]], priority: "CRITICAL" },
          { key: "energizacao", title: "Energização", duration: 1, after: [["comissionamento", 1]], priority: "CRITICAL", tags: ["marco"] },
          { key: "documentacao", title: "Documentação como construído", duration: 5, after: [["comissionamento", 0]], priority: "LOW", mode: "MANUAL", start: "2026-11-23" },
          { key: "treinamento", title: "Treinamento da operação", duration: 2, status: "CANCELLED", priority: "LOW", start: "2026-11-02" },
        ],
      },
    ],
  },
  {
    name: "Lançamento do relatório anual",
    description: "Projeto curto para comparar densidade e estados vazios.",
    start: "2026-09-07",
    criticalPath: false,
    phases: [
      {
        title: "Conteúdo",
        children: [
          { key: "pauta", title: "Definir pauta", duration: 2, status: "COMPLETED", progress: 100, assignee: "Diego Rocha" },
          { key: "redacao", title: "Redação dos capítulos", duration: 7, after: [["pauta", 0]], status: "IN_PROGRESS", progress: 30, assignee: "Diego Rocha" },
          { key: "revisao", title: "Revisão", duration: 3, after: [["redacao", 0]], priority: "HIGH" },
        ],
      },
    ],
  },
];

function buildProject(spec: ProjectSpec, position: number): {
  readonly project: Project;
  readonly tasks: readonly Task[];
  readonly dependencies: readonly TaskDependency[];
} {
  const project: Project = {
    id: nextId(),
    name: spec.name,
    description: spec.description,
    status: "ACTIVE",
    calendarId: defaultCalendar.id,
    position,
    isArchived: false,
    criticalPathEnabled: spec.criticalPath,
    createdAt: FIXTURE_NOW,
    updatedAt: FIXTURE_NOW,
  };
  const tasks: Task[] = [];
  const dependencies: TaskDependency[] = [];
  const leaves = new Map<string, Task>();
  let position_ = 0;

  const base = (title: string, parentId: string | null): Task => ({
    id: nextId(),
    code: null,
    projectId: project.id,
    parentId,
    calendarId: null,
    title,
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
    position: position_++,
    assignee: null,
    tags: [],
    notes: null,
    createdAt: FIXTURE_NOW,
    updatedAt: FIXTURE_NOW,
  });

  for (const phase of spec.phases) {
    const summary = base(phase.title, null);
    tasks.push(summary);
    for (const leaf of phase.children) {
      const predecessors = (leaf.after ?? []).map(([key, lag]) => {
        const predecessor = leaves.get(key);
        if (predecessor?.endDate == null) throw new Error(`Predecessora desconhecida: ${key}`);
        return { predecessor, lag };
      });
      const constraint = predecessors
        .map(({ predecessor, lag }) => {
          let date = predecessor.endDate as string;
          for (let day = 0; day <= lag; day += 1) date = nextWorkingDay(defaultCalendar, date);
          return date;
        })
        .sort()
        .at(-1);
      const startDate = leaf.start ?? constraint ?? spec.start;
      const status = leaf.status ?? "NOT_STARTED";
      const task: Task = {
        ...base(leaf.title, summary.id),
        status,
        priority: leaf.priority ?? "NORMAL",
        progress: leaf.progress ?? 0,
        startDate,
        endDate: endDateForDuration(defaultCalendar, startDate, leaf.duration),
        durationDays: leaf.duration,
        deadlineDate: leaf.deadline ?? null,
        completedDate: status === "COMPLETED" ? endDateForDuration(defaultCalendar, startDate, leaf.duration) : null,
        schedulingMode: leaf.mode ?? "AUTO",
        assignee: leaf.assignee ?? null,
        tags: leaf.tags ?? [],
      };
      tasks.push(task);
      leaves.set(leaf.key, task);
      for (const { predecessor, lag } of predecessors) {
        dependencies.push({
          id: nextId(),
          projectId: project.id,
          predecessorId: predecessor.id,
          successorId: task.id,
          type: "FS",
          lagDays: lag,
          createdAt: FIXTURE_NOW,
          updatedAt: FIXTURE_NOW,
        });
      }
    }
  }

  return { project, tasks: recalculateSummaryTasks(tasks, () => defaultCalendar), dependencies };
}

export function createVisualFixtureRepository(variant: "full" | "empty"): MemoryWorkspaceRepository {
  sequence = 0;
  const repository = new MemoryWorkspaceRepository();
  if (variant === "empty") return repository;
  PROJECTS.forEach((spec, position) => {
    const { project, tasks, dependencies } = buildProject(spec, position);
    repository.projects.push(project);
    repository.tasks.push(...tasks);
    repository.dependencies.push(...dependencies);
  });
  return repository;
}
