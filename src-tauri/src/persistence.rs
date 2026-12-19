use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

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
struct GanttHistoryRow {
    project_id: String,
    undo_json: String,
    redo_json: String,
    updated_at: String,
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
struct WorkingDayRow {
    calendar_id: String,
    weekday: i64,
}

#[derive(FromRow)]
struct TaskTagRow {
    task_id: String,
    tag_name: String,
}

#[derive(FromRow)]
struct TemplateTaskTagRow {
    template_item_id: String,
    tag_name: String,
}

pub async fn load_workspace(pool: &SqlitePool) -> Result<WorkspaceData, sqlx::Error> {
    let mut calendars = sqlx::query_as::<_, CalendarRecord>(
        "SELECT id, name, is_default, created_at, updated_at FROM calendars \
         ORDER BY is_default DESC, name COLLATE NOCASE",
    )
    .fetch_all(pool)
    .await?;
    let working_days = sqlx::query_as::<_, WorkingDayRow>(
        "SELECT calendar_id, weekday FROM calendar_working_days ORDER BY calendar_id, weekday",
    )
    .fetch_all(pool)
    .await?;
    let working_days_by_calendar = working_days.into_iter().fold(
        HashMap::<String, Vec<i64>>::new(),
        |mut days_by_calendar, row| {
            days_by_calendar
                .entry(row.calendar_id)
                .or_default()
                .push(row.weekday);
            days_by_calendar
        },
    );
    for calendar in &mut calendars {
        calendar.working_days = working_days_by_calendar
            .get(&calendar.id)
            .cloned()
            .unwrap_or_default();
    }
    let calendar_exceptions = sqlx::query_as::<_, CalendarExceptionRecord>(
        "SELECT id, calendar_id, exception_date, is_working_day, name, created_at, updated_at \
         FROM calendar_exceptions ORDER BY calendar_id, exception_date",
    )
    .fetch_all(pool)
    .await?;
    let exceptions_by_calendar = calendar_exceptions.into_iter().fold(
        HashMap::<String, Vec<CalendarExceptionRecord>>::new(),
        |mut exceptions, exception| {
            exceptions
                .entry(exception.calendar_id.clone())
                .or_default()
                .push(exception);
            exceptions
        },
    );
    for calendar in &mut calendars {
        calendar.exceptions = exceptions_by_calendar
            .get(&calendar.id)
            .cloned()
            .unwrap_or_default();
    }

    let projects = sqlx::query_as::<_, ProjectRecord>(
        "SELECT id, name, description, status, calendar_id, position, is_archived, critical_path_enabled, \
         created_at, updated_at FROM projects ORDER BY is_archived, position, created_at",
    )
    .fetch_all(pool)
    .await?;
    let mut tasks = sqlx::query_as::<_, TaskRecord>(
        "SELECT id, code, project_id, parent_id, calendar_id, title, description, status, priority, \
         progress, start_date, end_date, duration_days, deadline_date, completed_date, scheduling_mode, position, assignee, \
         notes, created_at, updated_at FROM tasks ORDER BY project_id, parent_id, position, created_at",
    )
    .fetch_all(pool)
    .await?;
    let task_tags = sqlx::query_as::<_, TaskTagRow>(
        "SELECT task_id, tag_name FROM task_tags ORDER BY task_id, tag_name COLLATE NOCASE",
    )
    .fetch_all(pool)
    .await?;
    let tags_by_task =
        task_tags
            .into_iter()
            .fold(HashMap::<String, Vec<String>>::new(), |mut tags, row| {
                tags.entry(row.task_id).or_default().push(row.tag_name);
                tags
            });
    for task in &mut tasks {
        task.tags = tags_by_task.get(&task.id).cloned().unwrap_or_default();
    }
    let dependencies = sqlx::query_as::<_, DependencyRecord>(
        "SELECT id, project_id, predecessor_id, successor_id, dependency_type, lag_days, \
         created_at, updated_at FROM task_dependencies ORDER BY project_id, created_at, id",
    )
    .fetch_all(pool)
    .await?;
    let baselines = sqlx::query_as::<_, ProjectBaselineRecord>(
        "SELECT id, project_id, name, is_active, created_at, replaced_at \
         FROM project_baselines ORDER BY project_id, created_at DESC",
    )
    .fetch_all(pool)
    .await?;
    let baseline_tasks = sqlx::query_as::<_, BaselineTaskRecord>(
        "SELECT baseline_id, task_id, title, outline, start_date, end_date, duration_days, progress \
         FROM baseline_tasks ORDER BY baseline_id, outline, task_id",
    )
    .fetch_all(pool)
    .await?;

    let templates = sqlx::query_as::<_, TaskTemplateRecord>(
        "SELECT id, name, description, created_at, updated_at FROM task_templates \
         ORDER BY name COLLATE NOCASE, created_at",
    )
    .fetch_all(pool)
    .await?;
    let mut template_items = sqlx::query_as::<_, TaskTemplateItemRecord>(
        "SELECT id, template_id, parent_id, title, description, duration_days, priority, \
         initial_status, position, created_at, updated_at FROM task_template_items \
         ORDER BY template_id, parent_id, position, created_at",
    )
    .fetch_all(pool)
    .await?;
    let template_tags = sqlx::query_as::<_, TemplateTaskTagRow>(
        "SELECT template_item_id, tag_name FROM task_template_tags \
         ORDER BY template_item_id, tag_name COLLATE NOCASE",
    )
    .fetch_all(pool)
    .await?;
    let tags_by_template_item =
        template_tags
            .into_iter()
            .fold(HashMap::<String, Vec<String>>::new(), |mut tags, row| {
                tags.entry(row.template_item_id)
                    .or_default()
                    .push(row.tag_name);
                tags
            });
    for item in &mut template_items {
        item.tags = tags_by_template_item
            .get(&item.id)
            .cloned()
            .unwrap_or_default();
    }
    let template_dependencies = sqlx::query_as::<_, TaskTemplateDependencyRecord>(
        "SELECT id, template_id, predecessor_id, successor_id, dependency_type, lag_days, \
         created_at, updated_at FROM task_template_dependencies \
         ORDER BY template_id, created_at, id",
    )
    .fetch_all(pool)
    .await?;

    Ok(WorkspaceData {
        calendars,
        projects,
        tasks,
        dependencies,
        baselines,
        baseline_tasks,
        templates,
        template_items,
        template_dependencies,
    })
}

pub async fn save_calendar(
    pool: &SqlitePool,
    calendar: &CalendarRecord,
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    save_calendar_record(&mut transaction, calendar).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn save_calendar_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    calendar: &CalendarRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO calendars (id, name, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            is_default = excluded.is_default,
            updated_at = excluded.updated_at",
    )
    .bind(&calendar.id)
    .bind(&calendar.name)
    .bind(calendar.is_default)
    .bind(&calendar.created_at)
    .bind(&calendar.updated_at)
    .execute(&mut **transaction)
    .await?;

    sqlx::query("DELETE FROM calendar_working_days WHERE calendar_id = ?")
        .bind(&calendar.id)
        .execute(&mut **transaction)
        .await?;
    for weekday in &calendar.working_days {
        sqlx::query("INSERT INTO calendar_working_days (calendar_id, weekday) VALUES (?, ?)")
            .bind(&calendar.id)
            .bind(weekday)
            .execute(&mut **transaction)
            .await?;
    }

    sqlx::query("DELETE FROM calendar_exceptions WHERE calendar_id = ?")
        .bind(&calendar.id)
        .execute(&mut **transaction)
        .await?;
    for exception in &calendar.exceptions {
        sqlx::query(
            "INSERT INTO calendar_exceptions (
                id, calendar_id, exception_date, is_working_day, name, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&exception.id)
        .bind(&calendar.id)
        .bind(&exception.date)
        .bind(exception.is_working_day)
        .bind(&exception.name)
        .bind(&exception.created_at)
        .bind(&exception.updated_at)
        .execute(&mut **transaction)
        .await?;
    }

    Ok(())
}

pub async fn save_project(pool: &SqlitePool, project: &ProjectRecord) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    save_project_record(&mut transaction, project).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn save_project_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    project: &ProjectRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO projects (
            id, name, description, status, calendar_id, position, is_archived, critical_path_enabled, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            status = excluded.status,
            calendar_id = excluded.calendar_id,
            position = excluded.position,
            is_archived = excluded.is_archived,
            critical_path_enabled = excluded.critical_path_enabled,
            updated_at = excluded.updated_at",
    )
    .bind(&project.id)
    .bind(&project.name)
    .bind(&project.description)
    .bind(&project.status)
    .bind(&project.calendar_id)
    .bind(project.position)
    .bind(project.is_archived)
    .bind(project.critical_path_enabled)
    .bind(&project.created_at)
    .bind(&project.updated_at)
    .execute(&mut **transaction)
    .await?;

