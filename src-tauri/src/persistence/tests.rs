//! @module persistence::tests
//! @area persistence
//! @summary SQLite persistence tests for workspace, projects, tasks, baselines, templates and Gantt history.

use sqlx::sqlite::SqlitePoolOptions;
use sqlx::SqlitePool;

use super::{
    apply_schedule_changes, delete_project, delete_project_baselines, delete_task_tree,
    delete_template, load_gantt_history, load_workspace, reorder_projects, reorder_tasks,
    save_baseline, save_calendar, save_duplication_bundle, save_gantt_history, save_project,
    save_task, save_template_bundle, BaselineBundleRecord, BaselineTaskRecord,
    CalendarExceptionRecord, CalendarRecord, DependencyRecord, DuplicationBundleRecord,
    GanttHistoryStateRecord, ProjectBaselineRecord, ProjectRecord, ScheduleChangeSetRecord,
    TaskRecord, TaskTemplateBundleRecord, TaskTemplateDependencyRecord, TaskTemplateItemRecord,
    TaskTemplateRecord,
};
use crate::database::{
    CORE_SCHEMA, INITIAL_SCHEMA, PERSISTENT_GANTT_HISTORY_SCHEMA, PLAN_CONTROL_SCHEMA,
    PROJECT_CRITICAL_PATH_SCHEMA, REUSE_SCHEMA, SCHEDULING_SCHEMA, SUMMARY_PREDECESSORS_SCHEMA,
    TASK_COMPLETION_SCHEMA,
};

const PROJECT_ID: &str = "10000000-0000-4000-8000-000000000001";
const TASK_ID: &str = "20000000-0000-4000-8000-000000000001";
const CHILD_ID: &str = "20000000-0000-4000-8000-000000000002";
const NOW: &str = "2026-08-27T15:00:00.000Z";

async fn database() -> SqlitePool {
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect("sqlite::memory:")
        .await
        .expect("in-memory SQLite should open");
    sqlx::raw_sql(INITIAL_SCHEMA)
        .execute(&pool)
        .await
        .expect("initial migration should execute");
    sqlx::raw_sql(CORE_SCHEMA)
        .execute(&pool)
        .await
        .expect("core migration should execute");
    sqlx::raw_sql(SCHEDULING_SCHEMA)
        .execute(&pool)
        .await
        .expect("scheduling migration should execute");
    sqlx::raw_sql(REUSE_SCHEMA)
        .execute(&pool)
        .await
        .expect("reuse migration should execute");
    sqlx::raw_sql(PLAN_CONTROL_SCHEMA)
        .execute(&pool)
        .await
        .expect("plan control migration should execute");
    sqlx::raw_sql(SUMMARY_PREDECESSORS_SCHEMA)
        .execute(&pool)
        .await
        .expect("summary predecessor migration should execute");
    sqlx::raw_sql(PERSISTENT_GANTT_HISTORY_SCHEMA)
        .execute(&pool)
        .await
        .expect("persistent Gantt history migration should execute");
    sqlx::raw_sql(TASK_COMPLETION_SCHEMA)
        .execute(&pool)
        .await
        .expect("task completion migration should execute");
    sqlx::raw_sql(PROJECT_CRITICAL_PATH_SCHEMA)
        .execute(&pool)
        .await
        .expect("project critical path migration should execute");
    pool
}

#[tokio::test]
async fn persists_gantt_history_and_deletes_it_with_the_project() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    let state = GanttHistoryStateRecord {
        project_id: PROJECT_ID.into(),
        undo_entries: serde_json::json!([{"label": "Cronograma"}]),
        redo_entries: serde_json::json!([]),
        updated_at: NOW.into(),
    };
    save_gantt_history(&pool, &state)
        .await
        .expect("history should save");
    let loaded = load_gantt_history(&pool, PROJECT_ID)
        .await
        .expect("history should load");
    assert_eq!(loaded.undo_entries, state.undo_entries);

    delete_project(&pool, PROJECT_ID)
        .await
        .expect("project should delete");
    let deleted = load_gantt_history(&pool, PROJECT_ID)
        .await
        .expect("empty history should load");
    assert_eq!(deleted.undo_entries, serde_json::json!([]));
}

