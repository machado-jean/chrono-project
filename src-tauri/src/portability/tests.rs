//! @module portability::tests
//! @area data-portability
//! @summary Unit and integration tests of the .chronoproject export, import and backup flow.

use std::path::{Path, PathBuf};

use sqlx::{sqlite::SqliteConnectOptions, SqlitePool};
use uuid::Uuid;
use zip::{write::SimpleFileOptions, CompressionMethod, ZipWriter};

use super::{
    export_workspace, import_package, inspect_package, publish_independent_copy, restore_backup,
    ImportSelection, ProjectImportMode, ProjectImportSelection,
};
use crate::{
    database::{
        CORE_SCHEMA, INITIAL_SCHEMA, PERSISTENT_GANTT_HISTORY_SCHEMA, PLAN_CONTROL_SCHEMA,
        PROJECT_CRITICAL_PATH_SCHEMA, REUSE_SCHEMA, SCHEDULING_SCHEMA, SUMMARY_PREDECESSORS_SCHEMA,
        TASK_COMPLETION_SCHEMA,
    },
    persistence::{
        self, BaselineBundleRecord, BaselineTaskRecord, DependencyRecord, DuplicationBundleRecord,
        ProjectBaselineRecord, ProjectRecord, TaskRecord, TaskTemplateBundleRecord,
        TaskTemplateDependencyRecord, TaskTemplateItemRecord, TaskTemplateRecord,
    },
};

struct TestDirectory(PathBuf);