    Ok(())
}

pub async fn reorder_projects(
    pool: &SqlitePool,
    project_ids: &[String],
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    for (position, project_id) in project_ids.iter().enumerate() {
        let position = i64::try_from(position)
            .map_err(|_| sqlx::Error::Protocol("A posição do projeto excedeu o limite.".into()))?;
        let result = sqlx::query("UPDATE projects SET position = ? WHERE id = ?")
            .bind(position)
            .bind(project_id)
            .execute(&mut *transaction)
            .await?;
        if result.rows_affected() != 1 {
            return Err(sqlx::Error::RowNotFound);
        }
    }
    transaction.commit().await?;
    Ok(())
}

pub async fn save_task(pool: &SqlitePool, task: &TaskRecord) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    save_task_record(&mut transaction, task).await?;
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn save_task_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    task: &TaskRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO tasks (
            id, code, project_id, parent_id, calendar_id, title, description, status, priority, progress,
            start_date, end_date, duration_days, deadline_date, completed_date, scheduling_mode, position, assignee, notes,
            created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
            code = excluded.code,
            parent_id = excluded.parent_id,
            calendar_id = excluded.calendar_id,
            title = excluded.title,
            description = excluded.description,
            status = excluded.status,
            priority = excluded.priority,
            progress = excluded.progress,
            start_date = excluded.start_date,
            end_date = excluded.end_date,
            duration_days = excluded.duration_days,
            deadline_date = excluded.deadline_date,
            completed_date = excluded.completed_date,
            scheduling_mode = excluded.scheduling_mode,
            position = excluded.position,
            assignee = excluded.assignee,
            notes = excluded.notes,
            updated_at = excluded.updated_at",
    )
    .bind(&task.id)
    .bind(&task.code)
    .bind(&task.project_id)
    .bind(&task.parent_id)
    .bind(&task.calendar_id)
    .bind(&task.title)
    .bind(&task.description)
    .bind(&task.status)
    .bind(&task.priority)
    .bind(task.progress)
    .bind(&task.start_date)
    .bind(&task.end_date)
    .bind(task.duration_days)
    .bind(&task.deadline_date)
    .bind(&task.completed_date)
    .bind(&task.scheduling_mode)
    .bind(task.position)
    .bind(&task.assignee)
    .bind(&task.notes)
    .bind(&task.created_at)
    .bind(&task.updated_at)
    .execute(&mut **transaction)
    .await?;

    sqlx::query("DELETE FROM task_tags WHERE task_id = ?")
        .bind(&task.id)
        .execute(&mut **transaction)
        .await?;

    let mut unique_tags = HashMap::<String, String>::new();
    for raw_tag in &task.tags {
        let tag = raw_tag.trim();
        if !tag.is_empty() {
            unique_tags.insert(tag.to_lowercase(), tag.to_owned());
        }
    }
    for tag in unique_tags.values() {
        sqlx::query("INSERT INTO tags (name) VALUES (?) ON CONFLICT(name) DO NOTHING")
            .bind(tag)
            .execute(&mut **transaction)
            .await?;
        sqlx::query("INSERT INTO task_tags (task_id, tag_name) VALUES (?, ?)")
            .bind(&task.id)
            .bind(tag)
            .execute(&mut **transaction)
            .await?;
    }

    Ok(())
}

