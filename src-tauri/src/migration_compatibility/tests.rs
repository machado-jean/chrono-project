//! @module migration_compatibility::tests
//! @area persistence
//! @summary Tests of migration checksum compatibility and development database recovery.

use std::{borrow::Cow, path::Path, time::SystemTime};

use sqlx::{Connection, SqliteConnection};

use super::{
    checksum_as_hex, known_legacy_scheduling_schema, migration_checksum,
    prepare_shared_development_database, repair_known_migration_drift, DevelopmentDatabaseOutcome,
    MigrationCompatibilityOutcome,
};
use crate::database::{CORE_SCHEMA, INITIAL_SCHEMA, SCHEDULING_SCHEMA};

const MIGRATIONS_TABLE: &str = r#"
        CREATE TABLE _sqlx_migrations (
            version BIGINT PRIMARY KEY,
            description TEXT NOT NULL,
            installed_on TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            success BOOLEAN NOT NULL,
            checksum BLOB NOT NULL,
            execution_time BIGINT NOT NULL
        );
    "#;

struct TestWorkspace {
    root: std::path::PathBuf,
    database: std::path::PathBuf,
    backups: std::path::PathBuf,
}

impl TestWorkspace {
    fn new(label: &str) -> Self {
        let unique = SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .expect("test clock should be after the Unix epoch")
            .as_nanos();
        let root = std::env::temp_dir().join(format!(
            "chronoproject-migration-compatibility-{label}-{}-{unique}",
            std::process::id()
        ));
        std::fs::create_dir_all(&root).expect("test workspace should be created");
        Self {
            database: root.join("chronoproject.sqlite"),
            backups: root.join("backups"),
            root,
        }
    }
}

impl Drop for TestWorkspace {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

async fn create_database(path: &Path, scheduling_schema: &str, scheduling_checksum: Vec<u8>) {
    let options = sqlx::sqlite::SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .foreign_keys(true);
    let mut database = SqliteConnection::connect_with(&options)
        .await
        .expect("test database should open");
    sqlx::raw_sql(MIGRATIONS_TABLE)
        .execute(&mut database)
        .await
        .expect("migration table should be created");

    for (version, description, schema, checksum) in [
        (
            1_i64,
            "create application metadata",
            INITIAL_SCHEMA,
            migration_checksum(Cow::Borrowed(INITIAL_SCHEMA)),
        ),
        (
            2_i64,
            "create project and task core",
            CORE_SCHEMA,
            migration_checksum(Cow::Borrowed(CORE_SCHEMA)),
        ),
        (
            3_i64,
            "add calendars and FS scheduling",
            scheduling_schema,
            scheduling_checksum,
        ),
    ] {
        sqlx::raw_sql(schema)
            .execute(&mut database)
            .await
            .expect("test migration should execute");
        sqlx::query(
            "INSERT INTO _sqlx_migrations \
             (version, description, success, checksum, execution_time) \
             VALUES (?, ?, TRUE, ?, 1)",
        )
        .bind(version)
        .bind(description)
        .bind(checksum)
        .execute(&mut database)
        .await
        .expect("migration history should be recorded");
    }
}

async fn insert_business_data(path: &Path) {
    let mut database = super::open_existing_database(path)
        .await
        .expect("test database should reopen");
    sqlx::query(
        "INSERT INTO projects (
            id, name, status, calendar_id, position, is_archived, created_at, updated_at
         ) VALUES (
            '10000000-0000-4000-8000-000000000001', 'Projeto preservado', 'ACTIVE',
            '00000000-0000-4000-8000-000000000001', 0, 0,
            '2026-08-28T12:00:00.000Z', '2026-08-28T12:00:00.000Z'
         )",
    )
    .execute(&mut database)
    .await
    .expect("project should be inserted");
    sqlx::query(
        "INSERT INTO tasks (
            id, project_id, title, status, priority, progress, start_date, end_date,
            duration_days, scheduling_mode, position, created_at, updated_at
         ) VALUES (
            '20000000-0000-4000-8000-000000000001',
            '10000000-0000-4000-8000-000000000001', 'Tarefa preservada',
            'NOT_STARTED', 'NORMAL', 0, '2026-08-28', '2026-08-28', 1,
            'AUTO', 0, '2026-08-28T12:00:00.000Z', '2026-08-28T12:00:00.000Z'
         )",
    )
    .execute(&mut database)
    .await
    .expect("task should be inserted");
}

async fn stored_checksum(path: &Path) -> Vec<u8> {
    let mut database = super::open_existing_database(path)
        .await
        .expect("test database should reopen");
    sqlx::query_scalar("SELECT checksum FROM _sqlx_migrations WHERE version = 3")
        .fetch_one(&mut database)
        .await
        .expect("scheduling checksum should exist")
}

async fn business_data(path: &Path) -> (String, String) {
    let mut database = super::open_existing_database(path)
        .await
        .expect("test database should reopen");
    let project: String = sqlx::query_scalar(
        "SELECT name FROM projects WHERE id = '10000000-0000-4000-8000-000000000001'",
    )
    .fetch_one(&mut database)
    .await
    .expect("project should remain readable");
    let task: String = sqlx::query_scalar(
        "SELECT title FROM tasks WHERE id = '20000000-0000-4000-8000-000000000001'",
    )
    .fetch_one(&mut database)
    .await
    .expect("task should remain readable");
    (project, task)
}

