//! @module portability::validation
//! @area data-portability
//! @summary Package, manifest, database and graph validation before any write.

use super::*;

pub(super) async fn validate_package(
    path: &Path,
    staging_parent: &Path,
) -> PortabilityResult<ValidatedPackage> {
    let metadata = fs::metadata(path).map_err(|error| format!("Pacote inacessível: {error}"))?;
    if !metadata.is_file() || metadata.len() > MAX_PACKAGE_BYTES {
        return Err("O pacote é inválido ou excede 512 MiB.".into());
    }
    let staging = StagingDirectory::create(staging_parent)?;
    let database_path = staging.path().join(DATA_ENTRY);
    let file = File::open(path).map_err(|error| format!("Falha ao abrir pacote: {error}"))?;
    let mut archive = ZipArchive::new(file).map_err(|error| format!("ZIP inválido: {error}"))?;
    let mut seen = HashSet::new();
    let mut manifest_bytes = Vec::new();
    for index in 0..archive.len() {
        let mut entry = archive
            .by_index(index)
            .map_err(|error| format!("Entrada ZIP inválida: {error}"))?;
        let enclosed = entry
            .enclosed_name()
            .ok_or_else(|| "O pacote contém caminho inseguro.".to_owned())?;
        let name = enclosed.to_string_lossy().replace('\\', "/");
        if !matches!(name.as_str(), MANIFEST_ENTRY | DATA_ENTRY | README_ENTRY)
            || !seen.insert(name.clone())
            || entry.is_dir()
            || entry.compression() != CompressionMethod::Stored
            || entry
                .unix_mode()
                .is_some_and(|mode| mode & 0o170000 == 0o120000)
        {
            return Err(format!("Entrada não permitida no pacote: {name}"));
        }
        let limit = match name.as_str() {
            MANIFEST_ENTRY => MAX_MANIFEST_BYTES,
            DATA_ENTRY => MAX_DATA_BYTES,
            README_ENTRY => MAX_README_BYTES,
            _ => unreachable!(),
        };
        if entry.size() > limit {
            return Err(format!("A entrada {name} excede o limite permitido."));
        }
        match name.as_str() {
            MANIFEST_ENTRY => read_limited(&mut entry, &mut manifest_bytes, limit)?,
            DATA_ENTRY => {
                let mut output = File::create(&database_path)
                    .map_err(|error| format!("Falha ao criar staging: {error}"))?;
                copy_limited(&mut entry, &mut output, limit)?;
            }
            README_ENTRY => {
                let mut sink = Vec::new();
                read_limited(&mut entry, &mut sink, limit)?;
            }
            _ => unreachable!(),
        }
    }
    if seen.len() != 3
        || !seen.contains(MANIFEST_ENTRY)
        || !seen.contains(DATA_ENTRY)
        || !seen.contains(README_ENTRY)
    {
        return Err(
            "O pacote não contém exatamente manifest.json, data.sqlite e README.txt.".into(),
        );
    }
    let manifest: PackageManifest = serde_json::from_slice(&manifest_bytes)
        .map_err(|error| format!("Manifest inválido: {error}"))?;
    validate_manifest(&manifest, &database_path)?;
    let workspace = load_validated_database(&database_path).await?;
    validate_workspace_graphs(&workspace)?;
    if manifest.projects != project_catalog(&workspace)
        || manifest.templates != template_catalog(&workspace)
    {
        return Err("O catálogo do pacote não corresponde ao banco contido nele.".into());
    }
    if manifest.export_type == ExportType::Project
        && (workspace.projects.len() != 1 || !workspace.templates.is_empty())
    {
        return Err(
            "Um pacote de projeto deve conter exatamente um projeto e nenhum template.".into(),
        );
    }
    Ok(ValidatedPackage {
        manifest,
        _staging: staging,
        workspace,
    })
}