pub async fn save_baseline(
    pool: &SqlitePool,
    bundle: &BaselineBundleRecord,
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query(
        "UPDATE project_baselines SET is_active = 0, replaced_at = ? \
         WHERE project_id = ? AND is_active = 1",
    )
    .bind(&bundle.baseline.created_at)
    .bind(&bundle.baseline.project_id)
    .execute(&mut *transaction)
    .await?;
    save_baseline_bundle_record(&mut transaction, bundle).await?;
    transaction.commit().await?;
    Ok(())
}

pub async fn delete_project_baselines(
    pool: &SqlitePool,
    project_id: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM project_baselines WHERE project_id = ?")
        .bind(project_id)
        .execute(pool)
        .await?;
    Ok(())
}

pub(crate) async fn save_baseline_bundle_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    bundle: &BaselineBundleRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO project_baselines (id, project_id, name, is_active, created_at, replaced_at) \
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&bundle.baseline.id)
    .bind(&bundle.baseline.project_id)
    .bind(&bundle.baseline.name)
    .bind(bundle.baseline.is_active)
    .bind(&bundle.baseline.created_at)
    .bind(&bundle.baseline.replaced_at)
    .execute(&mut **transaction)
    .await?;
    for task in &bundle.tasks {
        sqlx::query(
            "INSERT INTO baseline_tasks (baseline_id, task_id, title, outline, start_date, \
             end_date, duration_days, progress) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&task.baseline_id)
        .bind(&task.task_id)
        .bind(&task.title)
        .bind(&task.outline)
        .bind(&task.start_date)
        .bind(&task.end_date)
        .bind(task.duration_days)
        .bind(task.progress)
        .execute(&mut **transaction)
        .await?;
    }
    Ok(())
}

