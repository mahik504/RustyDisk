//! Disk storage analysis engine: streaming bottom-up roll-up over `NtQueryArenaBatch`,
//! SQLite snapshot history (`StorageSnapshotRecord`), operation audit log, and large-file filtering.

use std::cmp::Reverse;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;

use chrono::Utc;
use rusqlite::{params, Connection};
use rustydisk_platform::mft_scan::{self, NtfsCapabilityStatus};
use rustydisk_platform::ntquery_scan::{
    scan_arena_streaming, DirectoryStats, ExtensionStat, ScannedEntry,
};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisNode {
    pub path: String,
    pub name: String,
    pub allocated_bytes: u64,
    pub logical_bytes: u64,
    pub file_count: u64,
    pub dir_count: u64,
    pub modified_ms: i64,
    pub is_dir: bool,
    pub children_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryTreeSnapshot {
    pub root: String,
    pub engine: String,
    pub ntfs_capability: NtfsCapabilityStatus,
    pub elapsed_ms: u64,
    pub scanned_at_ms: i64,
    pub total_files: u64,
    pub total_dirs: u64,
    pub total_allocated_bytes: u64,
    pub total_logical_bytes: u64,
    pub skipped_reparse: u64,
    pub skipped_denied: u64,
    pub root_children: Vec<AnalysisNode>,
    pub all_dirs: HashMap<String, Vec<AnalysisNode>>,
    pub dir_totals: HashMap<String, AnalysisNode>,
    pub top_files: Vec<ScannedEntry>,
    pub extensions: Vec<ExtensionStat>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageSnapshotRecord {
    pub id: i64,
    pub root: String,
    pub scanned_at_ms: i64,
    pub allocated_bytes: u64,
    pub logical_bytes: u64,
    pub total_files: u64,
    pub delta_bytes: i64,
    pub engine: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OperationAuditRecord {
    pub id: i64,
    pub executed_at_ms: i64,
    pub category: String,
    pub action: String,
    pub target_count: usize,
    pub freed_bytes: u64,
    pub used_trash: bool,
    pub failed_count: usize,
    pub summary: String,
}

pub fn app_data_db_path() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    let dir = base.join("RustyDisk");
    let _ = std::fs::create_dir_all(&dir);
    dir.join("rustydisk.db")
}

pub fn open_app_db(custom_path: Option<&Path>) -> Result<Connection, String> {
    let db_path = custom_path
        .map(Path::to_path_buf)
        .unwrap_or_else(app_data_db_path);
    if let Some(parent) = db_path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let conn = Connection::open(&db_path).map_err(|e| format!("Failed opening SQLite db: {e}"))?;
    let _ = conn.busy_timeout(std::time::Duration::from_secs(3));
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         CREATE TABLE IF NOT EXISTS storage_snapshots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            root TEXT NOT NULL,
            scanned_at_ms INTEGER NOT NULL,
            allocated_bytes INTEGER NOT NULL,
            logical_bytes INTEGER NOT NULL,
            total_files INTEGER NOT NULL,
            delta_bytes INTEGER NOT NULL,
            engine TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS operation_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            executed_at_ms INTEGER NOT NULL,
            category TEXT NOT NULL,
            action TEXT NOT NULL,
            target_count INTEGER NOT NULL,
            freed_bytes INTEGER NOT NULL,
            used_trash INTEGER NOT NULL,
            failed_count INTEGER NOT NULL,
            summary TEXT NOT NULL
        );",
    )
    .map_err(|e| format!("Failed initializing schema: {e}"))?;
    Ok(conn)
}

