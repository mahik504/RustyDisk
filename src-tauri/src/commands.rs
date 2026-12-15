//! Validated Tauri 2 IPC command surface for RustyDisk.
//! Every blocking filesystem/hardware call runs on `tokio::task::spawn_blocking` so the main
//! UI loop stays responsive, cancellation is cooperative via `AtomicBool`, and destructive paths
//! enforce backend protected-path validation + Recycle Bin by default.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use rustydisk_core::analysis::{
    analyze_storage, clear_history_tables, list_operation_history, list_storage_snapshots,
    open_app_db, record_operation_history, AuditRecordInput, DirectoryTreeSnapshot,
    OperationAuditRecord, StorageSnapshotRecord,
};
use rustydisk_core::cleanup::{execute_cleanup_paths, scan_cleanup_candidates, CleanupScanReport};
use rustydisk_core::duplicates::{find_duplicates, DuplicateReport, KeeperRule};
use rustydisk_core::hardware::{list_volumes, sample_hardware_telemetry, HardwareTelemetry};
use rustydisk_core::intelligence::{
    scan_ai_models, scan_dev_vault, scan_gaming_hub, AiModelsReport, DevVaultReport,
    GamingHubReport,
};
use rustydisk_core::mft_scan::{check_ntfs_capability, NtfsCapabilityStatus};
use rustydisk_core::registry_catalog::{
    list_installed_apps, list_maintenance_tasks, list_startup_entries, list_tuning_entries,
    run_safe_maintenance_task, toggle_tuning_entry, InstalledAppEntry, MaintenanceActionEntry,
    StartupEntry, SystemTuningEntry,
};
use rustydisk_core::shell::{reveal_in_explorer, system32_exe, DeletionOutcome};
use rustydisk_platform::PlatformVolume;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};

pub struct ScanCoordinator {
    analyze_token: Mutex<Arc<AtomicBool>>,
    duplicates_token: Mutex<Arc<AtomicBool>>,
}

impl Default for ScanCoordinator {
    fn default() -> Self {
        Self {
            analyze_token: Mutex::new(Arc::new(AtomicBool::new(false))),
            duplicates_token: Mutex::new(Arc::new(AtomicBool::new(false))),
        }
    }
}

impl ScanCoordinator {
    fn next_token(slot: &Mutex<Arc<AtomicBool>>) -> Arc<AtomicBool> {
        let mut guard = slot.lock().unwrap_or_else(|e| e.into_inner());
        // Cancel any previously running scan cleanly instead of resetting its live token.
        guard.store(true, Ordering::SeqCst);
        let fresh = Arc::new(AtomicBool::new(false));
        *guard = Arc::clone(&fresh);
        fresh
    }