pub(crate) async fn save_dependency_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    dependency: &DependencyRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO task_dependencies (
            id, project_id, predecessor_id, successor_id, dependency_type, lag_days,
            created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
            predecessor_id = excluded.predecessor_id,
            successor_id = excluded.successor_id,
            dependency_type = excluded.dependency_type,
            lag_days = excluded.lag_days,
            updated_at = excluded.updated_at",
    )
    .bind(&dependency.id)
    .bind(&dependency.project_id)
    .bind(&dependency.predecessor_id)
    .bind(&dependency.successor_id)
    .bind(&dependency.dependency_type)
    .bind(dependency.lag_days)
    .bind(&dependency.created_at)
    .bind(&dependency.updated_at)
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

pub async fn save_duplication_bundle(
    pool: &SqlitePool,
    bundle: &DuplicationBundleRecord,
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    if let Some(project) = &bundle.project {
        save_project_record(&mut transaction, project).await?;
    }
    for task in &bundle.tasks {
        save_task_record(&mut transaction, task).await?;
    }
    for dependency in &bundle.dependencies {
        save_dependency_record(&mut transaction, dependency).await?;
    }
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn save_template_item_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    item: &TaskTemplateItemRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO task_template_items (
            id, template_id, parent_id, title, description, duration_days, priority,
            initial_status, position, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&item.id)
    .bind(&item.template_id)
    .bind(&item.parent_id)
    .bind(&item.title)
    .bind(&item.description)
    .bind(item.duration_days)
    .bind(&item.priority)
    .bind(&item.initial_status)
    .bind(item.position)
    .bind(&item.created_at)
    .bind(&item.updated_at)
    .execute(&mut **transaction)
    .await?;

    let mut unique_tags = HashMap::<String, String>::new();
    for raw_tag in &item.tags {
        let tag = raw_tag.trim();
        if !tag.is_empty() {
            unique_tags.insert(tag.to_lowercase(), tag.to_owned());
        }
    }
    for tag in unique_tags.values() {
        sqlx::query("INSERT INTO tags (name) VALUES (?) ON CONFLICT(name) DO NOTHING")
            .bind(tag)
            .execute(&mut **transaction)
            .await?;
        sqlx::query("INSERT INTO task_template_tags (template_item_id, tag_name) VALUES (?, ?)")
            .bind(&item.id)
            .bind(tag)
            .execute(&mut **transaction)
            .await?;
    }
    Ok(())
}

