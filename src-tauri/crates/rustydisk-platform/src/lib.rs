pub mod hardware;
pub mod mft_scan;
pub mod ntquery_scan;
pub mod registry_catalog;
pub mod shell;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformVolume {
    pub mount_point: String,
    pub label: String,
    pub file_system: String,
    pub total_bytes: u64,
    pub available_bytes: u64,
    pub used_bytes: u64,
    pub is_system: bool,
    pub is_removable: bool,
}

#[derive(Debug, Clone)]
pub struct RawDirEntry {
    pub parent_id: u32,
    pub name: String,
    pub logical_bytes: u64,
    pub allocated_bytes: u64,
    pub modified_ms: i64,
    pub file_id: u64,
    pub is_dir: bool,
    pub is_reparse: bool,
}

#[derive(Debug, Clone)]
pub struct TraversalSummary {
    pub root_path: String,
    pub engine_used: &'static str,
    pub total_files: u64,
    pub total_dirs: u64,
    pub total_logical_bytes: u64,
    pub total_allocated_bytes: u64,
    pub skipped_reparse: u64,
    pub skipped_denied: u64,
    pub elapsed_ms: u64,
}
