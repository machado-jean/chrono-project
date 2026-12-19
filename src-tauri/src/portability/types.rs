//! @module portability::types
//! @area data-portability
//! @summary Manifest, catalog, preview, selection and result types, plus the staging directory guard.

use super::*;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct PackageManifest {
    pub(super) format: String,
    pub(super) format_version: u32,
    pub(super) schema_version: i64,
    pub(super) app_version: String,
    pub(super) export_type: ExportType,
    pub(super) exported_at: String,
    pub(super) data_sha256: String,
    pub(super) data_size: u64,
    pub(super) projects: Vec<ProjectCatalogEntry>,
    pub(super) templates: Vec<TemplateCatalogEntry>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ExportType {
    Project,
    Workspace,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct ProjectCatalogEntry {
    pub(super) id: String,
    pub(super) name: String,
    pub(super) updated_at: String,
    pub(super) task_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct TemplateCatalogEntry {
    pub(super) id: String,
    pub(super) name: String,
    pub(super) updated_at: String,
    pub(super) item_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportPackagePreview {
    pub package_path: String,
    pub export_type: ExportType,
    pub exported_at: String,
    pub schema_version: i64,
    pub projects: Vec<ImportProjectPreview>,
    pub templates: Vec<ImportTemplatePreview>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportProjectPreview {
    pub id: String,
    pub name: String,
    pub updated_at: String,
    pub task_count: usize,
    pub exists_locally: bool,
    pub local_updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportTemplatePreview {
    pub id: String,
    pub name: String,
    pub updated_at: String,
    pub item_count: usize,
    pub exists_locally: bool,
    pub local_updated_at: Option<String>,
}

#[derive(Debug, Clone, Copy, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ProjectImportMode {
    Replace,
    Copy,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectImportSelection {
    pub project_id: String,
    pub mode: ProjectImportMode,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ImportSelection {
    #[serde(default)]
    pub projects: Vec<ProjectImportSelection>,
    #[serde(default)]
    pub template_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub path: String,
    pub project_count: usize,
    pub template_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub backup_path: String,
    pub imported_project_count: usize,
    pub copied_project_count: usize,
    pub imported_template_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupResult {
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreResult {
    pub safety_backup_path: String,
    pub project_count: usize,
    pub template_count: usize,
}

pub(super) struct StagingDirectory(PathBuf);

impl StagingDirectory {
    pub(super) fn create(parent: &Path) -> PortabilityResult<Self> {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Falha ao preparar staging: {error}"))?;
        let path = parent.join(format!("chronoproject-{}", Uuid::new_v4()));
        fs::create_dir(&path).map_err(|error| format!("Falha ao criar staging: {error}"))?;
        Ok(Self(path))
    }

    pub(super) fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for StagingDirectory {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

pub(super) struct ValidatedPackage {
    pub(super) manifest: PackageManifest,
    pub(super) _staging: StagingDirectory,
    pub(super) workspace: WorkspaceData,
}