impl TestDirectory {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!("chronoproject-test-{}", Uuid::new_v4()));
        std::fs::create_dir(&path).expect("test directory should be created");
        Self(path)
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TestDirectory {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

#[test]
fn independent_copy_publishes_validated_bytes_atomically() {
    let directory = TestDirectory::new();
    let source = directory.path().join("validated.tmp");
    let destination = directory.path().join("backup.sqlite");
    std::fs::write(&source, b"validated-backup").expect("source should be written");

    publish_independent_copy(&source, &destination).expect("copy should be published");

    assert_eq!(
        std::fs::read(&destination).expect("destination should be readable"),
        b"validated-backup"
    );
    assert!(!source.exists());
    assert_eq!(
        std::fs::read_dir(directory.path())
            .expect("directory should be readable")
            .count(),
        1,
        "no staging file should remain"
    );
}

async fn database(path: &Path) -> SqlitePool {
    let options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .foreign_keys(true);
    let pool = SqlitePool::connect_with(options)
        .await
        .expect("test database should open");
    for migration in [
        INITIAL_SCHEMA,
        CORE_SCHEMA,
        SCHEDULING_SCHEMA,
        REUSE_SCHEMA,
        PLAN_CONTROL_SCHEMA,
        SUMMARY_PREDECESSORS_SCHEMA,
        PERSISTENT_GANTT_HISTORY_SCHEMA,
        TASK_COMPLETION_SCHEMA,
        PROJECT_CRITICAL_PATH_SCHEMA,
    ] {
        sqlx::raw_sql(migration)
            .execute(&pool)
            .await
            .expect("migration should apply");
    }
    pool
}

async fn schema_four_database(path: &Path) -> SqlitePool {
    let options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .foreign_keys(true);
    let pool = SqlitePool::connect_with(options)
        .await
        .expect("schema 4 database should open");
    for migration in [INITIAL_SCHEMA, CORE_SCHEMA, SCHEDULING_SCHEMA, REUSE_SCHEMA] {
        sqlx::raw_sql(migration)
            .execute(&pool)
            .await
            .expect("schema 4 migration should apply");
    }
    pool
}

fn project(id: &str, name: &str, updated_at: &str) -> ProjectRecord {
    ProjectRecord {
        id: id.into(),
        name: name.into(),
        description: Some(format!("Descrição de {name}")),
        status: "ACTIVE".into(),
        calendar_id: "00000000-0000-4000-8000-000000000001".into(),
        position: 0,
        is_archived: false,
        critical_path_enabled: false,
        created_at: "2026-08-01T10:00:00Z".into(),
        updated_at: updated_at.into(),
    }
}

fn task(id: &str, project_id: &str, parent_id: Option<&str>, title: &str) -> TaskRecord {
    TaskRecord {
        id: id.into(),
        code: None,
        project_id: project_id.into(),
        parent_id: parent_id.map(Into::into),
        calendar_id: None,
        title: title.into(),
        description: None,
        status: "NOT_STARTED".into(),
        priority: "NORMAL".into(),
        progress: 0,
        start_date: Some("2026-08-31".into()),
        end_date: Some("2026-08-31".into()),
        duration_days: Some(1),
        deadline_date: Some("2026-09-05".into()),
        completed_date: None,
        scheduling_mode: "AUTO".into(),
        position: 0,
        assignee: None,
        notes: None,
        created_at: "2026-08-01T10:00:00Z".into(),
        updated_at: "2026-08-01T10:00:00Z".into(),
        tags: vec!["teste".into()],
    }
}

async fn seed_project(pool: &SqlitePool, project_id: &str, name: &str, updated_at: &str) {
    let first_id = format!("{project_id}-task-a");
    let second_id = format!("{project_id}-task-b");
    persistence::save_duplication_bundle(
        pool,
        &DuplicationBundleRecord {
            project: Some(project(project_id, name, updated_at)),
            tasks: vec![
                task(&first_id, project_id, None, "Preparar"),
                task(&second_id, project_id, None, "Executar"),
            ],
            dependencies: vec![DependencyRecord {
                id: format!("{project_id}-dependency"),
                project_id: project_id.into(),
                predecessor_id: first_id.clone(),
                successor_id: second_id.clone(),
                dependency_type: "FS".into(),
                lag_days: 1,
                created_at: "2026-08-01T10:00:00Z".into(),
                updated_at: "2026-08-01T10:00:00Z".into(),
            }],
        },
    )
    .await
    .expect("project should be seeded");
    persistence::save_baseline(
        pool,
        &BaselineBundleRecord {
            baseline: ProjectBaselineRecord {
                id: format!("{project_id}-baseline"),
                project_id: project_id.into(),
                name: "Linha de base inicial".into(),
                is_active: true,
                created_at: "2026-08-01T10:00:00Z".into(),
                replaced_at: None,
            },
            tasks: vec![
                BaselineTaskRecord {
                    baseline_id: format!("{project_id}-baseline"),
                    task_id: first_id.clone(),
                    title: "Preparar".into(),
                    outline: "1".into(),
                    start_date: Some("2026-08-31".into()),
                    end_date: Some("2026-08-31".into()),
                    duration_days: Some(1),
                    progress: 0,
                },
                BaselineTaskRecord {
                    baseline_id: format!("{project_id}-baseline"),
                    task_id: second_id.clone(),
                    title: "Executar".into(),
                    outline: "2".into(),
                    start_date: Some("2026-08-31".into()),
                    end_date: Some("2026-08-31".into()),
                    duration_days: Some(1),
                    progress: 0,
                },
            ],
        },
    )
    .await
    .expect("baseline should be seeded");
}

async fn seed_project_without_baseline(
    pool: &SqlitePool,
    project_id: &str,
    name: &str,
    updated_at: &str,
) {
    sqlx::query(
        "INSERT INTO projects (
            id, name, description, status, calendar_id, position, is_archived, created_at, updated_at
         ) VALUES (?, ?, NULL, 'ACTIVE', '00000000-0000-4000-8000-000000000001', 0, 0, ?, ?)",
    )
    .bind(project_id)
    .bind(name)
    .bind("2026-08-01T10:00:00Z")
    .bind(updated_at)
    .execute(pool)
    .await
    .expect("legacy project should be seeded");
    sqlx::query(
        "INSERT INTO tasks (
            id, project_id, title, status, priority, progress,
            start_date, end_date, duration_days, scheduling_mode,
            position, created_at, updated_at
         ) VALUES (?, ?, ?, 'NOT_STARTED', 'NORMAL', 0, ?, ?, 1, 'AUTO', 0, ?, ?)",
    )
    .bind(format!("{project_id}-task"))
    .bind(project_id)
    .bind("Tarefa preservada")
    .bind("2026-08-31")
    .bind("2026-08-31")
    .bind("2026-08-01T10:00:00Z")
    .bind("2026-08-01T10:00:00Z")
    .execute(pool)
    .await
    .expect("legacy task should be seeded");
}