pub(super) fn validate_manifest(
    manifest: &PackageManifest,
    database_path: &Path,
) -> PortabilityResult<()> {
    if manifest.format != FORMAT_NAME
        || manifest.format_version != FORMAT_VERSION
        || !(4..=DATABASE_SCHEMA_VERSION).contains(&manifest.schema_version)
    {
        return Err(
            "Formato ou versão do pacote incompatível com esta versão do Chrono Project.".into(),
        );
    }
    chrono::DateTime::parse_from_rfc3339(&manifest.exported_at)
        .map_err(|_| "A data de exportação do manifest é inválida.".to_owned())?;
    let actual_size = fs::metadata(database_path)
        .map_err(|error| format!("Falha ao validar banco: {error}"))?
        .len();
    if actual_size != manifest.data_size || sha256_file(database_path)? != manifest.data_sha256 {
        return Err("A integridade SHA-256 do banco exportado não confere.".into());
    }
    Ok(())
}

pub(super) async fn load_validated_database(path: &Path) -> PortabilityResult<WorkspaceData> {
    let mut connection = open_connection(path, true).await?;
    let integrity: String = sqlx::query_scalar("PRAGMA quick_check")
        .fetch_one(&mut connection)
        .await
        .map_err(|error| format!("Falha no quick_check: {error}"))?;
    if integrity != "ok" {
        return Err(format!("Banco corrompido: {integrity}"));
    }
    let foreign_keys: Vec<(String, i64, String, i64)> = sqlx::query_as("PRAGMA foreign_key_check")
        .fetch_all(&mut connection)
        .await
        .map_err(|error| format!("Falha ao validar chaves estrangeiras: {error}"))?;
    if !foreign_keys.is_empty() {
        return Err("O banco contém referências inválidas.".into());
    }
    let version: String =
        sqlx::query_scalar("SELECT value FROM app_metadata WHERE key = 'schema_version'")
            .fetch_one(&mut connection)
            .await
            .map_err(|error| format!("Banco sem schema reconhecido: {error}"))?;
    if version != "4"
        && version != "5"
        && version != "6"
        && version != "7"
        && version != "8"
        && version != DATABASE_SCHEMA_VERSION.to_string()
    {
        return Err(format!(
            "Schema {version} não é compatível com schema {DATABASE_SCHEMA_VERSION}."
        ));
    }
    connection
        .close()
        .await
        .map_err(|error| error.to_string())?;
    if version == "4" || version == "5" || version == "6" || version == "7" || version == "8" {
        return load_upgraded_legacy_copy(path, &version).await;
    }
    load_workspace_read_only(path).await
}

pub(super) async fn load_upgraded_legacy_copy(
    path: &Path,
    version: &str,
) -> PortabilityResult<WorkspaceData> {
    let upgraded_path = std::env::temp_dir().join(format!(
        "chronoproject-schema-upgrade-{}.sqlite",
        Uuid::new_v4()
    ));
    fs::copy(path, &upgraded_path)
        .map_err(|error| format!("Falha ao preparar cópia temporária do pacote antigo: {error}"))?;
    let result = async {
        let options = SqliteConnectOptions::from_str(&format!(
            "sqlite:{}",
            upgraded_path.to_string_lossy().replace('\\', "/")
        ))
        .map_err(|error| error.to_string())?;
        let writable = SqlitePool::connect_with(options)
            .await
            .map_err(|error| format!("Falha ao abrir pacote antigo para upgrade: {error}"))?;
        let version_number = version.parse::<i64>().map_err(|error| error.to_string())?;
        if version_number < 5 {
            sqlx::raw_sql(PLAN_CONTROL_SCHEMA)
                .execute(&writable)
                .await
                .map_err(|error| {
                    format!("Falha ao atualizar pacote antigo para o schema 5: {error}")
                })?;
        }
        if version_number < 6 {
            sqlx::raw_sql(SUMMARY_PREDECESSORS_SCHEMA)
                .execute(&writable)
                .await
                .map_err(|error| {
                    format!("Falha ao atualizar pacote antigo para o schema 6: {error}")
                })?;
        }
        if version_number < 7 {
            sqlx::raw_sql(PERSISTENT_GANTT_HISTORY_SCHEMA)
                .execute(&writable)
                .await
                .map_err(|error| {
                    format!("Falha ao atualizar pacote antigo para o schema 7: {error}")
                })?;
        }
        if version_number < 8 {
            sqlx::raw_sql(TASK_COMPLETION_SCHEMA)
                .execute(&writable)
                .await
                .map_err(|error| {
                    format!("Falha ao atualizar pacote antigo para o schema 8: {error}")
                })?;
        }
        if version_number < 9 {
            sqlx::raw_sql(PROJECT_CRITICAL_PATH_SCHEMA)
                .execute(&writable)
                .await
                .map_err(|error| {
                    format!("Falha ao atualizar pacote antigo para o schema 9: {error}")
                })?;
        }
        writable.close().await;
        load_workspace_read_only(&upgraded_path).await
    }
    .await;
    let _ = fs::remove_file(&upgraded_path);
    result
}