fn project() -> ProjectRecord {
    ProjectRecord {
        id: PROJECT_ID.into(),
        name: "Projeto Alfa".into(),
        description: None,
        status: "ACTIVE".into(),
        calendar_id: "00000000-0000-4000-8000-000000000001".into(),
        position: 0,
        is_archived: false,
        critical_path_enabled: false,
        created_at: NOW.into(),
        updated_at: NOW.into(),
    }
}

fn task(id: &str, parent_id: Option<&str>) -> TaskRecord {
    TaskRecord {
        id: id.into(),
        code: None,
        project_id: PROJECT_ID.into(),
        parent_id: parent_id.map(str::to_owned),
        calendar_id: None,
        title: "Tarefa".into(),
        description: None,
        status: "NOT_STARTED".into(),
        priority: "NORMAL".into(),
        progress: 0,
        start_date: None,
        end_date: None,
        duration_days: None,
        deadline_date: None,
        completed_date: None,
        scheduling_mode: "AUTO".into(),
        position: 0,
        assignee: None,
        notes: None,
        created_at: NOW.into(),
        updated_at: NOW.into(),
        tags: vec!["Operação".into(), "Crítica".into()],
    }
}

fn dependency() -> DependencyRecord {
    DependencyRecord {
        id: "40000000-0000-4000-8000-000000000001".into(),
        project_id: PROJECT_ID.into(),
        predecessor_id: TASK_ID.into(),
        successor_id: CHILD_ID.into(),
        dependency_type: "FS".into(),
        lag_days: 0,
        created_at: NOW.into(),
        updated_at: NOW.into(),
    }
}

fn template_bundle() -> TaskTemplateBundleRecord {
    let template_id = "60000000-0000-4000-8000-000000000001";
    let root_id = "70000000-0000-4000-8000-000000000001";
    let first_id = "70000000-0000-4000-8000-000000000002";
    let second_id = "70000000-0000-4000-8000-000000000003";
    TaskTemplateBundleRecord {
        template: TaskTemplateRecord {
            id: template_id.into(),
            name: "Entrega padrão".into(),
            description: Some("Estrutura reutilizável".into()),
            created_at: NOW.into(),
            updated_at: NOW.into(),
        },
        items: vec![
            TaskTemplateItemRecord {
                id: root_id.into(),
                template_id: template_id.into(),
                parent_id: None,
                title: "Entrega".into(),
                description: None,
                duration_days: None,
                priority: "NORMAL".into(),
                initial_status: "NOT_STARTED".into(),
                position: 0,
                created_at: NOW.into(),
                updated_at: NOW.into(),
                tags: vec![],
            },
            TaskTemplateItemRecord {
                id: first_id.into(),
                template_id: template_id.into(),
                parent_id: Some(root_id.into()),
                title: "Preparar".into(),
                description: None,
                duration_days: Some(1),
                priority: "HIGH".into(),
                initial_status: "NOT_STARTED".into(),
                position: 0,
                created_at: NOW.into(),
                updated_at: NOW.into(),
                tags: vec!["Modelo".into()],
            },
            TaskTemplateItemRecord {
                id: second_id.into(),
                template_id: template_id.into(),
                parent_id: Some(root_id.into()),
                title: "Executar".into(),
                description: None,
                duration_days: Some(2),
                priority: "NORMAL".into(),
                initial_status: "NOT_STARTED".into(),
                position: 1,
                created_at: NOW.into(),
                updated_at: NOW.into(),
                tags: vec!["Modelo".into()],
            },
        ],
        dependencies: vec![TaskTemplateDependencyRecord {
            id: "80000000-0000-4000-8000-000000000001".into(),
            template_id: template_id.into(),
            predecessor_id: first_id.into(),
            successor_id: second_id.into(),
            dependency_type: "FS".into(),
            lag_days: 1,
            created_at: NOW.into(),
            updated_at: NOW.into(),
        }],
    }
}