async fn seed_template(pool: &SqlitePool, template_id: &str) {
    let first = format!("{template_id}-item-a");
    let second = format!("{template_id}-item-b");
    persistence::save_template_bundle(
        pool,
        &TaskTemplateBundleRecord {
            template: TaskTemplateRecord {
                id: template_id.into(),
                name: "Template de auditoria".into(),
                description: None,
                created_at: "2026-08-01T10:00:00Z".into(),
                updated_at: "2026-08-01T10:00:00Z".into(),
            },
            items: vec![
                TaskTemplateItemRecord {
                    id: first.clone(),
                    template_id: template_id.into(),
                    parent_id: None,
                    title: "Primeiro".into(),
                    description: None,
                    duration_days: Some(1),
                    priority: "NORMAL".into(),
                    initial_status: "NOT_STARTED".into(),
                    position: 0,
                    created_at: "2026-08-01T10:00:00Z".into(),
                    updated_at: "2026-08-01T10:00:00Z".into(),
                    tags: vec!["modelo".into()],
                },
                TaskTemplateItemRecord {
                    id: second.clone(),
                    template_id: template_id.into(),
                    parent_id: None,
                    title: "Segundo".into(),
                    description: None,
                    duration_days: Some(2),
                    priority: "HIGH".into(),
                    initial_status: "NOT_STARTED".into(),
                    position: 0,
                    created_at: "2026-08-01T10:00:00Z".into(),
                    updated_at: "2026-08-01T10:00:00Z".into(),
                    tags: vec![],
                },
            ],
            dependencies: vec![TaskTemplateDependencyRecord {
                id: format!("{template_id}-dependency"),
                template_id: template_id.into(),
                predecessor_id: first,
                successor_id: second,
                dependency_type: "FS".into(),
                lag_days: 0,
                created_at: "2026-08-01T10:00:00Z".into(),
                updated_at: "2026-08-01T10:00:00Z".into(),
            }],
        },
    )
    .await
    .expect("template should be seeded");
}

#[tokio::test]
async fn workspace_round_trip_is_semantically_equal() {
    let directory = TestDirectory::new();
    let source = database(&directory.path().join("source.sqlite")).await;
    seed_project(&source, "project-a", "Projeto A", "2026-08-20T10:00:00Z").await;
    seed_template(&source, "template-a").await;
    let expected = persistence::load_workspace(&source)
        .await
        .expect("source should load");
    let package = directory.path().join("workspace.chronoproject");
    export_workspace(&source, &package, &directory.path().join("staging"))
        .await
        .expect("workspace should export");

    let destination = database(&directory.path().join("destination.sqlite")).await;
    let preview = inspect_package(&destination, &package, &directory.path().join("inspect"))
        .await
        .expect("package should validate");
    import_package(
        &destination,
        &package,
        &directory.path().join("import"),
        &directory.path().join("backups"),
        &ImportSelection {
            projects: preview
                .projects
                .iter()
                .map(|project| ProjectImportSelection {
                    project_id: project.id.clone(),
                    mode: ProjectImportMode::Replace,
                })
                .collect(),
            template_ids: preview
                .templates
                .iter()
                .map(|template| template.id.clone())
                .collect(),
        },
    )
    .await
    .expect("workspace should import");
    let actual = persistence::load_workspace(&destination)
        .await
        .expect("destination should load");
    assert_eq!(
        serde_json::to_value((
            &actual.projects,
            &actual.tasks,
            &actual.dependencies,
            &actual.baselines,
            &actual.baseline_tasks,
            &actual.templates,
            &actual.template_items,
            &actual.template_dependencies,
        ))
        .expect("actual should serialize"),
        serde_json::to_value((
            &expected.projects,
            &expected.tasks,
            &expected.dependencies,
            &expected.baselines,
            &expected.baseline_tasks,
            &expected.templates,
            &expected.template_items,
            &expected.template_dependencies,
        ))
        .expect("expected should serialize")
    );
    assert_eq!(actual.calendars.len(), expected.calendars.len());
    for expected_calendar in &expected.calendars {
        let actual_calendar = actual
            .calendars
            .iter()
            .find(|calendar| calendar.id == expected_calendar.id)
            .expect("calendar identity should survive");
        assert!(super::calendars_equivalent(
            actual_calendar,
            expected_calendar
        ));
    }
}

#[tokio::test]
async fn reading_schema_four_uses_a_temporary_upgrade_without_mutating_source() {
    let directory = TestDirectory::new();
    let path = directory.path().join("legacy.sqlite");
    let source = schema_four_database(&path).await;
    seed_project_without_baseline(
        &source,
        "legacy-project",
        "Projeto legado",
        "2026-08-20T10:00:00Z",
    )
    .await;
    source.close().await;
    let hash_before = super::sha256_file(&path).expect("legacy hash should be readable");

    let workspace = super::load_validated_database(&path)
        .await
        .expect("schema 4 should load through a temporary upgrade");

    assert_eq!(workspace.projects.len(), 1);
    assert!(workspace.baselines.is_empty());
    assert_eq!(
        super::sha256_file(&path).expect("legacy hash should remain readable"),
        hash_before,
        "reading a legacy backup must not modify the selected file"
    );
}