#[test]
fn known_checksums_match_the_published_files() {
    assert_eq!(
        checksum_as_hex(&migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA))),
        "1617ADF38E69528743AE170C2D96C1544E5FE4E1C43784C104DAA8F1089FAB098DFF734928DBD6A76663CCB5D3926AA2"
    );
    assert_eq!(
        checksum_as_hex(&migration_checksum(Cow::Owned(
            known_legacy_scheduling_schema()
        ))),
        "B0235D131954F693E45862FBDCFE8CB773D61E059058DB8CC3D8985D0786F8BB53C9B2EBB1A5E8162B1D95ED0553EA35"
    );
}

#[tokio::test]
async fn imports_app_data_into_shared_development_database_with_verified_backup() {
    let workspace = TestWorkspace::new("shared-development-import");
    let target = workspace.root.join("data").join("chronoproject.sqlite");
    create_database(
        &workspace.database,
        SCHEDULING_SCHEMA,
        migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA)),
    )
    .await;
    insert_business_data(&workspace.database).await;

    let outcome =
        prepare_shared_development_database(&workspace.database, &target, &workspace.backups, true)
            .await
            .expect("shared development database should be imported");
    let DevelopmentDatabaseOutcome::Imported { backup_path } = outcome else {
        panic!("first shared development initialization should import AppData");
    };

    assert!(target.exists());
    assert!(backup_path.exists());
    assert_eq!(
        business_data(&workspace.database).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
    assert_eq!(
        business_data(&backup_path).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
    assert_eq!(
        business_data(&target).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
}

#[tokio::test]
async fn never_overwrites_an_existing_shared_development_database() {
    let workspace = TestWorkspace::new("shared-development-existing");
    let source = workspace.root.join("source.sqlite");
    create_database(
        &source,
        SCHEDULING_SCHEMA,
        migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA)),
    )
    .await;
    create_database(
        &workspace.database,
        SCHEDULING_SCHEMA,
        migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA)),
    )
    .await;
    insert_business_data(&workspace.database).await;

    let outcome =
        prepare_shared_development_database(&source, &workspace.database, &workspace.backups, true)
            .await
            .expect("existing shared database should be retained");

    assert_eq!(outcome, DevelopmentDatabaseOutcome::AlreadyPresent);
    assert_eq!(
        business_data(&workspace.database).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
    assert!(!workspace.backups.exists());
}

#[tokio::test]
async fn repairs_only_the_known_checksum_and_preserves_data_in_database_and_backup() {
    let workspace = TestWorkspace::new("known");
    let legacy_schema = known_legacy_scheduling_schema();
    let legacy_checksum = migration_checksum(Cow::Owned(legacy_schema.clone()));
    create_database(&workspace.database, &legacy_schema, legacy_checksum.clone()).await;
    insert_business_data(&workspace.database).await;

    let outcome = repair_known_migration_drift(&workspace.database, &workspace.backups)
        .await
        .expect("known drift should be repaired");
    let MigrationCompatibilityOutcome::Repaired { backup_path } = outcome else {
        panic!("known drift should report a repair");
    };

    assert!(backup_path.exists());
    assert_eq!(
        stored_checksum(&workspace.database).await,
        migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA))
    );
    assert_eq!(stored_checksum(&backup_path).await, legacy_checksum);
    assert_eq!(
        business_data(&workspace.database).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
    assert_eq!(
        business_data(&backup_path).await,
        ("Projeto preservado".into(), "Tarefa preservada".into())
    );
}

#[tokio::test]
async fn current_checksum_is_left_untouched_without_creating_a_backup() {
    let workspace = TestWorkspace::new("current");
    let canonical = migration_checksum(Cow::Borrowed(SCHEDULING_SCHEMA));
    create_database(&workspace.database, SCHEDULING_SCHEMA, canonical.clone()).await;

    let outcome = repair_known_migration_drift(&workspace.database, &workspace.backups)
        .await
        .expect("current database should be accepted");

    assert_eq!(outcome, MigrationCompatibilityOutcome::AlreadyCurrent);
    assert_eq!(stored_checksum(&workspace.database).await, canonical);
    assert!(!workspace.backups.exists());
}

#[tokio::test]
async fn unknown_checksum_fails_closed_without_creating_a_backup() {
    let workspace = TestWorkspace::new("unknown");
    let legacy_schema = known_legacy_scheduling_schema();
    create_database(&workspace.database, &legacy_schema, vec![0_u8; 48]).await;

    let error = repair_known_migration_drift(&workspace.database, &workspace.backups)
        .await
        .expect_err("unknown drift should be rejected");

    assert!(error.to_string().contains("checksum desconhecido"));
    assert_eq!(stored_checksum(&workspace.database).await, vec![0_u8; 48]);
    assert!(!workspace.backups.exists());
}

#[tokio::test]
async fn schema_mismatch_fails_closed_before_backup_or_metadata_change() {
    let workspace = TestWorkspace::new("schema");
    let legacy_schema = known_legacy_scheduling_schema();
    let legacy_checksum = migration_checksum(Cow::Owned(legacy_schema.clone()));
    create_database(&workspace.database, &legacy_schema, legacy_checksum.clone()).await;
    let mut database = super::open_existing_database(&workspace.database)
        .await
        .expect("test database should reopen");
    sqlx::query("DROP TRIGGER task_dependencies_require_leaf_tasks")
        .execute(&mut database)
        .await
        .expect("test should alter the schema");
    database.close().await.expect("test database should close");

    let error = repair_known_migration_drift(&workspace.database, &workspace.backups)
        .await
        .expect_err("unknown schema should be rejected");

    assert!(error
        .to_string()
        .contains("schema do banco não corresponde"));
    assert_eq!(stored_checksum(&workspace.database).await, legacy_checksum);
    assert!(!workspace.backups.exists());
}
