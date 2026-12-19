//! @module persistence::tasks
//! @area tasks
//! @summary Task and dependency persistence, schedule change sets, reordering, tree deletion and tag cleanup.

use super::*;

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
