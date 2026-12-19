//! @module persistence::reuse
//! @area reuse
//! @summary Duplication bundles and task template persistence.

use super::*;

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
