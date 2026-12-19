//! @module portability::export
//! @area data-portability
//! @summary Workspace and project export: filtering, manifest, catalogs and ZIP writing.

use super::*;

pub async fn export_workspace(
    pool: &SqlitePool,
    destination: &Path,
    staging_parent: &Path,
) -> PortabilityResult<ExportResult> {
    export_package(pool, None, destination, staging_parent).await
}

pub async fn export_project(
    pool: &SqlitePool,
    project_id: &str,
    destination: &Path,
    staging_parent: &Path,
) -> PortabilityResult<ExportResult> {
    export_package(pool, Some(project_id), destination, staging_parent).await
}

pub(super) async fn export_package(
    pool: &SqlitePool,
    project_id: Option<&str>,
    destination: &Path,
    staging_parent: &Path,
) -> PortabilityResult<ExportResult> {
    let staging = StagingDirectory::create(staging_parent)?;
    let database_path = staging.path().join(DATA_ENTRY);
    vacuum_into(pool, &database_path).await?;

    if let Some(project_id) = project_id {
        filter_database_to_project(&database_path, project_id).await?;
    }

    let workspace = load_validated_database(&database_path).await?;
    validate_workspace_graphs(&workspace)?;
    if project_id.is_some() && workspace.projects.len() != 1 {
        return Err("O projeto solicitado não existe no workspace.".into());
    }
    let export_type = if project_id.is_some() {
        ExportType::Project
    } else {
        ExportType::Workspace
    };
    let manifest = build_manifest(&database_path, &workspace, export_type)?;
    write_package(destination, &database_path, &manifest)?;
    info!(
        "Chrono Project {:?} package exported with {} projects and {} templates",
        export_type,
        workspace.projects.len(),
        workspace.templates.len()
    );
    Ok(ExportResult {
        path: destination.to_string_lossy().into_owned(),
        project_count: workspace.projects.len(),
        template_count: workspace.templates.len(),
    })
}

pub(super) async fn filter_database_to_project(
    path: &Path,
    project_id: &str,
) -> PortabilityResult<()> {
    let mut connection = open_connection(path, false).await?;
    let exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM projects WHERE id = ?")
        .bind(project_id)
        .fetch_one(&mut connection)
        .await
        .map_err(|error| format!("Falha ao localizar projeto: {error}"))?;
    if exists != 1 {
        return Err("O projeto solicitado não existe.".into());
    }
    let mut transaction = connection
        .begin()
        .await
        .map_err(|error| format!("Falha ao preparar exportação: {error}"))?;
    sqlx::query("DELETE FROM projects WHERE id <> ?")
        .bind(project_id)
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Falha ao isolar projeto: {error}"))?;
    sqlx::query("DELETE FROM task_templates")
        .execute(&mut *transaction)
        .await
        .map_err(|error| format!("Falha ao isolar projeto: {error}"))?;
    sqlx::query(
        "DELETE FROM calendars WHERE id NOT IN (
            SELECT calendar_id FROM projects
            UNION SELECT calendar_id FROM tasks WHERE calendar_id IS NOT NULL
        )",
    )
    .execute(&mut *transaction)
    .await
    .map_err(|error| format!("Falha ao isolar calendários: {error}"))?;
    transaction
        .commit()
        .await
        .map_err(|error| format!("Falha ao concluir snapshot: {error}"))?;
    Ok(())
}

pub(super) fn build_manifest(
    database_path: &Path,
    workspace: &WorkspaceData,
    export_type: ExportType,
) -> PortabilityResult<PackageManifest> {
    let data_size = fs::metadata(database_path)
        .map_err(|error| format!("Falha ao medir o banco exportado: {error}"))?
        .len();
    if data_size > MAX_DATA_BYTES {
        return Err("O banco excede o limite de 500 MiB para exportação.".into());
    }
    Ok(PackageManifest {
        format: FORMAT_NAME.into(),
        format_version: FORMAT_VERSION,
        schema_version: DATABASE_SCHEMA_VERSION,
        app_version: env!("CARGO_PKG_VERSION").into(),
        export_type,
        exported_at: Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
        data_sha256: sha256_file(database_path)?,
        data_size,
        projects: project_catalog(workspace),
        templates: template_catalog(workspace),
    })
}

pub(super) fn project_catalog(workspace: &WorkspaceData) -> Vec<ProjectCatalogEntry> {
    workspace
        .projects
        .iter()
        .map(|project| ProjectCatalogEntry {
            id: project.id.clone(),
            name: project.name.clone(),
            updated_at: project.updated_at.clone(),
            task_count: workspace
                .tasks
                .iter()
                .filter(|task| task.project_id == project.id)
                .count(),
        })
        .collect()
}

pub(super) fn template_catalog(workspace: &WorkspaceData) -> Vec<TemplateCatalogEntry> {
    workspace
        .templates
        .iter()
        .map(|template| TemplateCatalogEntry {
            id: template.id.clone(),
            name: template.name.clone(),
            updated_at: template.updated_at.clone(),
            item_count: workspace
                .template_items
                .iter()
                .filter(|item| item.template_id == template.id)
                .count(),
        })
        .collect()
}

pub(super) fn write_package(
    destination: &Path,
    database_path: &Path,
    manifest: &PackageManifest,
) -> PortabilityResult<()> {
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Falha ao preparar destino: {error}"))?;
    }
    let temporary = destination.with_extension(format!("chronoproject.tmp-{}", Uuid::new_v4()));
    let file = File::create(&temporary)
        .map_err(|error| format!("Falha ao criar pacote temporário: {error}"))?;
    let mut writer = ZipWriter::new(file);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    writer
        .start_file(MANIFEST_ENTRY, options)
        .map_err(|error| format!("Falha ao criar manifest: {error}"))?;
    let manifest_json = serde_json::to_vec_pretty(manifest)
        .map_err(|error| format!("Falha ao serializar manifest: {error}"))?;
    writer
        .write_all(&manifest_json)
        .map_err(|error| format!("Falha ao gravar manifest: {error}"))?;
    writer
        .start_file(DATA_ENTRY, options)
        .map_err(|error| format!("Falha ao incluir banco: {error}"))?;
    let mut database =
        File::open(database_path).map_err(|error| format!("Falha ao abrir snapshot: {error}"))?;
    std::io::copy(&mut database, &mut writer)
        .map_err(|error| format!("Falha ao copiar snapshot: {error}"))?;
    writer
        .start_file(README_ENTRY, options)
        .map_err(|error| format!("Falha ao incluir instruções: {error}"))?;
    writer
        .write_all(b"Chrono Project portable package. Import it only through Chrono Project.\r\n")
        .map_err(|error| format!("Falha ao gravar instruções: {error}"))?;
    writer
        .finish()
        .map_err(|error| format!("Falha ao finalizar pacote: {error}"))?;
    if destination.exists() {
        fs::remove_file(destination).map_err(|error| {
            let _ = fs::remove_file(&temporary);
            format!("Falha ao substituir o pacote confirmado pelo usuário: {error}")
        })?;
    }
    fs::rename(&temporary, destination).map_err(|error| {
        let _ = fs::remove_file(&temporary);
        format!("Falha ao publicar pacote: {error}")
    })?;
    Ok(())
}
