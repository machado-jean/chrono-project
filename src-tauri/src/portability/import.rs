//! @module portability::import
//! @area data-portability
//! @summary Package inspection and staged import with ID remapping.

use super::*;

pub async fn inspect_package(
    pool: &SqlitePool,
    package_path: &Path,
    staging_parent: &Path,
) -> PortabilityResult<ImportPackagePreview> {
    let package = validate_package(package_path, staging_parent).await?;
    let local = persistence::load_workspace(pool)
        .await
        .map_err(|error| format!("Falha ao consultar o workspace local: {error}"))?;
    let local_projects: HashMap<_, _> = local
        .projects
        .iter()
        .map(|project| (project.id.as_str(), project.updated_at.as_str()))
        .collect();
    let local_templates: HashMap<_, _> = local
        .templates
        .iter()
        .map(|template| (template.id.as_str(), template.updated_at.as_str()))
        .collect();

    Ok(ImportPackagePreview {
        package_path: package_path.to_string_lossy().into_owned(),
        export_type: package.manifest.export_type,
        exported_at: package.manifest.exported_at,
        schema_version: package.manifest.schema_version,
        projects: package
            .manifest
            .projects
            .into_iter()
            .map(|project| ImportProjectPreview {
                exists_locally: local_projects.contains_key(project.id.as_str()),
                local_updated_at: local_projects
                    .get(project.id.as_str())
                    .map(|value| (*value).into()),
                id: project.id,
                name: project.name,
                updated_at: project.updated_at,
                task_count: project.task_count,
            })
            .collect(),
        templates: package
            .manifest
            .templates
            .into_iter()
            .map(|template| ImportTemplatePreview {
                exists_locally: local_templates.contains_key(template.id.as_str()),
                local_updated_at: local_templates
                    .get(template.id.as_str())
                    .map(|value| (*value).into()),
                id: template.id,
                name: template.name,
                updated_at: template.updated_at,
                item_count: template.item_count,
            })
            .collect(),
    })
}

pub async fn import_package(
    pool: &SqlitePool,
    package_path: &Path,
    staging_parent: &Path,
    backup_dir: &Path,
    selection: &ImportSelection,
) -> PortabilityResult<ImportResult> {
    if selection.projects.is_empty() && selection.template_ids.is_empty() {
        return Err("Selecione ao menos um projeto ou template para importar.".into());
    }
    reject_duplicate_selections(selection)?;
    let package = validate_package(package_path, staging_parent).await?;
    validate_selection(&package.workspace, selection)?;
    let backup = create_backup(pool, backup_dir, "antes-importacao").await?;
    let local = persistence::load_workspace(pool)
        .await
        .map_err(|error| format!("Falha ao consultar o workspace local: {error}"))?;
    let mut transaction = pool
        .begin()
        .await
        .map_err(|error| format!("Falha ao iniciar a importação: {error}"))?;
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let mut next_position = local
        .projects
        .iter()
        .map(|project| project.position)
        .max()
        .unwrap_or(-1)
        + 1;
    let mut imported = 0;
    let mut copied = 0;
    let mut calendar_map = HashMap::new();

    for selected in &selection.projects {
        let project = package
            .workspace
            .projects
            .iter()
            .find(|project| project.id == selected.project_id)
            .expect("selection was validated");
        let source_tasks: Vec<_> = package
            .workspace
            .tasks
            .iter()
            .filter(|task| task.project_id == project.id)
            .cloned()
            .collect();
        let source_dependencies: Vec<_> = package
            .workspace
            .dependencies
            .iter()
            .filter(|dependency| dependency.project_id == project.id)
            .cloned()
            .collect();
        let source_baselines: Vec<_> = package
            .workspace
            .baselines
            .iter()
            .filter(|baseline| baseline.project_id == project.id)
            .cloned()
            .collect();

        let (mut target_project, mut target_tasks, mut target_dependencies) = match selected.mode {
            ProjectImportMode::Replace => {
                let existing_position = local
                    .projects
                    .iter()
                    .find(|local_project| local_project.id == project.id)
                    .map(|local_project| local_project.position);
                sqlx::query("DELETE FROM projects WHERE id = ?")
                    .bind(&project.id)
                    .execute(&mut *transaction)
                    .await
                    .map_err(|error| format!("Falha ao substituir o projeto: {error}"))?;
                let mut target = project.clone();
                target.position = existing_position.unwrap_or_else(|| {
                    let position = next_position;
                    next_position += 1;
                    position
                });
                imported += 1;
                (target, source_tasks.clone(), source_dependencies)
            }
            ProjectImportMode::Copy => {
                copied += 1;
                remap_project(
                    project,
                    &source_tasks,
                    &source_dependencies,
                    next_position,
                    &now,
                )
            }
        };
        let target_baselines = if selected.mode == ProjectImportMode::Replace {
            baseline_bundles(&source_baselines, &package.workspace.baseline_tasks)
        } else {
            remap_baselines(
                &source_baselines,
                &package.workspace.baseline_tasks,
                project,
                &source_tasks,
                &target_project,
                &target_tasks,
                &now,
            )
        };

        import_required_calendars(
            &mut transaction,
            &local,
            &package.workspace,
            &target_project,
            &target_tasks,
            &now,
            &mut calendar_map,
        )
        .await?;
        remap_calendars(&mut target_project, &mut target_tasks, &calendar_map);
        ensure_no_foreign_id_collisions(
            &mut transaction,
            &target_project,
            &target_tasks,
            &target_dependencies,
        )
        .await?;
        persistence::save_project_record(&mut transaction, &target_project)
            .await
            .map_err(|error| format!("Falha ao importar projeto: {error}"))?;
        for task in parent_first_tasks(&target_tasks)? {
            persistence::save_task_record(&mut transaction, task)
                .await
                .map_err(|error| format!("Falha ao importar tarefa: {error}"))?;
        }
        for dependency in &mut target_dependencies {
            persistence::save_dependency_record(&mut transaction, dependency)
                .await
                .map_err(|error| format!("Falha ao importar dependência: {error}"))?;
        }
        for baseline in &target_baselines {
            persistence::save_baseline_bundle_record(&mut transaction, baseline)
                .await
                .map_err(|error| format!("Falha ao importar baseline: {error}"))?;
        }
        if selected.mode == ProjectImportMode::Copy {
            next_position += 1;
        }
    }

    for template_id in &selection.template_ids {
        let bundle = template_bundle(&package.workspace, template_id)?;
        sqlx::query("DELETE FROM task_templates WHERE id = ?")
            .bind(template_id)
            .execute(&mut *transaction)
            .await
            .map_err(|error| format!("Falha ao substituir template: {error}"))?;
        persistence::save_template_bundle_record(&mut transaction, &bundle)
            .await
            .map_err(|error| format!("Falha ao importar template: {error}"))?;
    }
    persistence::cleanup_orphan_tags(&mut transaction)
        .await
        .map_err(|error| format!("Falha ao finalizar importação: {error}"))?;
    transaction
        .commit()
        .await
        .map_err(|error| format!("A importação foi cancelada sem alterações: {error}"))?;

    info!(
        "Chrono Project package imported: {} replaced/new projects, {} copied projects and {} templates",
        imported,
        copied,
        selection.template_ids.len()
    );

    Ok(ImportResult {
        backup_path: backup.path,
        imported_project_count: imported,
        copied_project_count: copied,
        imported_template_count: selection.template_ids.len(),
    })
}