pub fn record_storage_snapshot(
    conn: &Connection,
    root: &str,
    scanned_at_ms: i64,
    allocated_bytes: u64,
    logical_bytes: u64,
    total_files: u64,
    engine: &str,
) -> Result<StorageSnapshotRecord, String> {
    let prev_bytes: Option<u64> = conn
        .query_row(
            "SELECT allocated_bytes FROM storage_snapshots WHERE lower(root) = lower(?1) ORDER BY scanned_at_ms DESC, id DESC LIMIT 1",
            params![root],
            |row| row.get::<_, i64>(0).map(|v| v.max(0) as u64),
        )
        .ok();

    let delta_bytes = prev_bytes
        .map(|prev| allocated_bytes as i128 - prev as i128)
        .unwrap_or(0)
        .clamp(i64::MIN as i128, i64::MAX as i128) as i64;

    conn.execute(
        "INSERT INTO storage_snapshots (root, scanned_at_ms, allocated_bytes, logical_bytes, total_files, delta_bytes, engine)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            root,
            scanned_at_ms,
            allocated_bytes.min(i64::MAX as u64) as i64,
            logical_bytes.min(i64::MAX as u64) as i64,
            total_files.min(i64::MAX as u64) as i64,
            delta_bytes,
            engine
        ],
    )
    .map_err(|e| format!("Failed inserting snapshot: {e}"))?;

    let id = conn.last_insert_rowid();
    Ok(StorageSnapshotRecord {
        id,
        root: root.to_string(),
        scanned_at_ms,
        allocated_bytes,
        logical_bytes,
        total_files,
        delta_bytes,
        engine: engine.to_string(),
    })
}

pub fn list_storage_snapshots(conn: &Connection) -> Result<Vec<StorageSnapshotRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, root, scanned_at_ms, allocated_bytes, logical_bytes, total_files, delta_bytes, engine
             FROM storage_snapshots ORDER BY scanned_at_ms DESC, id DESC LIMIT 120",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(StorageSnapshotRecord {
                id: row.get(0)?,
                root: row.get(1)?,
                scanned_at_ms: row.get(2)?,
                allocated_bytes: row.get::<_, i64>(3)?.max(0) as u64,
                logical_bytes: row.get::<_, i64>(4)?.max(0) as u64,
                total_files: row.get::<_, i64>(5)?.max(0) as u64,
                delta_bytes: row.get(6)?,
                engine: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(Result::ok).collect())
}

pub struct AuditRecordInput<'a> {
    pub category: &'a str,
    pub action: &'a str,
    pub target_count: usize,
    pub freed_bytes: u64,
    pub used_trash: bool,
    pub failed_count: usize,
    pub summary: &'a str,
}

pub fn record_operation_history(
    conn: &Connection,
    entry: &AuditRecordInput<'_>,
) -> Result<(), String> {
    let ts = Utc::now().timestamp_millis();
    conn.execute(
        "INSERT INTO operation_history (executed_at_ms, category, action, target_count, freed_bytes, used_trash, failed_count, summary)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            ts,
            entry.category,
            entry.action,
            entry.target_count as i64,
            entry.freed_bytes.min(i64::MAX as u64) as i64,
            i64::from(entry.used_trash),
            entry.failed_count as i64,
            entry.summary
        ],
    )
    .map_err(|e| format!("Failed writing operation audit log: {e}"))?;
    Ok(())
}

pub fn record_outcome_audit(category: &str, outcome: &rustydisk_platform::shell::DeletionOutcome) {
    if let Ok(conn) = open_app_db(None) {
        let action = if outcome.used_trash {
            "Move to Recycle Bin"
        } else {
            "Permanent Delete"
        };
        let summary = format!(
            "Processed {} path(s), recovered {} bytes",
            outcome.removed_paths.len(),
            outcome.freed_bytes
        );
        let _ = record_operation_history(
            &conn,
            &AuditRecordInput {
                category,
                action,
                target_count: outcome.removed_paths.len(),
                freed_bytes: outcome.freed_bytes,
                used_trash: outcome.used_trash,
                failed_count: outcome.failed.len(),
                summary: &summary,
            },
        );
    }
}

