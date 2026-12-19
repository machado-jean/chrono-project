//! @module portability::remap
//! @area data-portability
//! @summary Remapping of baselines, projects, calendars and templates into the destination workspace.

use super::*;

pub(super) fn baseline_bundles(
    baselines: &[ProjectBaselineRecord],
    tasks: &[BaselineTaskRecord],
) -> Vec<BaselineBundleRecord> {
    baselines
        .iter()
        .map(|baseline| BaselineBundleRecord {
            baseline: baseline.clone(),
            tasks: tasks
                .iter()
                .filter(|task| task.baseline_id == baseline.id)
                .cloned()
                .collect(),
        })
        .collect()
}

pub(super) fn remap_baselines(
    baselines: &[ProjectBaselineRecord],
    baseline_tasks: &[BaselineTaskRecord],
    _source_project: &ProjectRecord,
    source_tasks: &[TaskRecord],
    target_project: &ProjectRecord,
    target_tasks: &[TaskRecord],
    _now: &str,
) -> Vec<BaselineBundleRecord> {
    let task_ids: HashMap<_, _> = source_tasks
        .iter()
        .zip(target_tasks)
        .map(|(source, target)| (source.id.clone(), target.id.clone()))
        .collect();
    baselines
        .iter()
        .map(|baseline| {
            let baseline_id = Uuid::new_v4().to_string();
            let mut baseline_copy = baseline.clone();
            baseline_copy.id = baseline_id.clone();
            baseline_copy.project_id = target_project.id.clone();
            let tasks = baseline_tasks
                .iter()
                .filter(|task| task.baseline_id == baseline.id)
                .filter_map(|task| {
                    task_ids.get(&task.task_id).map(|task_id| {
                        let mut copy = task.clone();
                        copy.baseline_id = baseline_id.clone();
                        copy.task_id = task_id.clone();
                        copy
                    })
                })
                .collect();
            BaselineBundleRecord {
                baseline: baseline_copy,
                tasks,
            }
        })
        .collect()
}

pub(super) fn remap_project(
    project: &ProjectRecord,
    tasks: &[TaskRecord],
    dependencies: &[DependencyRecord],
    position: i64,
    now: &str,
) -> (ProjectRecord, Vec<TaskRecord>, Vec<DependencyRecord>) {
    let project_id = Uuid::new_v4().to_string();
    let task_ids: HashMap<_, _> = tasks
        .iter()
        .map(|task| (task.id.clone(), Uuid::new_v4().to_string()))
        .collect();
    let mut project_copy = project.clone();
    project_copy.id = project_id.clone();
    project_copy.name = format!("{} — importado", project.name);
    project_copy.position = position;
    project_copy.created_at = now.into();
    project_copy.updated_at = now.into();
    let task_copies = tasks
        .iter()
        .map(|task| {
            let mut copy = task.clone();
            copy.id = task_ids[&task.id].clone();
            copy.project_id = project_id.clone();
            copy.parent_id = task
                .parent_id
                .as_ref()
                .map(|parent| task_ids[parent].clone());
            copy.created_at = now.into();
            copy.updated_at = now.into();
            copy
        })
        .collect();
    let dependency_copies = dependencies
        .iter()
        .map(|dependency| {
            let mut copy = dependency.clone();
            copy.id = Uuid::new_v4().to_string();
            copy.project_id = project_id.clone();
            copy.predecessor_id = task_ids[&dependency.predecessor_id].clone();
            copy.successor_id = task_ids[&dependency.successor_id].clone();
            copy.created_at = now.into();
            copy.updated_at = now.into();
            copy
        })
        .collect();
    (project_copy, task_copies, dependency_copies)
}