#[tokio::test]
async fn saves_and_loads_project_task_and_tags() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &task(TASK_ID, None))
        .await
        .expect("task should save");

    let workspace = load_workspace(&pool).await.expect("workspace should load");

    assert_eq!(workspace.projects.len(), 1);
    assert_eq!(workspace.tasks.len(), 1);
    assert_eq!(workspace.tasks[0].tags, vec!["Crítica", "Operação"]);
    assert_eq!(workspace.calendars[0].working_days, vec![1, 2, 3, 4, 5]);
}

#[tokio::test]
async fn deletes_task_tree_and_orphan_tags_transactionally() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &task(TASK_ID, None))
        .await
        .expect("parent should save");
    save_task(&pool, &task(CHILD_ID, Some(TASK_ID)))
        .await
        .expect("child should save");

    delete_task_tree(&pool, TASK_ID)
        .await
        .expect("tree should delete");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    let tag_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM tags")
        .fetch_one(&pool)
        .await
        .expect("tag count should load");
    assert!(workspace.tasks.is_empty());
    assert_eq!(tag_count, 0);
}

#[tokio::test]
async fn deleting_project_cascades_tasks() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &task(TASK_ID, None))
        .await
        .expect("task should save");

    delete_project(&pool, PROJECT_ID)
        .await
        .expect("project should delete");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert!(workspace.projects.is_empty());
    assert!(workspace.tasks.is_empty());
}

#[tokio::test]
async fn reorders_projects_and_sibling_tasks_transactionally() {
    let pool = database().await;
    let first_project = project();
    let mut second_project = project();
    second_project.id = "10000000-0000-4000-8000-000000000002".into();
    second_project.name = "Projeto Beta".into();
    second_project.position = 1;
    save_project(&pool, &first_project)
        .await
        .expect("first project should save");
    save_project(&pool, &second_project)
        .await
        .expect("second project should save");

    let first_task = task(TASK_ID, None);
    let mut second_task = task(CHILD_ID, None);
    second_task.position = 1;
    save_task(&pool, &first_task)
        .await
        .expect("first task should save");
    save_task(&pool, &second_task)
        .await
        .expect("second task should save");

    reorder_projects(
        &pool,
        &[second_project.id.clone(), first_project.id.clone()],
    )
    .await
    .expect("projects should reorder");
    reorder_tasks(&pool, &[second_task.id.clone(), first_task.id.clone()])
        .await
        .expect("tasks should reorder");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.projects[0].id, second_project.id);
    assert_eq!(workspace.tasks[0].id, second_task.id);
}

#[tokio::test]
async fn saves_calendar_exceptions_and_task_calendar_override() {
    let pool = database().await;
    let calendar = CalendarRecord {
        id: "50000000-0000-4000-8000-000000000001".into(),
        name: "Operação especial".into(),
        is_default: false,
        created_at: NOW.into(),
        updated_at: NOW.into(),
        working_days: vec![1, 2, 3, 4, 5, 6],
        exceptions: vec![CalendarExceptionRecord {
            id: "30000000-0000-4000-8000-000000000001".into(),
            calendar_id: "50000000-0000-4000-8000-000000000001".into(),
            date: "2026-09-07".into(),
            is_working_day: false,
            name: Some("Feriado".into()),
            created_at: NOW.into(),
            updated_at: NOW.into(),
        }],
    };
    save_calendar(&pool, &calendar)
        .await
        .expect("calendar should save");
    let mut saved_task = task(TASK_ID, None);
    saved_task.calendar_id = Some(calendar.id.clone());
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &saved_task)
        .await
        .expect("task should save");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    let loaded_calendar = workspace
        .calendars
        .iter()
        .find(|candidate| candidate.id == calendar.id)
        .expect("saved calendar should load");
    assert_eq!(loaded_calendar.working_days, vec![1, 2, 3, 4, 5, 6]);
    assert_eq!(
        loaded_calendar.exceptions[0].name.as_deref(),
        Some("Feriado")
    );
    assert_eq!(workspace.tasks[0].calendar_id, Some(calendar.id));
}