pub(super) async fn load_workspace_read_only(path: &Path) -> PortabilityResult<WorkspaceData> {
    let options = SqliteConnectOptions::from_str(&format!(
        "sqlite:{}",
        path.to_string_lossy().replace('\\', "/")
    ))
    .map_err(|error| error.to_string())?
    .read_only(true);
    let pool = SqlitePool::connect_with(options)
        .await
        .map_err(|error| format!("Falha ao abrir banco validado: {error}"))?;
    let workspace = persistence::load_workspace(&pool)
        .await
        .map_err(|error| format!("Falha ao ler banco validado: {error}"))?;
    pool.close().await;
    Ok(workspace)
}

pub(super) fn validate_workspace_graphs(workspace: &WorkspaceData) -> PortabilityResult<()> {
    let project_ids: HashSet<_> = workspace
        .projects
        .iter()
        .map(|project| project.id.as_str())
        .collect();
    for project in &workspace.projects {
        let tasks: Vec<_> = workspace
            .tasks
            .iter()
            .filter(|task| task.project_id == project.id)
            .cloned()
            .collect();
        parent_first_tasks(&tasks)?;
        validate_dependency_graph(
            tasks.iter().map(|task| task.id.as_str()),
            workspace
                .dependencies
                .iter()
                .filter(|dependency| dependency.project_id == project.id)
                .map(|dependency| {
                    (
                        dependency.predecessor_id.as_str(),
                        dependency.successor_id.as_str(),
                    )
                }),
        )?;
    }
    if workspace
        .tasks
        .iter()
        .any(|task| !project_ids.contains(task.project_id.as_str()))
    {
        return Err("O pacote contém tarefa fora de um projeto válido.".into());
    }
    for template in &workspace.templates {
        let items: Vec<_> = workspace
            .template_items
            .iter()
            .filter(|item| item.template_id == template.id)
            .map(|item| item.id.as_str())
            .collect();
        validate_template_hierarchy(
            workspace
                .template_items
                .iter()
                .filter(|item| item.template_id == template.id)
                .map(|item| (item.id.as_str(), item.parent_id.as_deref())),
        )?;
        validate_dependency_graph(
            items,
            workspace
                .template_dependencies
                .iter()
                .filter(|dependency| dependency.template_id == template.id)
                .map(|dependency| {
                    (
                        dependency.predecessor_id.as_str(),
                        dependency.successor_id.as_str(),
                    )
                }),
        )?;
    }
    Ok(())
}

pub(super) fn validate_template_hierarchy<'a>(
    items: impl IntoIterator<Item = (&'a str, Option<&'a str>)>,
) -> PortabilityResult<()> {
    let items: Vec<_> = items.into_iter().collect();
    let ids: HashSet<_> = items.iter().map(|(id, _)| *id).collect();
    for (id, _) in &items {
        let mut visited = HashSet::from([*id]);
        let mut current = items
            .iter()
            .find(|(candidate, _)| candidate == id)
            .and_then(|(_, parent)| *parent);
        while let Some(parent) = current {
            if !ids.contains(parent) {
                return Err("A hierarquia do template contém pai ausente.".into());
            }
            if !visited.insert(parent) {
                return Err("A hierarquia do template contém ciclo.".into());
            }
            current = items
                .iter()
                .find(|(candidate, _)| *candidate == parent)
                .and_then(|(_, next)| *next);
        }
        if visited.len() > 4 {
            return Err("A hierarquia do template pode ter no máximo 4 níveis.".into());
        }
    }
    Ok(())
}

