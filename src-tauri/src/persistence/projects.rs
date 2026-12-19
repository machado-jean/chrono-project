//! @module persistence::projects
//! @area projects
//! @summary Calendar and project persistence: save, reorder and delete.

use super::*;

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