#[tokio::test]
async fn persists_dependency_and_schedule_changes_atomically() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    let predecessor = task(TASK_ID, None);
    let successor = task(CHILD_ID, None);
    save_task(&pool, &predecessor)
        .await
        .expect("predecessor should save");
    save_task(&pool, &successor)
        .await
        .expect("successor should save");
    let mut scheduled_successor = successor.clone();
    scheduled_successor.start_date = Some("2026-08-31".into());
    scheduled_successor.end_date = Some("2026-08-31".into());
    scheduled_successor.duration_days = Some(1);

    apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![scheduled_successor],
            dependencies_to_save: vec![dependency()],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await
    .expect("schedule should save atomically");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.dependencies.len(), 1);
    assert_eq!(
        workspace
            .tasks
            .iter()
            .find(|task| task.id == CHILD_ID)
            .and_then(|task| task.start_date.as_deref()),
        Some("2026-08-31")
    );
}

#[tokio::test]
async fn rolls_back_all_task_changes_when_one_change_is_invalid() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    let predecessor = task(TASK_ID, None);
    let successor = task(CHILD_ID, None);
    save_task(&pool, &predecessor)
        .await
        .expect("predecessor should save");
    save_task(&pool, &successor)
        .await
        .expect("successor should save");
    let mut valid_change = predecessor.clone();
    valid_change.progress = 50;
    let mut invalid_change = successor.clone();
    invalid_change.progress = 101;

    let result = apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![valid_change, invalid_change],
            dependencies_to_save: vec![],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await;
    assert!(result.is_err());

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert!(workspace.tasks.iter().all(|task| task.progress == 0));
}

#[tokio::test]
async fn allows_summary_predecessor_and_rejects_summary_successor() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    let predecessor = task(TASK_ID, None);
    let successor = task(CHILD_ID, None);
    save_task(&pool, &predecessor)
        .await
        .expect("predecessor should save");
    save_task(&pool, &successor)
        .await
        .expect("successor should save");

    let mut unsupported = dependency();
    unsupported.dependency_type = "SS".into();
    let unsupported_result = apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![],
            dependencies_to_save: vec![unsupported],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await;
    assert!(unsupported_result.is_err());

    let summary_child = TaskRecord {
        parent_id: Some(TASK_ID.into()),
        ..successor
    };
    save_task(&pool, &summary_child)
        .await
        .expect("child should make predecessor a summary task");
    apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![],
            dependencies_to_save: vec![dependency()],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await
    .expect("summary predecessor should save");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.dependencies.len(), 1);

    apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![],
            dependencies_to_save: vec![],
            dependency_ids_to_delete: vec![dependency().id],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await
    .expect("dependency should be removable");
    let successor_child = task("20000000-0000-4000-8000-000000000003", Some(CHILD_ID));
    save_task(&pool, &successor_child)
        .await
        .expect("successor should become a summary while it has no dependency");
    let summary_successor_result = apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![],
            dependencies_to_save: vec![dependency()],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await;
    assert!(summary_successor_result.is_err());

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert!(workspace.dependencies.is_empty());
}

#[tokio::test]
async fn transfers_dependencies_before_turning_a_task_into_a_summary() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &task(TASK_ID, None))
        .await
        .expect("predecessor should save");
    save_task(&pool, &task(CHILD_ID, None))
        .await
        .expect("successor should save");
    let original = dependency();
    apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![],
            dependencies_to_save: vec![original.clone()],
            dependency_ids_to_delete: vec![],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await
    .expect("dependency should save");

    let leaf_id = "20000000-0000-4000-8000-000000000003";
    let mut transferred = original.clone();
    transferred.predecessor_id = leaf_id.into();
    apply_schedule_changes(
        &pool,
        &ScheduleChangeSetRecord {
            calendars_to_save: vec![],
            tasks: vec![task(leaf_id, Some(TASK_ID))],
            dependencies_to_save: vec![transferred],
            dependency_ids_to_delete: vec![original.id],
            task_tree_ids_to_delete: vec![],
        },
    )
    .await
    .expect("conversion and transfer should be atomic");

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.tasks.len(), 3);
    assert_eq!(workspace.dependencies.len(), 1);
    assert_eq!(workspace.dependencies[0].predecessor_id, leaf_id);
}

