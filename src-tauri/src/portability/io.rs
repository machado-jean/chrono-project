//! @module portability::io
//! @area data-portability
//! @summary Atomic file publication, SQLite connections, hashing and size-limited reads.

use super::*;

pub(super) fn rename_after_validation(source: &Path, destination: &Path) -> std::io::Result<()> {
    const MAX_ATTEMPTS: u64 = 24;
    for attempt in 0..MAX_ATTEMPTS {
        match fs::rename(source, destination) {
            Ok(()) => return Ok(()),
            Err(error)
                if matches!(error.raw_os_error(), Some(5 | 32)) && attempt + 1 < MAX_ATTEMPTS =>
            {
                // WebView2, SQLite or antivirus scanning can briefly retain the
                // validated file on Windows. Retry only sharing/access errors,
                // with a bounded delay, so permanent failures still surface.
                thread::sleep(Duration::from_millis(50 * (attempt + 1).min(5)));
            }
            Err(error) => {
                if matches!(error.raw_os_error(), Some(5 | 32)) {
                    // A connection already closed by SQLite can remain visible
                    // to a Windows filter driver (notably antivirus) for longer
                    // than our bounded retry. Publish an independent byte copy
                    // through a second staging file, which keeps the final move
                    // atomic without depending on deletion rights for `source`.
                    return publish_independent_copy(source, destination);
                }
                return Err(error);
            }
        }
    }
    unreachable!("the retry loop always returns on its final attempt")
}

pub(super) fn publish_independent_copy(source: &Path, destination: &Path) -> std::io::Result<()> {
    let copy =
        destination.with_extension(format!("publish-{}.tmp", &Uuid::new_v4().to_string()[..8]));
    let expected_bytes = fs::metadata(source)?.len();
    let copied_bytes = fs::copy(source, &copy)?;
    if copied_bytes != expected_bytes {
        let _ = fs::remove_file(&copy);
        return Err(std::io::Error::new(
            std::io::ErrorKind::UnexpectedEof,
            "the staged backup copy is incomplete",
        ));
    }
    match fs::rename(&copy, destination) {
        Ok(()) => {
            let _ = fs::remove_file(source);
            Ok(())
        }
        Err(error) => {
            let _ = fs::remove_file(&copy);
            Err(error)
        }
    }
}

pub(super) async fn vacuum_into(pool: &SqlitePool, destination: &Path) -> PortabilityResult<()> {
    if destination.exists() {
        return Err(format!(
            "O arquivo de destino já existe: {}",
            destination.display()
        ));
    }
    if let Some(parent) = destination.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Falha ao preparar o destino: {error}"))?;
    }
    sqlx::query("VACUUM INTO ?")
        .bind(destination.to_string_lossy().into_owned())
        .execute(pool)
        .await
        .map_err(|error| format!("Falha ao criar snapshot consistente: {error}"))?;
    Ok(())
}

pub(super) async fn open_connection(
    path: &Path,
    read_only: bool,
) -> PortabilityResult<SqliteConnection> {
    let options = SqliteConnectOptions::from_str(&format!(
        "sqlite:{}",
        path.to_string_lossy().replace('\\', "/")
    ))
    .map_err(|error| format!("Caminho SQLite inválido: {error}"))?
    .read_only(read_only);
    SqliteConnection::connect_with(&options)
        .await
        .map_err(|error| format!("Falha ao abrir SQLite: {error}"))
}

pub(super) fn sha256_file(path: &Path) -> PortabilityResult<String> {
    let mut file = File::open(path).map_err(|error| format!("Falha ao calcular hash: {error}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 64 * 1024];
    loop {
        let read = file
            .read(&mut buffer)
            .map_err(|error| format!("Falha ao calcular hash: {error}"))?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(hasher
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect())
}

pub(super) fn read_limited(
    reader: &mut impl Read,
    output: &mut Vec<u8>,
    limit: u64,
) -> PortabilityResult<()> {
    copy_limited(reader, output, limit).map(|_| ())
}

pub(super) fn copy_limited(
    reader: &mut impl Read,
    writer: &mut impl Write,
    limit: u64,
) -> PortabilityResult<u64> {
    let mut limited = reader.take(limit + 1);
    let copied = std::io::copy(&mut limited, writer)
        .map_err(|error| format!("Falha ao extrair pacote: {error}"))?;
    if copied > limit {
        return Err("Uma entrada excedeu o limite permitido durante a extração.".into());
    }
    Ok(copied)
}
