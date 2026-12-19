//! @module portability
//! @area data-portability
//! @summary Selective .chronoproject export, staged import and local backups; public API of the module.

use std::{
    collections::{HashMap, HashSet, VecDeque},
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    str::FromStr,
    thread,
    time::Duration,
};

use chrono::{SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::{sqlite::SqliteConnectOptions, Connection, SqliteConnection, SqlitePool};
use tauri_plugin_log::log::info;
use uuid::Uuid;
use zip::{write::SimpleFileOptions, CompressionMethod, ZipArchive, ZipWriter};

use crate::{
    database::{
        DATABASE_SCHEMA_VERSION, PERSISTENT_GANTT_HISTORY_SCHEMA, PLAN_CONTROL_SCHEMA,
        PROJECT_CRITICAL_PATH_SCHEMA, SUMMARY_PREDECESSORS_SCHEMA, TASK_COMPLETION_SCHEMA,
    },
    persistence::{
        self, BaselineBundleRecord, BaselineTaskRecord, CalendarRecord, DependencyRecord,
        ProjectBaselineRecord, ProjectRecord, TaskRecord, TaskTemplateBundleRecord, WorkspaceData,
    },
};

const FORMAT_NAME: &str = "chronoproject";
const FORMAT_VERSION: u32 = 1;
const MAX_PACKAGE_BYTES: u64 = 512 * 1024 * 1024;
const MAX_DATA_BYTES: u64 = 500 * 1024 * 1024;
const MAX_MANIFEST_BYTES: u64 = 256 * 1024;
const MAX_README_BYTES: u64 = 64 * 1024;
const MANIFEST_ENTRY: &str = "manifest.json";
const DATA_ENTRY: &str = "data.sqlite";
const README_ENTRY: &str = "README.txt";

type PortabilityResult<T> = Result<T, String>;

mod backup;
mod export;
mod import;
mod io;
mod remap;
mod types;
mod validation;

pub use backup::*;
pub use export::*;
pub use import::*;
use io::*;
use remap::*;
pub use types::*;
use validation::*;

#[cfg(test)]
mod tests;