#[tokio::test]
async fn selective_replace_preserves_unselected_local_project() {
    let directory = TestDirectory::new();
    let source = database(&directory.path().join("source.sqlite")).await;
    seed_project(
        &source,
        "project-a",
        "Projeto atualizado",
        "2026-08-20T10:00:00Z",
    )
    .await;
    seed_project(
        &source,
        "project-b",
        "Projeto B do pacote",
        "2026-08-20T10:00:00Z",
    )
    .await;
    let package = directory.path().join("workspace.chronoproject");
    export_workspace(&source, &package, &directory.path().join("staging"))
        .await
        .expect("workspace should export");

    let destination = database(&directory.path().join("destination.sqlite")).await;
    seed_project(
        &destination,
        "project-a",
        "Projeto antigo",
        "2026-08-01T10:00:00Z",
    )
    .await;
    seed_project(
        &destination,
        "project-local",
        "Somente local",
        "2026-08-01T10:00:00Z",
    )
    .await;
    import_package(
        &destination,
        &package,
        &directory.path().join("import"),
        &directory.path().join("backups"),
        &ImportSelection {
            projects: vec![ProjectImportSelection {
                project_id: "project-a".into(),
                mode: ProjectImportMode::Replace,
            }],
            template_ids: vec![],
        },
    )
    .await
    .expect("selected project should replace");
    let actual = persistence::load_workspace(&destination)
        .await
        .expect("workspace should load");
    assert_eq!(actual.projects.len(), 2);
    assert!(actual
        .projects
        .iter()
        .any(|project| project.id == "project-local"));
    assert_eq!(
        actual
            .projects
            .iter()
            .find(|project| project.id == "project-a")
            .map(|project| project.name.as_str()),
        Some("Projeto atualizado")
    );
    assert!(!actual
        .projects
        .iter()
        .any(|project| project.id == "project-b"));
}

#[tokio::test]
async fn importing_as_copy_remaps_internal_identifiers() {
    let directory = TestDirectory::new();
    let source = database(&directory.path().join("source.sqlite")).await;
    seed_project(&source, "project-a", "Projeto A", "2026-08-20T10:00:00Z").await;
    let package = directory.path().join("workspace.chronoproject");
    export_workspace(&source, &package, &directory.path().join("staging"))
        .await
        .expect("workspace should export");
    let destination = database(&directory.path().join("destination.sqlite")).await;
    seed_project(
        &destination,
        "project-a",
        "Projeto local",
        "2026-08-01T10:00:00Z",
    )
    .await;
    import_package(
        &destination,
        &package,
        &directory.path().join("import"),
        &directory.path().join("backups"),
        &ImportSelection {
            projects: vec![ProjectImportSelection {
                project_id: "project-a".into(),
                mode: ProjectImportMode::Copy,
            }],
            template_ids: vec![],
        },
    )
    .await
    .expect("copy should import");
    let actual = persistence::load_workspace(&destination)
        .await
        .expect("workspace should load");
    let copy = actual
        .projects
        .iter()
        .find(|project| project.id != "project-a")
        .expect("copy should exist");
    let copy_tasks: Vec<_> = actual
        .tasks
        .iter()
        .filter(|task| task.project_id == copy.id)
        .collect();
    let copy_dependency = actual
        .dependencies
        .iter()
        .find(|dependency| dependency.project_id == copy.id)
        .expect("dependency should be copied");
    assert_eq!(copy_tasks.len(), 2);
    assert!(copy_tasks
        .iter()
        .any(|task| task.id == copy_dependency.predecessor_id));
    assert!(copy_tasks
        .iter()
        .any(|task| task.id == copy_dependency.successor_id));
    let copy_baseline = actual
        .baselines
        .iter()
        .find(|baseline| baseline.project_id == copy.id)
        .expect("baseline should be copied");
    let copy_task_ids: std::collections::HashSet<_> =
        copy_tasks.iter().map(|task| task.id.as_str()).collect();
    assert_eq!(
        actual
            .baseline_tasks
            .iter()
            .filter(|task| task.baseline_id == copy_baseline.id)
            .count(),
        2
    );
    assert!(actual
        .baseline_tasks
        .iter()
        .filter(|task| task.baseline_id == copy_baseline.id)
        .all(|task| copy_task_ids.contains(task.task_id.as_str())));
    assert!(copy.name.ends_with("— importado"));
}