    fn cancel_slot(slot: &Mutex<Arc<AtomicBool>>) {
        let guard = slot.lock().unwrap_or_else(|e| e.into_inner());
        guard.store(true, Ordering::SeqCst);
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanProgressPayload {
    pub files: u64,
    pub bytes: u64,
    pub current_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryOverview {
    pub snapshots: Vec<StorageSnapshotRecord>,
    pub operations: Vec<OperationAuditRecord>,
}

#[tauri::command]
pub async fn get_volumes() -> Result<Vec<PlatformVolume>, String> {
    tokio::task::spawn_blocking(list_volumes)
        .await
        .map_err(|e| format!("Volume enumeration worker failed: {e}"))
}

#[tauri::command]
pub async fn get_ntfs_capability(path: String) -> Result<NtfsCapabilityStatus, String> {
    tokio::task::spawn_blocking(move || check_ntfs_capability(Path::new(&path)))
        .await
        .map_err(|e| format!("NTFS capability probe failed: {e}"))
}

#[tauri::command]
pub async fn analyze_path(
    app: AppHandle,
    state: State<'_, ScanCoordinator>,
    path: String,
    exclusions: Vec<String>,
) -> Result<DirectoryTreeSnapshot, String> {
    if path.trim().is_empty() {
        return Err("Target scan path cannot be empty".to_string());
    }
    let cancel = ScanCoordinator::next_token(&state.analyze_token);
    let app_clone = app.clone();

    tokio::task::spawn_blocking(move || {
        let last_emit = std::sync::Mutex::new(Instant::now());
        analyze_storage(
            Path::new(&path),
            &exclusions,
            &cancel,
            &|files, bytes, cur| {
                if let Ok(mut guard) = last_emit.try_lock() {
                    if guard.elapsed().as_millis() >= 90 {
                        *guard = Instant::now();
                        let _ = app_clone.emit(
                            "rustydisk://scan-progress",
                            ScanProgressPayload {
                                files,
                                bytes,
                                current_path: cur.to_string(),
                            },
                        );
                    }
                }
            },
        )
    })
    .await
    .map_err(|e| format!("Scan task aborted: {e}"))?
}

#[tauri::command]
pub fn cancel_analysis(state: State<'_, ScanCoordinator>) {
    ScanCoordinator::cancel_slot(&state.analyze_token);
}

#[tauri::command]
pub async fn run_duplicate_scan(
    state: State<'_, ScanCoordinator>,
    path: String,
    min_bytes: u64,
    keeper_rule: KeeperRule,
    exclusions: Vec<String>,
) -> Result<DuplicateReport, String> {
    if path.trim().is_empty() {
        return Err("Duplicate scan path cannot be empty".to_string());
    }
    let cancel = ScanCoordinator::next_token(&state.duplicates_token);

    tokio::task::spawn_blocking(move || {
        find_duplicates(
            Path::new(&path),
            min_bytes,
            keeper_rule,
            &exclusions,
            &cancel,
        )
    })
    .await
    .map_err(|e| format!("Duplicate scan worker failed: {e}"))?
}

#[tauri::command]
pub fn cancel_duplicate_scan(state: State<'_, ScanCoordinator>) {
    ScanCoordinator::cancel_slot(&state.duplicates_token);
}

#[tauri::command]
pub async fn scan_cleanup() -> Result<CleanupScanReport, String> {
    tokio::task::spawn_blocking(scan_cleanup_candidates)
        .await
        .map_err(|e| format!("Cleanup scan failed: {e}"))
}

#[tauri::command]
pub async fn execute_cleanup(
    category: String,
    paths: Vec<String>,
    clear_contents_only: bool,
    permanent: bool,
) -> Result<DeletionOutcome, String> {
    if paths.is_empty() {
        return Err("No target paths selected".to_string());
    }
    tokio::task::spawn_blocking(move || {
        execute_cleanup_paths(&category, &paths, clear_contents_only, permanent)
    })
    .await
    .map_err(|e| format!("Cleanup execution failed: {e}"))
}

#[tauri::command]
pub async fn scan_dev_vault_cmd(
    custom_roots: Option<Vec<String>>,
) -> Result<DevVaultReport, String> {
    tokio::task::spawn_blocking(move || {
        let slice = custom_roots.as_deref();
        scan_dev_vault(slice)
    })
    .await
    .map_err(|e| format!("Developer Vault scan failed: {e}"))
}

#[tauri::command]
pub async fn scan_ai_models_cmd() -> Result<AiModelsReport, String> {
    tokio::task::spawn_blocking(scan_ai_models)
        .await
        .map_err(|e| format!("AI Models scan failed: {e}"))
}

#[tauri::command]
pub async fn scan_gaming_hub_cmd() -> Result<GamingHubReport, String> {
    tokio::task::spawn_blocking(scan_gaming_hub)
        .await
        .map_err(|e| format!("Gaming Hub scan failed: {e}"))
}

#[tauri::command]
pub async fn sample_hardware() -> Result<HardwareTelemetry, String> {
    tokio::task::spawn_blocking(sample_hardware_telemetry)
        .await
        .map_err(|e| format!("Hardware telemetry worker failed: {e}"))
}

#[tauri::command]
pub async fn list_installed_apps_cmd() -> Result<Vec<InstalledAppEntry>, String> {
    tokio::task::spawn_blocking(list_installed_apps)
        .await
        .map_err(|e| format!("Failed reading installed apps: {e}"))
}

/// Validates app_id directly against Windows Registry entries on the backend so arbitrary
/// command strings can never be supplied across IPC.
#[tauri::command]
pub async fn launch_app_uninstaller_cmd(app_id: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let apps = list_installed_apps();
        let entry = apps
            .into_iter()
            .find(|a| a.id == app_id)
            .ok_or_else(|| "Selected application entry no longer exists in Registry".to_string())?;
        if entry.uninstall_string.trim().is_empty() {
            return Err("No native uninstall command registered for this application".to_string());
        }
        #[cfg(windows)]
        {
            fn is_valid_msi_guid(raw: &str) -> bool {
                let b = raw.as_bytes();
                b.len() == 38
                    && b[0] == b'{'
                    && b[37] == b'}'
                    && b[9] == b'-'
                    && b[14] == b'-'
                    && b[19] == b'-'
                    && b[24] == b'-'
                    && b[1..37]
                        .iter()
                        .enumerate()
                        .all(|(i, c)| matches!(i, 8 | 13 | 18 | 23) || c.is_ascii_hexdigit())
            }

            let raw = entry.uninstall_string.trim();
            if raw.to_ascii_lowercase().contains("msiexec") {
                if let Some(idx) = raw.find('{') {
                    if let Some(end) = raw[idx..].find('}') {
                        let guid = &raw[idx..=idx + end];
                        if is_valid_msi_guid(guid) {
                            std::process::Command::new(system32_exe("msiexec.exe"))
                                .args(["/x", guid])
                                .spawn()
                                .map_err(|e| format!("Failed starting MSI uninstaller: {e}"))?;
                            return Ok(format!(
                                "Launched Windows Installer uninstall for {}",
                                entry.name
                            ));
                        }
                    }
                }
            }

            let (exe_path, rest_args) = if let Some(stripped) = raw.strip_prefix('"') {
                if let Some(end_q) = stripped.find('"') {
                    (&stripped[..end_q], stripped[end_q + 1..].trim())
                } else {
                    (stripped, "")
                }
            } else if let Some(exe_end) = raw.to_ascii_lowercase().find(".exe") {
                let split_at = exe_end + 4;
                (&raw[..split_at], raw[split_at..].trim())
            } else {
                (raw, "")
            };

            if !exe_path.is_empty() && Path::new(exe_path).is_file() {
                let mut cmd = std::process::Command::new(exe_path);
                if !rest_args.is_empty() {
                    cmd.args(rest_args.split_whitespace());
                }
                cmd.spawn()
                    .map_err(|e| format!("Failed launching uninstaller executable: {e}"))?;
                Ok(format!("Launched native uninstaller for {}", entry.name))
            } else {
                let win_dir = std::env::var_os("SystemRoot")
                    .or_else(|| std::env::var_os("WINDIR"))
                    .map(PathBuf::from)
                    .unwrap_or_else(|| PathBuf::from("C:\\Windows"));
                std::process::Command::new(win_dir.join("explorer.exe"))
                    .arg("ms-settings:appsfeatures")
                    .spawn()
                    .map_err(|e| format!("Failed opening Windows Installed Apps: {e}"))?;
                Ok(format!(
                    "Opened Windows Settings Apps & Features for {}",
                    entry.name
                ))
            }
        }
        #[cfg(not(windows))]
        {
            let _ = entry;
            Err("Windows app uninstaller only runs on Windows".to_string())
        }
    })
    .await
    .map_err(|e| format!("Uninstaller worker failed: {e}"))?
}

#[tauri::command]
pub async fn list_startup_entries_cmd() -> Result<Vec<StartupEntry>, String> {
    tokio::task::spawn_blocking(list_startup_entries)
        .await
        .map_err(|e| format!("Failed reading startup entries: {e}"))
}

#[tauri::command]
pub async fn list_tuning_entries_cmd() -> Result<Vec<SystemTuningEntry>, String> {
    tokio::task::spawn_blocking(list_tuning_entries)
        .await
        .map_err(|e| format!("Failed reading system tuning state: {e}"))
}

#[tauri::command]
pub async fn toggle_tuning_entry_cmd(
    id: String,
    enable: bool,
) -> Result<SystemTuningEntry, String> {
    tokio::task::spawn_blocking(move || toggle_tuning_entry(&id, enable))
        .await
        .map_err(|e| format!("Tuning worker failed: {e}"))?
}

#[tauri::command]
pub async fn list_maintenance_tasks_cmd() -> Result<Vec<MaintenanceActionEntry>, String> {
    Ok(list_maintenance_tasks())
}

#[tauri::command]
pub async fn run_maintenance_task_cmd(id: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let res = run_safe_maintenance_task(&id);
        if let Ok(msg) = &res {
            if let Ok(conn) = open_app_db(None) {
                let _ = record_operation_history(
                    &conn,
                    &AuditRecordInput {
                        category: "System Maintenance",
                        action: &id,
                        target_count: 1,
                        freed_bytes: 0,
                        used_trash: false,
                        failed_count: 0,
                        summary: msg,
                    },
                );
            }
        }
        res
    })
    .await
    .map_err(|e| format!("Maintenance worker failed: {e}"))?
}

#[tauri::command]
pub async fn list_history_data() -> Result<HistoryOverview, String> {
    tokio::task::spawn_blocking(|| {
        let conn = open_app_db(None)?;
        let snapshots = list_storage_snapshots(&conn)?;
        let operations = list_operation_history(&conn)?;
        Ok(HistoryOverview {
            snapshots,
            operations,
        })
    })
    .await
    .map_err(|e| format!("Failed reading SQLite history: {e}"))?
}

#[tauri::command]
pub async fn clear_history_data(snapshots: bool, operations: bool) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let conn = open_app_db(None)?;
        clear_history_tables(&conn, snapshots, operations)
    })
    .await
    .map_err(|e| format!("Failed clearing SQLite history: {e}"))?
}

#[tauri::command]
pub async fn reveal_path_cmd(path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || reveal_in_explorer(Path::new(&path)))
        .await
        .map_err(|e| format!("Reveal worker failed: {e}"))?
}