pub(super) fn validate_dependency_graph<'a>(
    nodes: impl IntoIterator<Item = &'a str>,
    edges: impl IntoIterator<Item = (&'a str, &'a str)>,
) -> PortabilityResult<()> {
    let nodes: HashSet<&str> = nodes.into_iter().collect();
    let mut indegree: HashMap<&str, usize> = nodes.iter().map(|node| (*node, 0)).collect();
    let mut successors: HashMap<&str, Vec<&str>> = HashMap::new();
    for (predecessor, successor) in edges {
        if predecessor == successor || !nodes.contains(predecessor) || !nodes.contains(successor) {
            return Err("O pacote contém dependência inválida.".into());
        }
        *indegree.entry(successor).or_default() += 1;
        successors.entry(predecessor).or_default().push(successor);
    }
    let mut queue: VecDeque<_> = indegree
        .iter()
        .filter_map(|(node, degree)| (*degree == 0).then_some(*node))
        .collect();
    let mut visited = 0;
    while let Some(node) = queue.pop_front() {
        visited += 1;
        for successor in successors.get(node).into_iter().flatten() {
            let degree = indegree.get_mut(successor).expect("successor exists");
            *degree -= 1;
            if *degree == 0 {
                queue.push_back(successor);
            }
        }
    }
    if visited != nodes.len() {
        return Err("O pacote contém ciclo de dependências.".into());
    }
    Ok(())
}

pub(super) fn parent_first_tasks(tasks: &[TaskRecord]) -> PortabilityResult<Vec<&TaskRecord>> {
    let ids: HashSet<_> = tasks.iter().map(|task| task.id.as_str()).collect();
    let mut inserted = HashSet::<&str>::new();
    let mut remaining: Vec<_> = tasks.iter().collect();
    let mut ordered = Vec::with_capacity(tasks.len());
    let mut depths = HashMap::<&str, usize>::new();
    while !remaining.is_empty() {
        let previous = remaining.len();
        let mut pending = Vec::new();
        for task in remaining {
            if let Some(parent_id) = task.parent_id.as_deref() {
                if !ids.contains(parent_id) {
                    return Err("A hierarquia contém pai ausente.".into());
                }
                if !inserted.contains(parent_id) {
                    pending.push(task);
                    continue;
                }
                let depth = depths.get(parent_id).copied().unwrap_or_default() + 1;
                if depth >= 4 {
                    return Err("A hierarquia de tarefas pode ter no máximo 4 níveis.".into());
                }
                depths.insert(task.id.as_str(), depth);
            } else {
                depths.insert(task.id.as_str(), 0);
            }
            inserted.insert(task.id.as_str());
            ordered.push(task);
        }
        if pending.len() == previous {
            return Err("A hierarquia contém ciclo.".into());
        }
        remaining = pending;
    }
    Ok(ordered)
}

pub(super) fn reject_duplicate_selections(selection: &ImportSelection) -> PortabilityResult<()> {
    let project_ids: HashSet<_> = selection
        .projects
        .iter()
        .map(|project| project.project_id.as_str())
        .collect();
    let template_ids: HashSet<_> = selection.template_ids.iter().map(String::as_str).collect();
    if project_ids.len() != selection.projects.len()
        || template_ids.len() != selection.template_ids.len()
    {
        return Err("A seleção contém itens duplicados.".into());
    }
    Ok(())
}

pub(super) fn validate_selection(
    workspace: &WorkspaceData,
    selection: &ImportSelection,
) -> PortabilityResult<()> {
    if selection.projects.iter().any(|selected| {
        !workspace
            .projects
            .iter()
            .any(|project| project.id == selected.project_id)
    }) || selection.template_ids.iter().any(|selected| {
        !workspace
            .templates
            .iter()
            .any(|template| template.id == *selected)
    }) {
        return Err("A seleção não corresponde ao conteúdo validado do pacote.".into());
    }
    Ok(())
}