#[tokio::test]
async fn unexpected_zip_entry_is_rejected_before_writing() {
    let directory = TestDirectory::new();
    let source = database(&directory.path().join("source.sqlite")).await;
    seed_project(&source, "project-a", "Projeto A", "2026-08-20T10:00:00Z").await;
    let package = directory.path().join("workspace.chronoproject");
    export_workspace(&source, &package, &directory.path().join("staging"))
        .await
        .expect("workspace should export");
    {
        let file = std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .open(&package)
            .expect("package should open");
        let mut writer = ZipWriter::new_append(file).expect("zip should append");
        writer
            .start_file(
                "../unsafe.txt",
                SimpleFileOptions::default().compression_method(CompressionMethod::Stored),
            )
            .expect("entry should start");
        std::io::Write::write_all(&mut writer, b"unsafe").expect("entry should write");
        writer.finish().expect("zip should finish");
    }
    let destination = database(&directory.path().join("destination.sqlite")).await;
    let result = inspect_package(&destination, &package, &directory.path().join("inspect")).await;
    assert!(result.is_err());
    assert!(persistence::load_workspace(&destination)
        .await
        .expect("destination should load")
        .projects
        .is_empty());
}

#[tokio::test]
async fn import_rolls_back_every_selection_when_a_late_template_fails() {
    let directory = TestDirectory::new();
    let source = database(&directory.path().join("source.sqlite")).await;
    seed_project(&source, "project-a", "Projeto A", "2026-08-20T10:00:00Z").await;
    seed_template(&source, "template-a").await;
    let package = directory.path().join("workspace.chronoproject");
    export_workspace(&source, &package, &directory.path().join("staging"))
        .await
        .expect("workspace should export");

    let destination = database(&directory.path().join("destination.sqlite")).await;
    persistence::save_template_bundle(
        &destination,
        &TaskTemplateBundleRecord {
            template: TaskTemplateRecord {
                id: "template-local".into(),
                name: "Template local".into(),
                description: None,
                created_at: "2026-08-01T10:00:00Z".into(),
                updated_at: "2026-08-01T10:00:00Z".into(),
            },
            items: vec![TaskTemplateItemRecord {
                id: "template-a-item-a".into(),
                template_id: "template-local".into(),
                parent_id: None,
                title: "Colisão intencional".into(),
                description: None,
                duration_days: Some(1),
                priority: "NORMAL".into(),
                initial_status: "NOT_STARTED".into(),
                position: 0,
                created_at: "2026-08-01T10:00:00Z".into(),
                updated_at: "2026-08-01T10:00:00Z".into(),
                tags: vec![],
            }],
            dependencies: vec![],
        },
    )
    .await
    .expect("local collision fixture should exist");
    let backups = directory.path().join("backups");
    let result = import_package(
        &destination,
        &package,
        &directory.path().join("import"),
        &backups,
        &ImportSelection {
            projects: vec![ProjectImportSelection {
                project_id: "project-a".into(),
                mode: ProjectImportMode::Replace,
            }],
            template_ids: vec!["template-a".into()],
        },
    )
    .await;
    assert!(result.is_err());
    let actual = persistence::load_workspace(&destination)
        .await
        .expect("destination should load");
    assert!(
        actual.projects.is_empty(),
        "the earlier project insert must roll back"
    );
    assert_eq!(actual.templates.len(), 1);
    assert!(std::fs::read_dir(&backups)
        .expect("backup directory should exist")
        .next()
        .is_some());
}

#[tokio::test]
async fn verified_backup_restores_complete_workspace() {
    let directory = TestDirectory::new();
    let pool = database(&directory.path().join("workspace.sqlite")).await;
    seed_project(&pool, "project-a", "Antes", "2026-08-01T10:00:00Z").await;
    let backup = super::create_backup(&pool, &directory.path().join("backups"), "manual")
        .await
        .expect("backup should succeed");
    persistence::delete_project(&pool, "project-a")
        .await
        .expect("project should delete");
    seed_project(&pool, "project-b", "Depois", "2026-08-20T10:00:00Z").await;
    let result = restore_backup(
        &pool,
        Path::new(&backup.path),
        &directory.path().join("backups"),
    )
    .await
    .expect("restore should succeed");
    let actual = persistence::load_workspace(&pool)
        .await
        .expect("workspace should load");
    assert_eq!(result.project_count, 1);
    assert!(actual
        .projects
        .iter()
        .any(|project| project.id == "project-a"));
    assert!(!actual
        .projects
        .iter()
        .any(|project| project.id == "project-b"));
    assert!(Path::new(&result.safety_backup_path).exists());
}
