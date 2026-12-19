//! @module persistence::baselines
//! @area planning
//! @summary Project baseline persistence.

use super::*;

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
