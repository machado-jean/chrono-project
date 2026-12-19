//! @module portability::backup
//! @area data-portability
//! @summary Local backups: creation, inspection and restore.

use super::*;

pub async fn create_backup(
    pool: &SqlitePool,
    backup_dir: &Path,
    label: &str,
) -> PortabilityResult<BackupResult> {
    fs::create_dir_all(backup_dir)
        .map_err(|error| format!("Falha ao criar a pasta de backups: {error}"))?;
    let safe_label: String = label
        .chars()
        .filter(|character| character.is_ascii_alphanumeric() || *character == '-')
        .collect();
    let filename = format!(
        "chronoproject-{}-{}-{}.sqlite",
        safe_label,
        Utc::now().format("%Y%m%d-%H%M%S"),
        &Uuid::new_v4().to_string()[..8]
    );
    let path = backup_dir.join(filename);
    create_backup_at(pool, &path).await
}

pub async fn create_backup_at(
    pool: &SqlitePool,
    destination: &Path,
) -> PortabilityResult<BackupResult> {
    let parent = destination
        .parent()
        .ok_or_else(|| "O destino do backup não possui uma pasta válida.".to_owned())?;
    fs::create_dir_all(parent)
        .map_err(|error| format!("Falha ao criar a pasta de backups: {error}"))?;
    let temporary = parent.join(format!("chronoproject-backup-{}.tmp", Uuid::new_v4()));
    vacuum_into(pool, &temporary).await?;
    if let Err(error) = load_validated_database(&temporary).await {
        let _ = fs::remove_file(&temporary);
        return Err(error);
    }
    if destination.exists() {
        fs::remove_file(destination).map_err(|error| {
            let _ = fs::remove_file(&temporary);
            format!("Falha ao substituir o backup confirmado pelo usuário: {error}")
        })?;
    }
    rename_after_validation(&temporary, destination).map_err(|error| {
        let _ = fs::remove_file(&temporary);
        format!("Falha ao publicar o backup verificado: {error}")
    })?;
    info!("Verified Chrono Project backup created");
    Ok(BackupResult {
        path: destination.to_string_lossy().into_owned(),
    })
}

pub async fn inspect_backup(path: &Path) -> PortabilityResult<ImportPackagePreview> {
    let workspace = load_validated_database(path).await?;
    validate_workspace_graphs(&workspace)?;
    Ok(ImportPackagePreview {
        package_path: path.to_string_lossy().into_owned(),
        export_type: ExportType::Workspace,
        exported_at: fs::metadata(path)
            .and_then(|metadata| metadata.modified())
            .map(chrono::DateTime::<Utc>::from)
            .map(|date| date.to_rfc3339())
            .unwrap_or_default(),
        schema_version: DATABASE_SCHEMA_VERSION,
        projects: project_catalog(&workspace)
            .into_iter()
            .map(|project| ImportProjectPreview {
                id: project.id,
                name: project.name,
                updated_at: project.updated_at,
                task_count: project.task_count,
                exists_locally: false,
                local_updated_at: None,
            })
            .collect(),
        templates: template_catalog(&workspace)
            .into_iter()
            .map(|template| ImportTemplatePreview {
                id: template.id,
                name: template.name,
                updated_at: template.updated_at,
                item_count: template.item_count,
                exists_locally: false,
                local_updated_at: None,
            })
            .collect(),
    })
}

pub async fn restore_backup(
    pool: &SqlitePool,
    backup_path: &Path,
    backup_dir: &Path,
) -> PortabilityResult<RestoreResult> {
    let source = load_validated_database(backup_path).await?;
    validate_workspace_graphs(&source)?;
    let safety = create_backup(pool, backup_dir, "antes-restauracao").await?;
    let mut transaction = pool
        .begin()
        .await
        .map_err(|error| format!("Falha ao iniciar restauração: {error}"))?;
    sqlx::query("DELETE FROM projects")
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Falha ao limpar projetos: {error}"))?;
    sqlx::query("DELETE FROM task_templates")
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Falha ao limpar templates: {error}"))?;
    sqlx::query("DELETE FROM calendars")
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Falha ao limpar calendários: {error}"))?;
    for calendar in &source.calendars {
        persistence::save_calendar_record(&mut transaction, calendar)
            .await
            .map_err(|error| format!("Falha ao restaurar calendário: {error}"))?;
    }
    for project in &source.projects {
        persistence::save_project_record(&mut transaction, project)
            .await
            .map_err(|error| format!("Falha ao restaurar projeto: {error}"))?;
        let tasks: Vec<_> = source
            .tasks
            .iter()
            .filter(|task| task.project_id == project.id)
            .cloned()
            .collect();
        for task in parent_first_tasks(&tasks)? {
            persistence::save_task_record(&mut transaction, task)
                .await
                .map_err(|error| format!("Falha ao restaurar tarefa: {error}"))?;
        }
    }
    for dependency in &source.dependencies {
        persistence::save_dependency_record(&mut transaction, dependency)
            .await
            .map_err(|error| format!("Falha ao restaurar dependência: {error}"))?;
    }
    for bundle in baseline_bundles(&source.baselines, &source.baseline_tasks) {
        persistence::save_baseline_bundle_record(&mut transaction, &bundle)
            .await
            .map_err(|error| format!("Falha ao restaurar baseline: {error}"))?;
    }
    for template in &source.templates {
        let bundle = template_bundle(&source, &template.id)?;
        persistence::save_template_bundle_record(&mut transaction, &bundle)
            .await
            .map_err(|error| format!("Falha ao restaurar template: {error}"))?;
    }
    persistence::cleanup_orphan_tags(&mut transaction)
        .await
        .map_err(|error| format!("Falha ao finalizar restauração: {error}"))?;
    transaction
        .commit()
        .await
        .map_err(|error| format!("A restauração foi cancelada sem alterações: {error}"))?;
    info!(
        "Chrono Project workspace restored with {} projects and {} templates",
        source.projects.len(),
        source.templates.len()
    );
    Ok(RestoreResult {
        safety_backup_path: safety.path,
        project_count: source.projects.len(),
        template_count: source.templates.len(),
    })
}
