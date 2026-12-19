/**
 * @module features/gantt/GanttContextMenu
 * @area gantt
 * @summary Gantt context menu for dependency removal, date locks and FS predecessors.
 */

import type { RefObject } from "react";

import type { Task } from "../../domain/tasks/task";
import { taskOutlineLabel } from "../../domain/tasks/outline-number";
import type { GanttContextMenuState } from "./gantt-config";

interface GanttContextMenuProps {
  readonly contextMenu: GanttContextMenuState;
  readonly contextMenuRef: RefObject<HTMLDivElement | null>;
  readonly english: boolean;
  readonly contextTask: Task | null;
  readonly summaryIds: ReadonlySet<string>;
  readonly contextPredecessorId: string;
  readonly setContextPredecessorId: (taskId: string) => void;
  readonly setContextMenu: (update: (current: GanttContextMenuState | null) => GanttContextMenuState | null) => void;
  readonly predecessorOptions: readonly Task[];
  readonly outlineNumbers: ReadonlyMap<string, string>;
  readonly deleteContextDependency: () => Promise<void>;
  readonly toggleContextTaskLock: () => Promise<void>;
  readonly addContextPredecessor: () => Promise<void>;
}

export function GanttContextMenu({
  contextMenu,
  contextMenuRef,
  english,
  contextTask,
  summaryIds,
  contextPredecessorId,
  setContextPredecessorId,
  setContextMenu,
  predecessorOptions,
  outlineNumbers,
  deleteContextDependency,
  toggleContextTaskLock,
  addContextPredecessor,
}: GanttContextMenuProps) {
  return (
    <div
      className="gantt-context-menu"
      ref={contextMenuRef}
      role="dialog"
      aria-label={english ? "Gantt actions" : "Ações do Gantt"}
      style={{ left: contextMenu.x, top: contextMenu.y }}
      onPointerDown={(event) => { event.stopPropagation(); }}
    >
      {contextMenu.dependencyId === null ? null : (
        <button type="button" onClick={() => { void deleteContextDependency(); }}>
          {english ? "Delete dependency" : "Excluir dependência"}
        </button>
      )}
      {contextTask === null || summaryIds.has(contextTask.id) ? null : (
        <>
          <button type="button" onClick={() => { void toggleContextTaskLock(); }}>
            {contextTask.schedulingMode === "MANUAL" ? (english ? "Unlock dates" : "Destravar datas") : (english ? "Lock dates" : "Travar datas")}
          </button>
          <button
            type="button"
            onClick={() => { setContextMenu((current) => current === null ? null : { ...current, addPredecessor: true }); }}
          >
            {english ? "Add predecessor…" : "Adicionar predecessora…"}
          </button>
          {contextMenu.addPredecessor ? (
            <div className="gantt-context-predecessor">
              <label>
                <span>{english ? "FS predecessor" : "Predecessora FS"}</span>
                <select value={contextPredecessorId} autoFocus onChange={(event) => { setContextPredecessorId(event.target.value); }}>
                  <option value="">{english ? "Select a task" : "Selecione uma tarefa"}</option>
                  {predecessorOptions.map((task) => (
                    <option value={task.id} key={task.id}>{taskOutlineLabel(task, outlineNumbers)}</option>
                  ))}
                </select>
              </label>
              <button type="button" disabled={contextPredecessorId.length === 0} onClick={() => { void addContextPredecessor(); }}>
                {english ? "Create FS" : "Criar FS"}
              </button>
              {predecessorOptions.length === 0 ? (
                <p>{english ? "No eligible previous task." : "Nenhuma tarefa anterior elegível."}</p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