pub fn list_operation_history(conn: &Connection) -> Result<Vec<OperationAuditRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, executed_at_ms, category, action, target_count, freed_bytes, used_trash, failed_count, summary
             FROM operation_history ORDER BY executed_at_ms DESC, id DESC LIMIT 200",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(OperationAuditRecord {
                id: row.get(0)?,
                executed_at_ms: row.get(1)?,
                category: row.get(2)?,
                action: row.get(3)?,
                target_count: row.get::<_, i64>(4)?.max(0) as usize,
                freed_bytes: row.get::<_, i64>(5)?.max(0) as u64,
                used_trash: row.get::<_, i64>(6)? != 0,
                failed_count: row.get::<_, i64>(7)?.max(0) as usize,
                summary: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?;
    Ok(rows.filter_map(Result::ok).collect())
}

pub fn clear_history_tables(
    conn: &Connection,
    snapshots: bool,
    operations: bool,
) -> Result<(), String> {
    if snapshots {
        conn.execute("DELETE FROM storage_snapshots", [])
            .map_err(|e| e.to_string())?;
    }
    if operations {
        conn.execute("DELETE FROM operation_history", [])
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Bottom-up iterative depth aggregation so deeply nested folder trees (depth 200+) never overflow the stack.
fn roll_up_directories(
    root_path: &str,
    dirs: &HashMap<String, DirectoryStats>,
) -> (
    HashMap<String, AnalysisNode>,
    HashMap<String, Vec<AnalysisNode>>,
) {
    let mut children_map: HashMap<String, Vec<String>> = HashMap::new();
    let mut nodes: HashMap<String, AnalysisNode> = HashMap::with_capacity(dirs.len());

    for (path, stat) in dirs {
        nodes.insert(
            path.clone(),
            AnalysisNode {
                path: path.clone(),
                name: stat.name.clone(),
                allocated_bytes: stat.direct_allocated_bytes,
                logical_bytes: stat.direct_logical_bytes,
                file_count: stat.direct_file_count,
                dir_count: 0,
                modified_ms: stat.modified_ms,
                is_dir: true,
                children_count: 0,
            },
        );
        if !stat.parent_path.is_empty() && path != root_path {
            children_map
                .entry(stat.parent_path.clone())
                .or_default()
                .push(path.clone());
        }
    }

    // BFS order from root, then reverse accumulate children -> parent bottom-up.
    let mut order = Vec::with_capacity(dirs.len());
    let mut cursor = 0usize;
    if nodes.contains_key(root_path) {
        order.push(root_path.to_string());
    }
    while cursor < order.len() {
        let current = order[cursor].clone();
        cursor += 1;
        if let Some(child_paths) = children_map.get(&current) {
            for cp in child_paths {
                if nodes.contains_key(cp) {
                    order.push(cp.clone());
                }
            }
        }
    }

    for path in order.into_iter().rev() {
        let Some(node) = nodes.get(&path).cloned() else {
            continue;
        };
        let parent_path = dirs
            .get(&path)
            .map(|d| d.parent_path.as_str())
            .unwrap_or("");
        if parent_path.is_empty() || path == root_path {
            continue;
        }
        if let Some(parent) = nodes.get_mut(parent_path) {
            parent.allocated_bytes = parent.allocated_bytes.saturating_add(node.allocated_bytes);
            parent.logical_bytes = parent.logical_bytes.saturating_add(node.logical_bytes);
            parent.file_count = parent.file_count.saturating_add(node.file_count);
            parent.dir_count = parent.dir_count.saturating_add(1 + node.dir_count);
            parent.children_count += 1;
        }
    }

    let mut grouped_children: HashMap<String, Vec<AnalysisNode>> =
        HashMap::with_capacity(children_map.len());
    for (parent, child_paths) in children_map {
        let mut list: Vec<AnalysisNode> = child_paths
            .into_iter()
            .filter_map(|p| nodes.get(&p).cloned())
            .filter(|n| n.allocated_bytes > 0 || n.file_count > 0 || n.children_count > 0)
            .collect();
        list.sort_by_key(|n| Reverse(n.allocated_bytes));
        list.truncate(250);
        grouped_children.insert(parent, list);
    }

    (nodes, grouped_children)
}

pub fn analyze_storage(
    root: &Path,
    exclusions: &[String],
    cancel: &AtomicBool,
    on_progress: &(dyn Fn(u64, u64, &str) + Sync),
) -> Result<DirectoryTreeSnapshot, String> {
    if !root.exists() {
        return Err(format!("Path does not exist: {}", root.display()));
    }
    let ntfs_capability = mft_scan::check_ntfs_capability(root);
    let raw = scan_arena_streaming(root, exclusions, 500, cancel, None, on_progress)?;
    let scanned_at_ms = Utc::now().timestamp_millis();
    let (mut dir_totals, mut all_dirs) = roll_up_directories(&raw.root, &raw.dirs);

    // Merge direct top files under root so immediate large files at root appear in Treemap & table.
    let mut root_children = all_dirs.get(&raw.root).cloned().unwrap_or_default();
    for file in raw.top_files.iter().filter(|f| f.parent_path == raw.root) {
        root_children.push(AnalysisNode {
            path: file.path.clone(),
            name: file.name.clone(),
            allocated_bytes: file.allocated_bytes,
            logical_bytes: file.logical_bytes,
            file_count: 1,
            dir_count: 0,
            modified_ms: file.modified_ms,
            is_dir: false,
            children_count: 0,
        });
    }
    root_children.sort_by_key(|n| Reverse(n.allocated_bytes));
    root_children.truncate(250);

    // Record snapshot in local DB (best-effort so read-only scans never fail on locked DB).
    if let Ok(conn) = open_app_db(None) {
        let _ = record_storage_snapshot(
            &conn,
            &raw.root,
            scanned_at_ms,
            raw.total_allocated_bytes,
            raw.total_logical_bytes,
            raw.total_files,
            &raw.engine,
        );
    }

    // Limit total serialized directory payload cleanly so UI IPC stays sub-10ms.
    let mut pruned_all_dirs = HashMap::new();
    let mut ranked_dirs: Vec<(&String, &AnalysisNode)> = dir_totals.iter().collect();
    ranked_dirs.sort_by_key(|(_, n)| Reverse(n.allocated_bytes));
    for (dir_path, _) in ranked_dirs.into_iter().take(4_000) {
        if let Some(children) = all_dirs.remove(dir_path) {
            pruned_all_dirs.insert(dir_path.clone(), children);
        }
    }
    dir_totals.retain(|k, _| k == &raw.root || pruned_all_dirs.contains_key(k));

    Ok(DirectoryTreeSnapshot {
        root: raw.root,
        engine: raw.engine,
        ntfs_capability,
        elapsed_ms: raw.elapsed_ms,
        scanned_at_ms,
        total_files: raw.total_files,
        total_dirs: raw.total_dirs,
        total_allocated_bytes: raw.total_allocated_bytes,
        total_logical_bytes: raw.total_logical_bytes,
        skipped_reparse: raw.skipped_reparse,
        skipped_denied: raw.skipped_denied,
        root_children,
        all_dirs: pruned_all_dirs,
        dir_totals,
        top_files: raw.top_files,
        extensions: raw.extensions,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn analysis_and_sqlite_snapshots_record_deltas() {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir_all(dir.path().join("alpha")).unwrap();
        fs::write(
            dir.path().join("alpha").join("payload.bin"),
            vec![7u8; 8192],
        )
        .unwrap();

        let cancel = AtomicBool::new(false);
        let snap = analyze_storage(dir.path(), &[], &cancel, &|_, _, _| {}).unwrap();
        assert_eq!(snap.total_files, 1);
        assert!(snap.total_logical_bytes >= 8192);
        assert!(!snap.root_children.is_empty());

        let db_file = dir.path().join("test.db");
        let conn = open_app_db(Some(&db_file)).unwrap();
        let first =
            record_storage_snapshot(&conn, "C:\\", 1000, 10_000, 10_000, 5, "Test").unwrap();
        assert_eq!(first.delta_bytes, 0);
        let second =
            record_storage_snapshot(&conn, "C:\\", 2000, 12_500, 12_500, 7, "Test").unwrap();
        assert_eq!(second.delta_bytes, 2_500);
    }
}
