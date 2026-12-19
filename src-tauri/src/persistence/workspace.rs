//! @module persistence::workspace
//! @area persistence
//! @summary load_workspace: reads the whole workspace in one pass.

use super::*;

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
