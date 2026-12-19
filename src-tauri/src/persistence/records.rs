//! @module persistence::records
//! @area persistence
//! @summary Serializable records exchanged with the frontend and the SQLite row types.

use super::*;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct CalendarRecord {
    pub id: String,
    pub name: String,
    pub is_default: bool,
    pub created_at: String,
    pub updated_at: String,
    #[sqlx(skip)]
    #[serde(default)]
    pub working_days: Vec<i64>,
    #[sqlx(skip)]
    #[serde(default)]
    pub exceptions: Vec<CalendarExceptionRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct CalendarExceptionRecord {
    pub id: String,
    pub calendar_id: String,
    #[sqlx(rename = "exception_date")]
    pub date: String,
    pub is_working_day: bool,
    pub name: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecord {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub status: String,
    pub calendar_id: String,
    pub position: i64,
    pub is_archived: bool,
    #[serde(default)]
    pub critical_path_enabled: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TaskRecord {
    pub id: String,
    pub code: Option<String>,
    pub project_id: String,
    pub parent_id: Option<String>,
    pub calendar_id: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub status: String,
    pub priority: String,
    pub progress: i64,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub duration_days: Option<i64>,
    pub deadline_date: Option<String>,
    #[serde(default)]
    pub completed_date: Option<String>,
    pub scheduling_mode: String,
    pub position: i64,
    pub assignee: Option<String>,
    pub notes: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    #[sqlx(skip)]
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct DependencyRecord {
    pub id: String,
    pub project_id: String,
    pub predecessor_id: String,
    pub successor_id: String,
    #[sqlx(rename = "dependency_type")]
    #[serde(rename = "type")]
    pub dependency_type: String,
    pub lag_days: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ProjectBaselineRecord {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub is_active: bool,
    pub created_at: String,
    pub replaced_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct BaselineTaskRecord {
    pub baseline_id: String,
    pub task_id: String,
    pub title: String,
    pub outline: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub duration_days: Option<i64>,
    pub progress: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BaselineBundleRecord {
    pub baseline: ProjectBaselineRecord,
    pub tasks: Vec<BaselineTaskRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TaskTemplateRecord {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TaskTemplateItemRecord {
    pub id: String,
    pub template_id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub duration_days: Option<i64>,
    pub priority: String,
    pub initial_status: String,
    pub position: i64,
    pub created_at: String,
    pub updated_at: String,
    #[sqlx(skip)]
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TaskTemplateDependencyRecord {
    pub id: String,
    pub template_id: String,
    pub predecessor_id: String,
    pub successor_id: String,
    #[sqlx(rename = "dependency_type")]
    #[serde(rename = "type")]
    pub dependency_type: String,
    pub lag_days: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicationBundleRecord {
    pub project: Option<ProjectRecord>,
    #[serde(default)]
    pub tasks: Vec<TaskRecord>,
    #[serde(default)]
    pub dependencies: Vec<DependencyRecord>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskTemplateBundleRecord {
    pub template: TaskTemplateRecord,
    pub items: Vec<TaskTemplateItemRecord>,
    #[serde(default)]
    pub dependencies: Vec<TaskTemplateDependencyRecord>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleChangeSetRecord {
    #[serde(default)]
    pub calendars_to_save: Vec<CalendarRecord>,
    #[serde(default)]
    pub tasks: Vec<TaskRecord>,
    #[serde(default)]
    pub dependencies_to_save: Vec<DependencyRecord>,
    #[serde(default)]
    pub dependency_ids_to_delete: Vec<String>,
    #[serde(default)]
    pub task_tree_ids_to_delete: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GanttHistoryStateRecord {
    pub project_id: String,
    pub undo_entries: serde_json::Value,
    pub redo_entries: serde_json::Value,
    pub updated_at: String,
}

#[derive(FromRow)]
pub(super) struct GanttHistoryRow {
    pub(super) project_id: String,
    pub(super) undo_json: String,
    pub(super) redo_json: String,
    pub(super) updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceData {
    pub calendars: Vec<CalendarRecord>,
    pub projects: Vec<ProjectRecord>,
    pub tasks: Vec<TaskRecord>,
    pub dependencies: Vec<DependencyRecord>,
    pub baselines: Vec<ProjectBaselineRecord>,
    pub baseline_tasks: Vec<BaselineTaskRecord>,
    pub templates: Vec<TaskTemplateRecord>,
    pub template_items: Vec<TaskTemplateItemRecord>,
    pub template_dependencies: Vec<TaskTemplateDependencyRecord>,
}

#[derive(FromRow)]
pub(super) struct WorkingDayRow {
    pub(super) calendar_id: String,
    pub(super) weekday: i64,
}

#[derive(FromRow)]
pub(super) struct TaskTagRow {
    pub(super) task_id: String,
    pub(super) tag_name: String,
}

#[derive(FromRow)]
pub(super) struct TemplateTaskTagRow {
    pub(super) template_item_id: String,
    pub(super) tag_name: String,
}