pub(super) async fn import_required_calendars(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    local: &WorkspaceData,
    source: &WorkspaceData,
    project: &ProjectRecord,
    tasks: &[TaskRecord],
    now: &str,
    mapping: &mut HashMap<String, String>,
) -> PortabilityResult<()> {
    let mut required = HashSet::from([project.calendar_id.clone()]);
    required.extend(tasks.iter().filter_map(|task| task.calendar_id.clone()));
    for calendar_id in required {
        if mapping.contains_key(&calendar_id) {
            continue;
        }
        let incoming = source
            .calendars
            .iter()
            .find(|calendar| calendar.id == calendar_id)
            .ok_or_else(|| format!("Calendário {calendar_id} ausente no pacote."))?;
        match local
            .calendars
            .iter()
            .find(|calendar| calendar.id == calendar_id)
        {
            None => {
                persistence::save_calendar_record(transaction, incoming)
                    .await
                    .map_err(|error| format!("Falha ao importar calendário: {error}"))?;
                mapping.insert(calendar_id.clone(), calendar_id);
            }
            Some(existing) if calendars_equivalent(existing, incoming) => {
                mapping.insert(calendar_id.clone(), calendar_id);
            }
            Some(_) => {
                let new_id = Uuid::new_v4().to_string();
                let mut copy = incoming.clone();
                copy.id = new_id.clone();
                copy.name = format!("{} — importado", copy.name);
                copy.is_default = false;
                copy.created_at = now.into();
                copy.updated_at = now.into();
                for exception in &mut copy.exceptions {
                    exception.id = Uuid::new_v4().to_string();
                    exception.calendar_id = new_id.clone();
                    exception.created_at = now.into();
                    exception.updated_at = now.into();
                }
                persistence::save_calendar_record(transaction, &copy)
                    .await
                    .map_err(|error| format!("Falha ao copiar calendário: {error}"))?;
                mapping.insert(calendar_id, new_id);
            }
        }
    }
    Ok(())
}

pub(super) fn calendars_equivalent(left: &CalendarRecord, right: &CalendarRecord) -> bool {
    left.name == right.name
        && left.working_days == right.working_days
        && left.exceptions.len() == right.exceptions.len()
        && left.exceptions.iter().all(|exception| {
            right.exceptions.iter().any(|candidate| {
                exception.date == candidate.date
                    && exception.is_working_day == candidate.is_working_day
                    && exception.name == candidate.name
            })
        })
}

pub(super) fn remap_calendars(
    project: &mut ProjectRecord,
    tasks: &mut [TaskRecord],
    mapping: &HashMap<String, String>,
) {
    if let Some(mapped) = mapping.get(&project.calendar_id) {
        project.calendar_id = mapped.clone();
    }
    for task in tasks {
        if let Some(mapped) = task.calendar_id.as_ref().and_then(|id| mapping.get(id)) {
            task.calendar_id = Some(mapped.clone());
        }
    }
}

pub(super) async fn ensure_no_foreign_id_collisions(
    transaction: &mut sqlx::Transaction<'_, sqlx::Sqlite>,
    project: &ProjectRecord,
    tasks: &[TaskRecord],
    dependencies: &[DependencyRecord],
) -> PortabilityResult<()> {
    for task in tasks {
        let collision: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM tasks WHERE id = ? AND project_id <> ?")
                .bind(&task.id)
                .bind(&project.id)
                .fetch_one(&mut **transaction)
                .await
                .map_err(|error| format!("Falha ao validar identidades: {error}"))?;
        if collision != 0 {
            return Err(format!(
                "O UUID da tarefa {} já pertence a outro projeto.",
                task.id
            ));
        }
    }
    for dependency in dependencies {
        let collision: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM task_dependencies WHERE id = ? AND project_id <> ?",
        )
        .bind(&dependency.id)
        .bind(&project.id)
        .fetch_one(&mut **transaction)
        .await
        .map_err(|error| format!("Falha ao validar identidades: {error}"))?;
        if collision != 0 {
            return Err(format!(
                "O UUID da dependência {} já pertence a outro projeto.",
                dependency.id
            ));
        }
    }
    Ok(())
}

pub(super) fn template_bundle(
    workspace: &WorkspaceData,
    template_id: &str,
) -> PortabilityResult<TaskTemplateBundleRecord> {
    let template = workspace
        .templates
        .iter()
        .find(|template| template.id == template_id)
        .cloned()
        .ok_or_else(|| format!("Template {template_id} ausente."))?;
    Ok(TaskTemplateBundleRecord {
        template,
        items: workspace
            .template_items
            .iter()
            .filter(|item| item.template_id == template_id)
            .cloned()
            .collect(),
        dependencies: workspace
            .template_dependencies
            .iter()
            .filter(|dependency| dependency.template_id == template_id)
            .cloned()
            .collect(),
    })
}
