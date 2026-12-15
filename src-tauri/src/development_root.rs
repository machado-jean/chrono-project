//! Resolves where the shared development data lives.
//!
//! A linked Git worktree (for example `.local/worktrees/<name>`) uses the
//! development database of the main checkout, so `npm run tauri dev` opens the
//! same projects and tasks in every worktree. Set
//! `CHRONO_PROJECT_DEV_DATA=worktree` to keep an isolated database instead,
//! for example on a branch that adds a migration.
//!
//! This file has no crate dependencies so the development seed examples can
//! include it with `#[path]`.
use std::path::{Path, PathBuf};

pub const DEV_DATA_ENV: &str = "CHRONO_PROJECT_DEV_DATA";

/// Root whose `.local` folder holds the shared development data.
pub fn development_root(project_root: &Path) -> PathBuf {
    if std::env::var(DEV_DATA_ENV).as_deref() == Ok("worktree") {
        return project_root.to_path_buf();
    }
    // In the main checkout `.git` is a directory and reading it fails.
    let dot_git = std::fs::read_to_string(project_root.join(".git")).ok();
    main_checkout_root(project_root, dot_git.as_deref())
        .unwrap_or_else(|| project_root.to_path_buf())
}

/// Main checkout of a linked worktree, whose `.git` file reads
/// `gitdir: <main>/.git/worktrees/<name>`. Returns `None` for anything else.
pub fn main_checkout_root(project_root: &Path, dot_git_file: Option<&str>) -> Option<PathBuf> {
    let gitdir = dot_git_file?
        .lines()
        .find_map(|line| line.strip_prefix("gitdir:"))?
        .trim();
    let gitdir = project_root.join(gitdir);
    let worktrees = gitdir.parent()?;
    let dot_git = worktrees.parent()?;
    if worktrees.file_name()? != "worktrees" || dot_git.file_name()? != ".git" {
        return None;
    }
    dot_git.parent().map(Path::to_path_buf)
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::main_checkout_root;

    #[test]
    fn linked_worktree_resolves_to_main_checkout() {
        let root = main_checkout_root(
            Path::new("C:/repo/.local/worktrees/feature"),
            Some("gitdir: C:/repo/.git/worktrees/feature\n"),
        );
        assert_eq!(root.as_deref(), Some(Path::new("C:/repo")));
    }

    #[test]
    fn relative_gitdir_is_resolved_from_the_worktree() {
        let root = main_checkout_root(
            Path::new("C:/repo/.local/worktrees/feature"),
            Some("gitdir: ../../../.git/worktrees/feature"),
        )
        .expect("relative gitdir should resolve");
        assert!(root.ends_with("worktrees/feature/../../.."));
    }

    #[test]
    fn main_checkout_and_other_layouts_are_not_redirected() {
        let project = Path::new("C:/repo");
        assert_eq!(main_checkout_root(project, None), None);
        assert_eq!(
            main_checkout_root(project, Some("gitdir: C:/elsewhere/modules/sub")),
            None
        );
        assert_eq!(main_checkout_root(project, Some("not a gitdir file")), None);
    }
}
