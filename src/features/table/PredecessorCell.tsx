/**
 * @module features/table/PredecessorCell
 * @area table
 * @summary Predecessors cell: dependency list, lag editor, batch editing and impact preview.
 */
import { useState, type RefObject } from "react";
import type { Calendar } from "../../domain/calendars/calendar";
import type { TaskDependency } from "../../domain/scheduling/dependency";
import { validateGraph } from "../../domain/scheduling/graph";
import { previewDependencyImpact, previewDependenciesImpact, type DependencyImpactPreview } from "../../domain/scheduling/dependency-impact";
import { flattenVisibleTasks } from "../../domain/tasks/hierarchy";
import { buildTaskOutlineNumbers, taskOutlineLabel } from "../../domain/tasks/outline-number";
import type { Task } from "../../domain/tasks/task";
import { ModalDialog } from "../../components/ModalDialog";
import { useLanguage } from "../../i18n/language";
import { displayDate } from "./table-dates";
import type { TaskTableProps } from "./task-table-types";

interface DependencyLagEditorProps {
  readonly dependency: TaskDependency;
  readonly predecessorTitle: string;
  readonly lagDays: number;
  readonly dirty: boolean;
  readonly disabled: boolean;
  readonly onChange: (lagDays: number) => void;
  readonly onDelete: (dependencyId: string) => Promise<boolean>;
}

function DependencyLagEditor({
  dependency,
  predecessorTitle,
  lagDays,
  dirty,
  disabled,
  onChange,
  onDelete,
}: DependencyLagEditorProps) {
  const { language } = useLanguage();
  return (
    <li className={`dependency-item${dirty ? " dirty" : ""}`}>
      <span title={`${predecessorTitle} · Término para Início`}>{predecessorTitle}</span>
      <label>
        <span className="sr-only">{language === "en" ? "Lag in working days" : "Intervalo em dias úteis"}</span>
        <input
          type="number"
          min={0}
          value={lagDays}
          disabled={disabled}
          aria-label={`${language === "en" ? "Lag after" : "Intervalo após"} ${predecessorTitle}`}
          onChange={(event) => { onChange(Number(event.target.value)); }}
        />
        d
      </label>
      <button className="dependency-remove" type="button" title={language === "en" ? "Remove predecessor" : "Remover predecessora"} aria-label={`${language === "en" ? "Remove predecessor" : "Remover predecessora"} ${predecessorTitle}`} disabled={disabled} onClick={() => { void onDelete(dependency.id); }}>×</button>
    </li>
  );
}

interface PredecessorCellProps {
  readonly task: Task;
  readonly tasks: readonly Task[];
  readonly dependencies: readonly TaskDependency[];
  readonly calendars: readonly Calendar[];
  readonly projectCalendarId: string;
  readonly lagDrafts: Readonly<Record<string, number>>;
  readonly isSummary: boolean;
  readonly disabled: boolean;
  readonly selectRef: RefObject<HTMLButtonElement | null>;
  readonly onCreateMany: TaskTableProps["onCreateDependencies"];
  readonly onSaveMany: TaskTableProps["onSaveDependencies"];
  readonly onLagChange: (dependencyId: string, lagDays: number) => void;
  readonly onDelete: TaskTableProps["onDeleteDependency"];
  readonly onDeleteMany: TaskTableProps["onDeleteDependencies"];
}