pub(crate) async fn save_template_dependency_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    dependency: &TaskTemplateDependencyRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO task_template_dependencies (
            id, template_id, predecessor_id, successor_id, dependency_type, lag_days,
            created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&dependency.id)
    .bind(&dependency.template_id)
    .bind(&dependency.predecessor_id)
    .bind(&dependency.successor_id)
    .bind(&dependency.dependency_type)
    .bind(dependency.lag_days)
    .bind(&dependency.created_at)
    .bind(&dependency.updated_at)
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

pub async fn save_template_bundle(
    pool: &SqlitePool,
    bundle: &TaskTemplateBundleRecord,
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    save_template_bundle_record(&mut transaction, bundle).await?;
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn save_template_bundle_record(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    bundle: &TaskTemplateBundleRecord,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO task_templates (id, name, description, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            description = excluded.description,
            updated_at = excluded.updated_at",
    )
    .bind(&bundle.template.id)
    .bind(&bundle.template.name)
    .bind(&bundle.template.description)
    .bind(&bundle.template.created_at)
    .bind(&bundle.template.updated_at)
    .execute(&mut **transaction)
    .await?;
    sqlx::query("DELETE FROM task_template_items WHERE template_id = ?")
        .bind(&bundle.template.id)
        .execute(&mut **transaction)
        .await?;

    let mut inserted = HashSet::<String>::new();
    let mut remaining: Vec<&TaskTemplateItemRecord> = bundle.items.iter().collect();
    while !remaining.is_empty() {
        let previous_length = remaining.len();
        let mut pending = Vec::new();
        for item in remaining {
            if item
                .parent_id
                .as_ref()
                .is_none_or(|parent_id| inserted.contains(parent_id))
            {
                save_template_item_record(transaction, item).await?;
                inserted.insert(item.id.clone());
            } else {
                pending.push(item);
            }
        }
        if pending.len() == previous_length {
            return Err(sqlx::Error::Protocol(
                "A hierarquia do template contém pai ausente ou ciclo.".into(),
            ));
        }
        remaining = pending;
    }
    for dependency in &bundle.dependencies {
        save_template_dependency_record(transaction, dependency).await?;
    }
    Ok(())
}

pub async fn delete_template(pool: &SqlitePool, template_id: &str) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let result = sqlx::query("DELETE FROM task_templates WHERE id = ?")
        .bind(template_id)
        .execute(&mut *transaction)
        .await?;
    if result.rows_affected() != 1 {
        return Err(sqlx::Error::RowNotFound);
    }
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub async fn apply_schedule_changes(
    pool: &SqlitePool,
    changes: &ScheduleChangeSetRecord,
) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    for calendar in &changes.calendars_to_save {
        save_calendar_record(&mut transaction, calendar).await?;
    }
    for task_id in &changes.task_tree_ids_to_delete {
        sqlx::query("DELETE FROM tasks WHERE id = ?")
            .bind(task_id)
            .execute(&mut *transaction)
            .await?;
    }
    for dependency_id in &changes.dependency_ids_to_delete {
        sqlx::query("DELETE FROM task_dependencies WHERE id = ?")
            .bind(dependency_id)
            .execute(&mut *transaction)
            .await?;
    }
    for task in &changes.tasks {
        save_task_record(&mut transaction, task).await?;
    }
    for dependency in &changes.dependencies_to_save {
        save_dependency_record(&mut transaction, dependency).await?;
    }
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub async fn load_gantt_history(
    pool: &SqlitePool,
    project_id: &str,
) -> Result<GanttHistoryStateRecord, sqlx::Error> {
    let row = sqlx::query_as::<_, GanttHistoryRow>(
        "SELECT project_id, undo_json, redo_json, updated_at
         FROM gantt_history_state WHERE project_id = ?",
    )
    .bind(project_id)
    .fetch_optional(pool)
    .await?;
    match row {
        Some(row) => Ok(GanttHistoryStateRecord {
            project_id: row.project_id,
            undo_entries: serde_json::from_str(&row.undo_json)
                .map_err(|error| sqlx::Error::Decode(Box::new(error)))?,
            redo_entries: serde_json::from_str(&row.redo_json)
                .map_err(|error| sqlx::Error::Decode(Box::new(error)))?,
            updated_at: row.updated_at,
        }),
        None => Ok(GanttHistoryStateRecord {
            project_id: project_id.to_owned(),
            undo_entries: serde_json::json!([]),
            redo_entries: serde_json::json!([]),
            updated_at: "1970-01-01T00:00:00.000Z".into(),
        }),
    }
}

pub async fn save_gantt_history(
    pool: &SqlitePool,
    state: &GanttHistoryStateRecord,
) -> Result<(), sqlx::Error> {
    let undo = state.undo_entries.as_array().ok_or_else(|| {
        sqlx::Error::Protocol("O histórico de desfazer do Gantt deve ser uma lista.".into())
    })?;
    let redo = state.redo_entries.as_array().ok_or_else(|| {
        sqlx::Error::Protocol("O histórico de refazer do Gantt deve ser uma lista.".into())
    })?;
    if undo.len() > 50 || redo.len() > 50 {
        return Err(sqlx::Error::Protocol(
            "O histórico do Gantt excedeu o limite de 50 operações.".into(),
        ));
    }
    let undo_json =
        serde_json::to_string(undo).map_err(|error| sqlx::Error::Encode(Box::new(error)))?;
    let redo_json =
        serde_json::to_string(redo).map_err(|error| sqlx::Error::Encode(Box::new(error)))?;
    if undo_json.len() + redo_json.len() > 1_048_576 {
        return Err(sqlx::Error::Protocol(
            "O histórico do Gantt excedeu o limite de 1 MiB.".into(),
        ));
    }
    sqlx::query(
        "INSERT INTO gantt_history_state (project_id, undo_json, redo_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET
           undo_json = excluded.undo_json,
           redo_json = excluded.redo_json,
           updated_at = excluded.updated_at",
    )
    .bind(&state.project_id)
    .bind(undo_json)
    .bind(redo_json)
    .bind(&state.updated_at)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn reorder_tasks(pool: &SqlitePool, task_ids: &[String]) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    for (position, task_id) in task_ids.iter().enumerate() {
        let position = i64::try_from(position)
            .map_err(|_| sqlx::Error::Protocol("A posição da tarefa excedeu o limite.".into()))?;
        let result = sqlx::query("UPDATE tasks SET position = ? WHERE id = ?")
            .bind(position)
            .bind(task_id)
            .execute(&mut *transaction)
            .await?;
        if result.rows_affected() != 1 {
            return Err(sqlx::Error::RowNotFound);
        }
    }
    transaction.commit().await?;
    Ok(())
}

pub async fn delete_project(pool: &SqlitePool, project_id: &str) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query("DELETE FROM projects WHERE id = ?")
        .bind(project_id)
        .execute(&mut *transaction)
        .await?;
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub async fn delete_task_tree(pool: &SqlitePool, task_id: &str) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query("DELETE FROM tasks WHERE id = ?")
        .bind(task_id)
        .execute(&mut *transaction)
        .await?;
    cleanup_orphan_tags(&mut transaction).await?;
    transaction.commit().await?;
    Ok(())
}

pub(crate) async fn cleanup_orphan_tags(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "DELETE FROM tags WHERE NOT EXISTS (
            SELECT 1 FROM task_tags WHERE task_tags.tag_name = tags.name
         ) AND NOT EXISTS (
            SELECT 1 FROM task_template_tags WHERE task_template_tags.tag_name = tags.name
         )",
    )
    .execute(&mut **transaction)
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests;
