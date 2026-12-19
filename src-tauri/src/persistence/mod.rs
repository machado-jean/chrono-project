//! @module persistence
//! @area persistence
//! @summary SQLite persistence of the workspace; public API of the module.

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

mod baselines;
mod gantt_history;
mod projects;
mod records;
mod reuse;
mod tasks;
mod workspace;

pub use baselines::*;
pub use gantt_history::*;
pub use projects::*;
pub use records::*;
pub use reuse::*;
pub use tasks::*;
pub use workspace::*;

#[cfg(test)]
mod tests;