export function PredecessorCell({
  task,
  tasks,
  dependencies,
  calendars,
  projectCalendarId,
  lagDrafts,
  isSummary,
  disabled,
  selectRef,
  onCreateMany,
  onSaveMany,
  onLagChange,
  onDelete,
  onDeleteMany,
}: PredecessorCellProps) {
  const { language, t } = useLanguage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [lagDays, setLagDays] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [managedIds, setManagedIds] = useState<ReadonlySet<string>>(new Set());
  const [managedLagDaysById, setManagedLagDaysById] = useState<Readonly<Record<string, number>>>({});
  const [isManaging, setIsManaging] = useState(false);
  const [pendingImpact, setPendingImpact] = useState<{
    readonly action: "REMOVE";
    readonly dependency: TaskDependency;
    readonly preview: DependencyImpactPreview;
  } | null>(null);
  if (isSummary) return <span className="summary-dependency-label">{t("dependency.derivedDates")}</span>;

  const taskById = new Map(tasks.map((candidate) => [candidate.id, candidate]));
  const outlineNumbers = buildTaskOutlineNumbers(tasks);
  const existing = dependencies.filter((dependency) => dependency.successorId === task.id);
  const existingIds = new Set(existing.map((dependency) => dependency.predecessorId));
  // Validar cada candidata percorre o grafo inteiro. Só fazemos esse trabalho quando
  // o seletor/gerenciador está aberto, não para todas as linhas visíveis da Tabela.
  const pickerIsOpen = pickerOpen;
  const hierarchyOrder = pickerIsOpen
    ? flattenVisibleTasks(tasks, new Set(tasks.map(({ id }) => id))).map(({ task }) => task)
    : [];
  const available = pickerIsOpen
    ? hierarchyOrder.filter((candidate) => {
        if (candidate.id === task.id || existingIds.has(candidate.id)) return false;
        const validationDependency: TaskDependency = {
          id: "00000000-0000-4000-8000-000000000099",
          projectId: task.projectId,
          predecessorId: candidate.id,
          successorId: task.id,
          type: "FS",
          lagDays: 0,
          createdAt: task.updatedAt,
          updatedAt: task.updatedAt,
        };
        try {
          validateGraph(tasks, [...dependencies, validationDependency]);
          return true;
        } catch {
          return false;
        }
      })
    : [];
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase("pt-BR");
  const filteredAvailable = available.filter((candidate) => {
    const label = taskOutlineLabel(candidate, outlineNumbers).toLocaleLowerCase("pt-BR");
    return normalizedSearch.length === 0 || label.includes(normalizedSearch);
  });
  const selectedTasks = hierarchyOrder.filter((candidate) => selectedIds.has(candidate.id));
  const previewDependencies = selectedTasks.map((candidate, index): TaskDependency => ({
    id: `00000000-0000-4000-8000-${String(index + 100).padStart(12, "0")}`,
    projectId: task.projectId,
    predecessorId: candidate.id,
    successorId: task.id,
    type: "FS",
    lagDays,
    createdAt: task.updatedAt,
    updatedAt: task.updatedAt,
  }));
  const batchPreview = !pickerOpen || previewDependencies.length === 0 ? null : previewDependenciesImpact({
    tasks,
    dependencies,
    calendars,
    projectCalendarId,
    dependenciesToChange: previewDependencies,
    action: "ADD",
  });
  const managedDependencies = existing.filter(({ id }) => managedIds.has(id));
  const removalPreview = !managerOpen || managedDependencies.length === 0 ? null : previewDependenciesImpact({
    tasks,
    dependencies,
    calendars,
    projectCalendarId,
    dependenciesToChange: managedDependencies,
    action: "REMOVE",
  });

  const commitAddDependencies = async (): Promise<void> => {
    if (selectedTasks.length === 0) return;
    setIsAdding(true);
    setAddError(null);
    try {
      const created = await onCreateMany(selectedTasks.map(({ id }) => ({
        predecessorId: id,
        successorId: task.id,
        lagDays,
      })));
      if (created === null || created.length !== selectedTasks.length) {
        setAddError(language === "en" ? "Unable to add predecessors. Review the selected relationships." : "Não foi possível adicionar as predecessoras. Verifique as relações selecionadas.");
        return;
      }
      setSelectedIds(new Set());
      setSearchQuery("");
      setLagDays(0);
      setPickerOpen(false);
    } catch (error) {
      setAddError(error instanceof Error
        ? error.message
        : language === "en" ? "Unable to add this predecessor." : "Não foi possível adicionar esta predecessora.");
    } finally {
      setIsAdding(false);
    }
  };

  const deleteDependency = async (dependency: TaskDependency): Promise<void> => {
    const predecessorIsSummary = tasks.some(
      (candidate) => candidate.parentId === dependency.predecessorId,
    );
    if (!predecessorIsSummary) {
      await onDelete(dependency.id);
      return;
    }
    setPendingImpact({
      action: "REMOVE",
      dependency,
      preview: previewDependencyImpact({
        tasks, dependencies, calendars, projectCalendarId, dependency, action: "REMOVE",
      }),
    });
  };

  const confirmImpact = async (): Promise<void> => {
    const pending = pendingImpact;
    if (pending === null) return;
    setPendingImpact(null);
    await onDelete(pending.dependency.id);
  };

  const applyManagedLag = async (): Promise<void> => {
    if (managedDependencies.length === 0) return;
    setIsManaging(true);
    setAddError(null);
    try {
      const saved = await onSaveMany(
        managedDependencies.map((dependency) => ({
          ...dependency,
          lagDays: managedLagDaysById[dependency.id] ?? dependency.lagDays,
        })),
        language === "en"
          ? `${String(managedDependencies.length)} predecessor interval${managedDependencies.length === 1 ? "" : "s"} updated on ${taskOutlineLabel(task, outlineNumbers)}`
          : `${String(managedDependencies.length)} intervalo${managedDependencies.length === 1 ? "" : "s"} de predecessoras atualizado${managedDependencies.length === 1 ? "" : "s"} em ${taskOutlineLabel(task, outlineNumbers)}`,
      );
      if (!saved) throw new Error(language === "en" ? "Unable to update selected predecessors." : "Não foi possível atualizar as predecessoras selecionadas.");
      setManagedIds(new Set());
      setManagerOpen(false);
    } catch (error) {
      setAddError(language === "en" ? "Unable to update predecessors." : error instanceof Error ? error.message : "Não foi possível atualizar as predecessoras.");
    } finally {
      setIsManaging(false);
    }
  };

  const removeManagedDependencies = async (): Promise<void> => {
    if (managedDependencies.length === 0) return;
    setIsManaging(true);
    setAddError(null);
    try {
      const removed = await onDeleteMany(
        managedDependencies.map(({ id }) => id),
        language === "en"
          ? `${String(managedDependencies.length)} predecessor${managedDependencies.length === 1 ? "" : "s"} removed from ${taskOutlineLabel(task, outlineNumbers)}`
          : `${String(managedDependencies.length)} predecessora${managedDependencies.length === 1 ? "" : "s"} removida${managedDependencies.length === 1 ? "" : "s"} de ${taskOutlineLabel(task, outlineNumbers)}`,
      );
      if (!removed) throw new Error(language === "en" ? "Unable to remove selected predecessors." : "Não foi possível remover as predecessoras selecionadas.");
      setManagedIds(new Set());
      setManagerOpen(false);
    } catch (error) {
      setAddError(language === "en" ? "Unable to remove predecessors." : error instanceof Error ? error.message : "Não foi possível remover as predecessoras.");
    } finally {
      setIsManaging(false);
    }
  };

  return (
    <div className="predecessor-cell">
      {existing.length === 0 ? <span className="muted-text">{t("dependency.none")}</span> : (
        <ul>
          {existing.map((dependency) => (
            <DependencyLagEditor
              key={`${dependency.id}-${dependency.updatedAt}`}
              dependency={dependency}
              predecessorTitle={
                taskById.has(dependency.predecessorId)
                  ? taskOutlineLabel(taskById.get(dependency.predecessorId) as Task, outlineNumbers)
                  : t("dependency.removedTask")
              }
              lagDays={lagDrafts[dependency.id] ?? dependency.lagDays}
              dirty={(lagDrafts[dependency.id] ?? dependency.lagDays) !== dependency.lagDays}
              disabled={disabled}
              onChange={(lagDays) => { onLagChange(dependency.id, lagDays); }}
              onDelete={async () => { await deleteDependency(dependency); return true; }}
            />
          ))}
        </ul>
      )}
      <div className="dependency-add">
        <button ref={selectRef} className="dependency-picker-button" type="button" aria-label={`${t("dependency.addTo")} ${task.title}`} disabled={disabled || isAdding} onClick={() => { setPickerOpen(true); setAddError(null); }}>{t("table.add")}…</button>
        <button className="dependency-add-button" type="button" aria-label={`${t("dependency.addTo")} ${task.title}`} title={t("dependency.add")} disabled={disabled || isAdding} onClick={() => { setPickerOpen(true); setAddError(null); }}>+</button>
        {existing.length < 2 ? null : <button className="dependency-manage-button" type="button" disabled={disabled} onClick={() => {
          setManagedIds(new Set());
          setManagedLagDaysById(Object.fromEntries(existing.map((dependency) => [dependency.id, dependency.lagDays])));
          setManagerOpen(true);
          setAddError(null);
        }}>{t("dependency.manage")}</button>}
      </div>
      {addError === null ? null : <p className="dependency-add-error" role="alert">{addError}</p>}
      {pickerOpen ? (
        <ModalDialog
          className="template-dialog dependency-picker-dialog"
          labelledBy="dependency-picker-title"
          describedBy="dependency-picker-description"
          closeDisabled={isAdding}
          onClose={() => { if (!isAdding) setPickerOpen(false); }}
        >
          <div>
            <h2 id="dependency-picker-title">{t("dependency.add")}</h2>
            <p id="dependency-picker-description">{language === "en" ? "Search for and select one or more tasks for" : "Pesquise e selecione uma ou várias tarefas para"} {taskOutlineLabel(task, outlineNumbers)}.</p>
          </div>
          <label className="dependency-picker-search">
            <span>{t("dependency.search")}</span>
            <input autoFocus type="search" value={searchQuery} placeholder={language === "en" ? "E.g. 1.2.1.3 or Command" : "Ex.: 1.2.1.3 ou Comando"} onChange={(event) => { setSearchQuery(event.target.value); }} />
          </label>
          {existing.length === 0 ? null : (
            <div className="dependency-picker-existing">
              <strong>{t("dependency.alreadyAdded")}</strong>
              {existing.map((dependency) => (
                <span key={dependency.id}>✓ {taskById.has(dependency.predecessorId) ? taskOutlineLabel(taskById.get(dependency.predecessorId) as Task, outlineNumbers) : t("dependency.removedTask")}</span>
              ))}
            </div>
          )}
          <fieldset className="dependency-picker-options">
            <legend>{t("dependency.available")}</legend>
            {filteredAvailable.length === 0 ? <p>{t("dependency.noValidTask")}</p> : filteredAvailable.map((candidate) => {
              const summary = tasks.some(({ parentId }) => parentId === candidate.id);
              return (
                <label key={candidate.id}>
                  <input type="checkbox" checked={selectedIds.has(candidate.id)} onChange={(event) => {
                    setSelectedIds((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(candidate.id); else next.delete(candidate.id);
                      return next;
                    });
                  }} />
                  <span>{taskOutlineLabel(candidate, outlineNumbers)}</span>
                  {summary ? <small>{language === "en" ? "Summary" : "Resumo"}</small> : null}
                </label>
              );
            })}
          </fieldset>
          <label className="dependency-picker-lag">
            <span>{t("dependency.commonLag")}</span>
            <input type="number" min={0} value={lagDays} disabled={selectedIds.size === 0} onChange={(event) => { setLagDays(Number(event.target.value)); }} />
          </label>
          <section className="dependency-picker-preview" aria-live="polite">
            <strong>{t("dependency.preview")}</strong>
            {batchPreview === null ? <p>{t("dependency.selectOne")}</p> : batchPreview.changes.length === 0 ? <p>{t("dependency.noDateChange")}</p> : (
              <ul className="dependency-impact-list">{batchPreview.changes.map((change) => (
                <li key={change.taskId}><strong>{change.title}</strong><span>{change.beforeStartDate === null ? (language === "en" ? "No date" : "Sem data") : displayDate(change.beforeStartDate)} – {change.beforeEndDate === null ? (language === "en" ? "No date" : "Sem data") : displayDate(change.beforeEndDate)}</span><span aria-hidden="true">→</span><span>{change.afterStartDate === null ? (language === "en" ? "No date" : "Sem data") : displayDate(change.afterStartDate)} – {change.afterEndDate === null ? (language === "en" ? "No date" : "Sem data") : displayDate(change.afterEndDate)}</span></li>
              ))}</ul>
            )}
          </section>
          {addError === null ? null : <p className="dependency-add-error" role="alert">{addError}</p>}
          <div className="dialog-actions">
            <button type="button" disabled={isAdding} onClick={() => { setPickerOpen(false); }}>{t("app.cancel")}</button>
            <button className="primary-button" type="button" disabled={isAdding || selectedIds.size === 0} onClick={() => { void commitAddDependencies(); }}>
              {isAdding ? t("dependency.adding") : language === "pt-BR"
                ? `Adicionar ${String(selectedIds.size)} predecessora${selectedIds.size === 1 ? "" : "s"}`
                : `Add ${String(selectedIds.size)} predecessor${selectedIds.size === 1 ? "" : "s"}`}
            </button>
          </div>
        </ModalDialog>
      ) : null}
      {managerOpen ? (
        <ModalDialog
          className="template-dialog dependency-picker-dialog"
          labelledBy="dependency-manager-title"
          describedBy="dependency-manager-description"
          closeDisabled={isManaging}
          onClose={() => { if (!isManaging) setManagerOpen(false); }}
        >
          <div>
            <h2 id="dependency-manager-title">{t("dependency.manager")}</h2>
            <p id="dependency-manager-description">{t("dependency.managerDescription")}</p>
          </div>
          <fieldset className="dependency-picker-options">
            <legend>{t("dependency.current")}</legend>
            {existing.map((dependency) => {
              const predecessorLabel = taskById.has(dependency.predecessorId)
                ? taskOutlineLabel(taskById.get(dependency.predecessorId) as Task, outlineNumbers)
                : t("dependency.removedTask");
              return (
                <div className="dependency-manager-row" key={dependency.id}>
                  <label className="dependency-manager-selection">
                    <input type="checkbox" checked={managedIds.has(dependency.id)} onChange={(event) => {
                      setManagedIds((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(dependency.id); else next.delete(dependency.id);
                        return next;
                      });
                    }} />
                    <span>{predecessorLabel}</span>
                  </label>
                  <label className="dependency-manager-lag">
                    <span>{language === "en" ? "Lag" : "Intervalo"}</span>
                    <input
                      type="number"
                      min={0}
                      aria-label={`${language === "en" ? "Lag for" : "Intervalo de"} ${predecessorLabel}`}
                      value={managedLagDaysById[dependency.id] ?? dependency.lagDays}
                      disabled={isManaging}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        setManagedLagDaysById((current) => ({ ...current, [dependency.id]: value }));
                        setManagedIds((current) => new Set(current).add(dependency.id));
                      }}
                    />
                    <small>{language === "en" ? "working days" : "dias úteis"}</small>
                  </label>
                </div>
              );
            })}
          </fieldset>
          <section className="dependency-picker-preview" aria-live="polite">
            <strong>{language === "en" ? "Removal impact" : "Impacto da remoção"}</strong>
            {removalPreview === null ? <p>{language === "en" ? "Select at least one predecessor." : "Selecione ao menos uma predecessora."}</p> : removalPreview.changes.length === 0 ? <p>{language === "en" ? "Removing the selection does not change current dates." : "Remover a seleção não altera as datas atuais."}</p> : <p>{String(removalPreview.changes.length)} {language === "en" ? "task(s) will have dates recalculated." : "tarefa(s) terá(ão) as datas recalculadas."}</p>}
          </section>
          {addError === null ? null : <p className="dependency-add-error" role="alert">{addError}</p>}
          <div className="dialog-actions dependency-manager-actions">
            <button type="button" disabled={isManaging} onClick={() => { setManagerOpen(false); }}>{t("app.cancel")}</button>
            <button type="button" disabled={isManaging || managedIds.size === 0} onClick={() => { void removeManagedDependencies(); }}>{t("dependency.removeSelected")}</button>
            <button className="primary-button" type="button" disabled={isManaging || managedIds.size === 0} onClick={() => { void applyManagedLag(); }}>{t("dependency.applyLags")}</button>
          </div>
        </ModalDialog>
      ) : null}
      {pendingImpact === null ? null : (
        <ModalDialog
          className="template-dialog dependency-impact-dialog"
          labelledBy="dependency-impact-title"
          describedBy="dependency-impact-description"
          onClose={() => { setPendingImpact(null); }}
        >
          <div>
            <h2 id="dependency-impact-title">{language === "en" ? "Schedule impact preview" : "Prévia do impacto no cronograma"}</h2>
            <p id="dependency-impact-description">
              {language === "en" ? "Removing the summary task as a predecessor" : "Remover a tarefa-resumo como predecessora"}
              {pendingImpact.preview.changes.length === 0
                ? (language === "en" ? " does not change current dates." : " não altera as datas atuais.")
                : language === "en" ? ` changes ${String(pendingImpact.preview.changes.length)} task${pendingImpact.preview.changes.length === 1 ? "" : "s"}.` : ` altera ${String(pendingImpact.preview.changes.length)} tarefa${pendingImpact.preview.changes.length === 1 ? "" : "s"}.`}
            </p>
          </div>
          {pendingImpact.preview.changes.length === 0 ? null : (
            <ul className="dependency-impact-list">
              {pendingImpact.preview.changes.map((change) => (
                <li key={change.taskId}>
                  <strong>{change.title}</strong>
                  <span>{change.beforeStartDate === null ? "Sem data" : displayDate(change.beforeStartDate)} – {change.beforeEndDate === null ? "Sem data" : displayDate(change.beforeEndDate)}</span>
                  <span aria-hidden="true">→</span>
                  <span>{change.afterStartDate === null ? "Sem data" : displayDate(change.afterStartDate)} – {change.afterEndDate === null ? "Sem data" : displayDate(change.afterEndDate)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="dialog-actions">
            <button type="button" onClick={() => { setPendingImpact(null); }}>{t("app.cancel")}</button>
            <button className="primary-button" type="button" onClick={() => { void confirmImpact(); }}>
              {language === "en" ? "Remove predecessor" : "Remover predecessora"}
            </button>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
