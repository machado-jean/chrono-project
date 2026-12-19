//! @module persistence::gantt_history
//! @area gantt
//! @summary Persistent Gantt undo and redo history.

use super::*;

pub async fn load_gantt_history(
    pool: &SqlitePool,
    project_id: &str,
) -> Result<GanttHistoryStateRecord, sqlx::Error> {
    let row = sqlx::query_as::<_, GanttHistoryRow>(
        "SELECT project_id, undo_json, redo_json, updated_at
         FROM gantt_history_state WHERE project_id = ?",
    )
    .bind(project_id)
    .fetch_optional(pool)
    .await?;
    match row {
        Some(row) => Ok(GanttHistoryStateRecord {
            project_id: row.project_id,
            undo_entries: serde_json::from_str(&row.undo_json)
                .map_err(|error| sqlx::Error::Decode(Box::new(error)))?,
            redo_entries: serde_json::from_str(&row.redo_json)
                .map_err(|error| sqlx::Error::Decode(Box::new(error)))?,
            updated_at: row.updated_at,
        }),
        None => Ok(GanttHistoryStateRecord {
            project_id: project_id.to_owned(),
            undo_entries: serde_json::json!([]),
            redo_entries: serde_json::json!([]),
            updated_at: "1970-01-01T00:00:00.000Z".into(),
        }),
    }
}

pub async fn save_gantt_history(
    pool: &SqlitePool,
    state: &GanttHistoryStateRecord,
) -> Result<(), sqlx::Error> {
    let undo = state.undo_entries.as_array().ok_or_else(|| {
        sqlx::Error::Protocol("O histórico de desfazer do Gantt deve ser uma lista.".into())
    })?;
    let redo = state.redo_entries.as_array().ok_or_else(|| {
        sqlx::Error::Protocol("O histórico de refazer do Gantt deve ser uma lista.".into())
    })?;
    if undo.len() > 50 || redo.len() > 50 {
        return Err(sqlx::Error::Protocol(
            "O histórico do Gantt excedeu o limite de 50 operações.".into(),
        ));
    }
    let undo_json =
        serde_json::to_string(undo).map_err(|error| sqlx::Error::Encode(Box::new(error)))?;
    let redo_json =
        serde_json::to_string(redo).map_err(|error| sqlx::Error::Encode(Box::new(error)))?;
    if undo_json.len() + redo_json.len() > 1_048_576 {
        return Err(sqlx::Error::Protocol(
            "O histórico do Gantt excedeu o limite de 1 MiB.".into(),
        ));
    }
    sqlx::query(
        "INSERT INTO gantt_history_state (project_id, undo_json, redo_json, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(project_id) DO UPDATE SET
           undo_json = excluded.undo_json,
           redo_json = excluded.redo_json,
           updated_at = excluded.updated_at",
    )
    .bind(&state.project_id)
    .bind(undo_json)
    .bind(redo_json)
    .bind(&state.updated_at)
    .execute(pool)
    .await?;
    Ok(())
}