#[tokio::test]
async fn saves_loads_and_deletes_template_bundle_transactionally() {
    let pool = database().await;
    let bundle = template_bundle();

    save_template_bundle(&pool, &bundle)
        .await
        .expect("template bundle should save");
    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.templates.len(), 1);
    assert_eq!(workspace.template_items.len(), 3);
    assert_eq!(workspace.template_dependencies.len(), 1);
    assert_eq!(workspace.template_items[1].tags, vec!["Modelo"]);

    delete_template(&pool, &bundle.template.id)
        .await
        .expect("template should delete");
    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert!(workspace.templates.is_empty());
    assert!(workspace.template_items.is_empty());
    assert!(workspace.template_dependencies.is_empty());
    let tag_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM tags")
        .fetch_one(&pool)
        .await
        .expect("tag count should load");
    assert_eq!(tag_count, 0);
}

#[tokio::test]
async fn duplication_bundle_rolls_back_project_tasks_and_relations_together() {
    let pool = database().await;
    let duplicated_project = project();
    let predecessor = task(TASK_ID, None);
    let successor = task(CHILD_ID, None);
    let mut invalid_dependency = dependency();
    invalid_dependency.successor_id = "20000000-0000-4000-8000-999999999999".into();

    let result = save_duplication_bundle(
        &pool,
        &DuplicationBundleRecord {
            project: Some(duplicated_project),
            tasks: vec![predecessor, successor],
            dependencies: vec![invalid_dependency],
        },
    )
    .await;
    assert!(result.is_err());

    let project_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM projects")
        .fetch_one(&pool)
        .await
        .expect("project count should load");
    let task_count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM tasks")
        .fetch_one(&pool)
        .await
        .expect("task count should load");
    assert_eq!(project_count, 0);
    assert_eq!(task_count, 0);
}

#[tokio::test]
async fn replaces_active_baseline_without_losing_history() {
    let pool = database().await;
    save_project(&pool, &project())
        .await
        .expect("project should save");
    save_task(&pool, &task(TASK_ID, None))
        .await
        .expect("task should save");

    for (index, name) in ["Plano inicial", "Plano revisado"].iter().enumerate() {
        let baseline_id = format!("50000000-0000-4000-8000-{:012}", index + 1);
        let timestamp = format!("2026-09-1{}T12:00:00.000Z", index);
        save_baseline(
            &pool,
            &BaselineBundleRecord {
                baseline: ProjectBaselineRecord {
                    id: baseline_id.clone(),
                    project_id: PROJECT_ID.into(),
                    name: (*name).into(),
                    is_active: true,
                    created_at: timestamp,
                    replaced_at: None,
                },
                tasks: vec![BaselineTaskRecord {
                    baseline_id,
                    task_id: TASK_ID.into(),
                    title: "Tarefa".into(),
                    outline: "1".into(),
                    start_date: None,
                    end_date: None,
                    duration_days: None,
                    progress: 0,
                }],
            },
        )
        .await
        .expect("baseline should save");
    }

    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert_eq!(workspace.baselines.len(), 2);
    assert_eq!(
        workspace
            .baselines
            .iter()
            .filter(|item| item.is_active)
            .count(),
        1
    );
    assert_eq!(workspace.baseline_tasks.len(), 2);
    assert!(workspace
        .baselines
        .iter()
        .any(|item| item.replaced_at.is_some()));

    delete_project_baselines(&pool, PROJECT_ID)
        .await
        .expect("project baselines should delete");
    let workspace = load_workspace(&pool).await.expect("workspace should load");
    assert!(workspace.baselines.is_empty());
    assert!(workspace.baseline_tasks.is_empty());
    assert_eq!(workspace.tasks.len(), 1, "tasks must remain untouched");
}
