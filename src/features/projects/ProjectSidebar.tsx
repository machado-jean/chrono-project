import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";

import type { Project } from "../../domain/projects/project";
import { useLanguage } from "../../i18n/language";

interface ProjectSidebarProps {
  readonly collapsed: boolean;
  /** Incrementado por quem pede para abrir o formulário de novo projeto. */
  readonly createRequest?: number;
  readonly projects: readonly Project[];
  readonly selectedProjectId: string | null;
  readonly disabled: boolean;
  readonly onSelect: (projectId: string) => void;
  readonly onCreate: (input: {
    readonly name: string;
    readonly description: string | null;
  }) => Promise<unknown>;
  readonly onArchive: (project: Project) => Promise<boolean>;
  readonly onExport: (project: Project) => Promise<string | null>;
  readonly onDelete: (projectId: string) => Promise<boolean>;
}

interface ProjectContextMenu {
  readonly project: Project;
  readonly x: number;
  readonly y: number;
}

export function ProjectSidebar({
  collapsed,
  createRequest = 0,
  projects,
  selectedProjectId,
  disabled,
  onSelect,
  onCreate,
  onArchive,
  onExport,
  onDelete,
}: ProjectSidebarProps) {
  const { language, projectStatusLabel, t } = useLanguage();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [handledCreateRequest, setHandledCreateRequest] = useState(createRequest);
  if (createRequest !== handledCreateRequest) {
    setHandledCreateRequest(createRequest);
    setShowCreateForm(true);
  }
  const [showArchived, setShowArchived] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contextMenu, setContextMenu] = useState<ProjectContextMenu | null>(null);
  const [exportingProjectId, setExportingProjectId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<{ readonly kind: "success" | "error"; readonly text: string } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const visibleProjects = projects.filter((project) => showArchived || !project.isArchived);

  useEffect(() => {
    if (contextMenu === null) return;
    const close = (event: PointerEvent): void => {
      if (!contextMenuRef.current?.contains(event.target as Node)) setContextMenu(null);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent): void => {
      if (event.key === "Escape") setContextMenu(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [contextMenu]);

  const openProjectMenu = (event: MouseEvent, project: Project): void => {
    event.preventDefault();
    onSelect(project.id);
    setContextMenu({
      project,
      x: Math.min(event.clientX, window.innerWidth - 230),
      y: Math.min(event.clientY, window.innerHeight - 165),
    });
  };

  const deleteProject = (project: Project): void => {
    setContextMenu(null);
    if (window.confirm(`${t("sidebar.deleteConfirm")} (${project.name})`)) {
      void onDelete(project.id);
    }
  };

  const exportProject = async (project: Project): Promise<void> => {
    setContextMenu(null);
    setExportingProjectId(project.id);
    setExportNotice(null);
    try {
      const path = await onExport(project);
      if (path !== null) setExportNotice({ kind: "success", text: `${t("sidebar.exported")} ${path}` });
    } catch (error) {
      setExportNotice({
        kind: "error",
        text: language === "en" ? "Unable to export project." : error instanceof Error ? error.message : t("sidebar.exportError"),
      });
    } finally {
      setExportingProjectId(null);
    }
  };

  const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const created = await onCreate({ name, description: description || null });
    if (created !== null) {
      setName("");
      setDescription("");
      setShowCreateForm(false);
    }
  };

  return (
    <aside className={`project-sidebar${collapsed ? " collapsed" : ""}`} aria-label={t("project.projects")}>
      {collapsed ? (
        null
      ) : (
        <>
      <div className="brand-block">
        <strong className="brand-context">{t("project.projects")}</strong>
      </div>

      <div className="sidebar-heading">
        <h2>{t("project.recent")}</h2>
        <button
          className="icon-button"
          type="button"
          aria-label={t("project.create")}
          title={t("project.create")}
          disabled={disabled}
          onClick={() => { setShowCreateForm((visible) => !visible); }}
        >+</button>
      </div>

      {showCreateForm ? (
        <form className="create-project-form" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            {t("project.name")}
            <input autoFocus required value={name} disabled={disabled} onChange={(event) => { setName(event.target.value); }} />
          </label>
          <label>
            {t("project.description")}
            <textarea rows={2} value={description} disabled={disabled} onChange={(event) => { setDescription(event.target.value); }} />
          </label>
          <div className="form-actions">
            <button className="primary-button compact" type="submit" disabled={disabled}>{t("project.createAction")}</button>
            <button className="text-button" type="button" onClick={() => { setShowCreateForm(false); }}>{t("app.cancel")}</button>
          </div>
        </form>
      ) : null}

      <nav className="project-list" aria-label={t("sidebar.list")}>
        {visibleProjects.length === 0 ? <p className="sidebar-empty">{t("sidebar.empty")}</p> : visibleProjects.map((project) => (
          <button
            className={project.id === selectedProjectId ? "project-item selected" : "project-item"}
            type="button"
            key={project.id}
            aria-current={project.id === selectedProjectId ? "page" : undefined}
            onClick={() => { onSelect(project.id); }}
            onContextMenu={(event) => { openProjectMenu(event, project); }}
          >
            <span className="project-color" aria-hidden="true" />
            <span>
              <strong>{project.name}</strong>
              <small>{projectStatusLabel(project.status)}{project.isArchived ? ` · ${t("sidebar.archived")}` : ""}</small>
            </span>
          </button>
        ))}
      </nav>

      <label className="archive-toggle">
        <input type="checkbox" checked={showArchived} onChange={(event) => { setShowArchived(event.target.checked); }} />
        {t("sidebar.showArchived")}
      </label>
      {exportingProjectId === null ? null : <p className="sidebar-operation-message" role="status">{t("sidebar.exporting")}</p>}
      {exportNotice === null ? null : (
        <p className={`sidebar-operation-message ${exportNotice.kind}`} role={exportNotice.kind === "error" ? "alert" : "status"}>
          {exportNotice.text}
        </p>
      )}
      {contextMenu === null ? null : (
        <div
          ref={contextMenuRef}
          className="project-context-menu"
          role="menu"
          aria-label={`${t("sidebar.actions")} ${contextMenu.project.name}`}
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <strong>{contextMenu.project.name}</strong>
          <button role="menuitem" type="button" disabled={disabled || exportingProjectId !== null} onClick={() => { void exportProject(contextMenu.project); }}>
            {t("sidebar.export")}
          </button>
          <button role="menuitem" type="button" disabled={disabled} onClick={() => {
            setContextMenu(null);
            void onArchive({ ...contextMenu.project, isArchived: !contextMenu.project.isArchived });
          }}>
            {contextMenu.project.isArchived ? t("sidebar.restore") : t("sidebar.archive")}
          </button>
          <button className="danger-menu-item" role="menuitem" type="button" disabled={disabled} onClick={() => { deleteProject(contextMenu.project); }}>
            {t("sidebar.delete")}
          </button>
        </div>
      )}
        </>
      )}
    </aside>
  );
}
