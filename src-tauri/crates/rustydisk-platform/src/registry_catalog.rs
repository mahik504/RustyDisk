//! Windows installed apps, startup items, Windows 11 system tuning, and maintenance primitives.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledAppEntry {
    pub id: String,
    pub name: String,
    pub publisher: String,
    pub version: String,
    pub install_location: String,
    pub uninstall_string: String,
    pub estimated_bytes: u64,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupEntry {
    pub id: String,
    pub name: String,
    pub command: String,
    pub scope: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemTuningEntry {
    pub id: String,
    pub title: String,
    pub category: String,
    pub description: String,
    pub impact: String,
    pub risk: String,
    pub applied: bool,
    pub supported: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MaintenanceActionEntry {
    pub id: String,
    pub title: String,
    pub category: String,
    pub description: String,
    pub command_preview: String,
    pub requires_elevation: bool,
}

#[cfg(windows)]
mod win_reg {
    use super::*;
    use std::path::Path;
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, KEY_WRITE};
    use winreg::RegKey;

    pub fn collect_installed_apps() -> Vec<InstalledAppEntry> {
        let mut apps = Vec::new();
        let roots = [
            (
                HKEY_LOCAL_MACHINE,
                "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
                "HKLM x64",
            ),
            (
                HKEY_LOCAL_MACHINE,
                "SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
                "HKLM x86",
            ),
            (
                HKEY_CURRENT_USER,
                "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall",
                "Current User",
            ),
        ];

        for (hive, subkey, scope) in roots {
            let Ok(key) = RegKey::predef(hive).open_subkey_with_flags(subkey, KEY_READ) else {
                continue;
            };
            for item_name in key.enum_keys().flatten() {
                let Ok(sub) = key.open_subkey_with_flags(&item_name, KEY_READ) else {
                    continue;
                };
                let name: String = sub.get_value("DisplayName").unwrap_or_default();
                if name.trim().is_empty() {
                    continue;
                }
                let system_component: u32 = sub.get_value("SystemComponent").unwrap_or(0);
                if system_component == 1 {
                    continue;
                }
                let publisher: String = sub.get_value("Publisher").unwrap_or_default();
                let version: String = sub.get_value("DisplayVersion").unwrap_or_default();
                let install_location: String = sub.get_value("InstallLocation").unwrap_or_default();
                let uninstall_string: String = sub.get_value("UninstallString").unwrap_or_default();
                let kb: u32 = sub.get_value("EstimatedSize").unwrap_or(0);
                apps.push(InstalledAppEntry {
                    id: format!("{scope}:{item_name}"),
                    name,
                    publisher: if publisher.is_empty() {
                        "Unknown Publisher".to_string()
                    } else {
                        publisher
                    },
                    version,
                    install_location,
                    uninstall_string,
                    estimated_bytes: u64::from(kb) * 1024,
                    source: scope.to_string(),
                });
            }
        }
        apps.sort_by_key(|a| std::cmp::Reverse(a.estimated_bytes));
        apps
    }

    pub fn collect_startup_entries() -> Vec<StartupEntry> {
        let mut items = Vec::new();
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let paths = [
            (
                &hkcu,
                "Software\\Microsoft\\Windows\\CurrentVersion\\Run",
                "User Run",
            ),
            (
                &hklm,
                "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run",
                "Machine Run",
            ),
        ];

        for (root, path, scope) in paths {
            let Ok(key) = root.open_subkey_with_flags(path, KEY_READ) else {
                continue;
            };
            let approved = root
                .open_subkey_with_flags(
                    "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run",
                    KEY_READ,
                )
                .ok();
            for (name, val) in key.enum_values().flatten() {
                let enabled = approved
                    .as_ref()
                    .and_then(|ak| ak.get_raw_value(&name).ok())
                    .map(|rv| rv.bytes.first().copied().unwrap_or(2) % 2 == 0)
                    .unwrap_or(true);
                items.push(StartupEntry {
                    id: format!("{scope}:{name}"),
                    name,
                    command: val.to_string(),
                    scope: scope.to_string(),
                    enabled,
                });
            }
        }

        if let Some(local) = std::env::var_os("APPDATA") {
            let startup_dir = Path::new(&local)
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs")
                .join("Startup");
            if let Ok(rd) = std::fs::read_dir(startup_dir) {
                for entry in rd.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if name.eq_ignore_ascii_case("desktop.ini") {
                        continue;
                    }
                    items.push(StartupEntry {
                        id: format!("StartupFolder:{name}"),
                        name,
                        command: entry.path().to_string_lossy().into_owned(),
                        scope: "Startup Folder".to_string(),
                        enabled: true,
                    });
                }
            }
        }
        items
    }

    struct RegistryTweakSpec {
        id: &'static str,
        title: &'static str,
        category: &'static str,
        description: &'static str,
        impact: &'static str,
        risk: &'static str,
        subkey: &'static str,
        value_name: &'static str,
        recommended: u32,
        default_val: u32,
        machine_hive: bool,
    }

    const SPECS: &[RegistryTweakSpec] = &[
        RegistryTweakSpec {
            id: "win.explorer.show_extensions",
            title: "Show Known File Extensions in Explorer",
            category: "Developer UX",
            description: "Prevents masqueraded double-extensions by showing exact file suffixes.",
            impact: "Safer inspection of executables and scripts",
            risk: "Safe",
            subkey: "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
            value_name: "HideFileExt",
            recommended: 0,
            default_val: 1,
            machine_hive: false,
        },
        RegistryTweakSpec {
            id: "win.explorer.show_hidden",
            title: "Reveal Hidden Dotfiles & App Caches",
            category: "Developer UX",
            description: "Displays .git, .env, .cache, and hidden project directories inside Explorer.",
            impact: "Faster manual debugging of hidden tool directories",
            risk: "Safe",
            subkey: "Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced",
            value_name: "Hidden",
            recommended: 1,
            default_val: 2,
            machine_hive: false,
        },
        RegistryTweakSpec {
            id: "win.fs.long_paths",
            title: "Enable Win32 Long Paths (>260 chars)",
            category: "Storage & Performance",
            description: "Allows Node.js, Cargo, and Python deep dependency trees to bypass legacy MAX_PATH limits.",
            impact: "Eliminates Windows path-too-long build failures",
            risk: "Safe",
            subkey: "SYSTEM\\CurrentControlSet\\Control\\FileSystem",
            value_name: "LongPathsEnabled",
            recommended: 1,
            default_val: 0,
            machine_hive: true,
        },
        RegistryTweakSpec {
            id: "win.gaming.game_mode",
            title: "Windows Game Mode Scheduling",
            category: "Gaming & GPU",
            description: "Prioritizes foreground GPU/CPU frame scheduling during fullscreen titles.",
            impact: "Reduces background indexer interruptions",
            risk: "Safe",
            subkey: "Software\\Microsoft\\GameBar",
            value_name: "AutoGameModeEnabled",
            recommended: 1,
            default_val: 0,
            machine_hive: false,
        },
        RegistryTweakSpec {
            id: "win.gaming.hags",
            title: "Hardware-Accelerated GPU Scheduling (HAGS)",
            category: "Gaming & GPU",
            description: "Offloads GPU frame scheduling queues directly to supported WDDM 2.7+ GPUs (requires reboot).",
            impact: "Lower frame-time latency on DX12/RTX hardware",
            risk: "Caution",
            subkey: "SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers",
            value_name: "HwSchMode",
            recommended: 2,
            default_val: 1,
            machine_hive: true,
        },
        RegistryTweakSpec {
            id: "win.storage.sense",
            title: "Enable Storage Sense Auto Temp Sweep",
            category: "Storage & Performance",
            description: "Periodically purges stale Windows Recycle Bin and temporary download artifacts.",
            impact: "Sustained background hygiene",
            risk: "Safe",
            subkey: "Software\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy",
            value_name: "01",
            recommended: 1,
            default_val: 0,
            machine_hive: false,
        },
        RegistryTweakSpec {
            id: "win.privacy.tailored_ads",
            title: "Disable Windows Tailored Experiences & Ad ID",
            category: "Privacy",
            description: "Stops per-user advertising identifier tracking across Win32 and UWP apps.",
            impact: "Reduces telemetry profiling",
            risk: "Safe",
            subkey: "Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo",
            value_name: "Enabled",
            recommended: 0,
            default_val: 1,
            machine_hive: false,
        },
        RegistryTweakSpec {
            id: "win.privacy.bing_search",
            title: "Disable Web Search Queries in Start Menu",
            category: "Privacy",
            description: "Keeps Windows Start search strictly local to your drive files and apps.",
            impact: "Faster Start menu responses and zero keystroke search leaks",
            risk: "Safe",
            subkey: "Software\\Policies\\Microsoft\\Windows\\Explorer",
            value_name: "DisableSearchBoxSuggestions",
            recommended: 1,
            default_val: 0,
            machine_hive: false,
        },
    ];

    fn read_spec_state(spec: &RegistryTweakSpec) -> bool {
        let hive = if spec.machine_hive {
            HKEY_LOCAL_MACHINE
        } else {
            HKEY_CURRENT_USER
        };
        let Ok(key) = RegKey::predef(hive).open_subkey_with_flags(spec.subkey, KEY_READ) else {
            return false;
        };
        let val: Result<u32, _> = key.get_value(spec.value_name);
        val.map(|v| v == spec.recommended).unwrap_or(false)
    }

    pub fn list_tuning_catalog() -> Vec<SystemTuningEntry> {
        SPECS
            .iter()
            .map(|s| SystemTuningEntry {
                id: s.id.to_string(),
                title: s.title.to_string(),
                category: s.category.to_string(),
                description: s.description.to_string(),
                impact: s.impact.to_string(),
                risk: s.risk.to_string(),
                applied: read_spec_state(s),
                supported: !s.machine_hive || is_writable_hkcu_fallback_check(s),
            })
            .collect()
    }

    fn is_writable_hkcu_fallback_check(spec: &RegistryTweakSpec) -> bool {
        RegKey::predef(HKEY_LOCAL_MACHINE)
            .open_subkey_with_flags(spec.subkey, KEY_WRITE | KEY_READ)
            .is_ok()
    }

    pub fn apply_tuning_tweak(id: &str, enable: bool) -> Result<SystemTuningEntry, String> {
        let Some(spec) = SPECS.iter().find(|s| s.id == id) else {
            return Err(format!("Unknown tuning setting: {id}"));
        };
        let hive = if spec.machine_hive {
            HKEY_LOCAL_MACHINE
        } else {
            HKEY_CURRENT_USER
        };
        let (key, _) = RegKey::predef(hive)
            .create_subkey_with_flags(spec.subkey, KEY_WRITE | KEY_READ)
            .map_err(|e| {
                format!(
                    "Unable to update {} (requires Administrator permissions for machine-wide policy): {e}",
                    spec.title
                )
            })?;
        let target_value = if enable {
            spec.recommended
        } else {
            spec.default_val
        };
        key.set_value(spec.value_name, &target_value)
            .map_err(|e| format!("Failed writing registry value: {e}"))?;

        Ok(SystemTuningEntry {
            id: spec.id.to_string(),
            title: spec.title.to_string(),
            category: spec.category.to_string(),
            description: spec.description.to_string(),
            impact: spec.impact.to_string(),
            risk: spec.risk.to_string(),
            applied: enable,
            supported: true,
        })
    }
}

pub fn list_installed_apps() -> Vec<InstalledAppEntry> {
    #[cfg(windows)]
    {
        win_reg::collect_installed_apps()
    }
    #[cfg(not(windows))]
    {
        Vec::new()
    }
}

pub fn list_startup_entries() -> Vec<StartupEntry> {
    #[cfg(windows)]
    {
        win_reg::collect_startup_entries()
    }
    #[cfg(not(windows))]
    {
        Vec::new()
    }
}

pub fn list_tuning_entries() -> Vec<SystemTuningEntry> {
    #[cfg(windows)]
    {
        win_reg::list_tuning_catalog()
    }
    #[cfg(not(windows))]
    {
        Vec::new()
    }
}

pub fn toggle_tuning_entry(id: &str, enable: bool) -> Result<SystemTuningEntry, String> {
    #[cfg(windows)]
    {
        win_reg::apply_tuning_tweak(id, enable)
    }
    #[cfg(not(windows))]
    {
        let _ = (id, enable);
        Err("Windows tuning requires Windows".to_string())
    }
}

pub fn list_maintenance_tasks() -> Vec<MaintenanceActionEntry> {
    vec![
        MaintenanceActionEntry {
            id: "maint.dns_flush".to_string(),
            title: "Flush Windows DNS Resolver Cache".to_string(),
            category: "Network".to_string(),
            description: "Clears stale local DNS cache entries to resolve routing changes immediately.".to_string(),
            command_preview: "ipconfig /flushdns".to_string(),
            requires_elevation: false,
        },
        MaintenanceActionEntry {
            id: "maint.store_reset".to_string(),
            title: "Reset Microsoft Store Cache".to_string(),
            category: "Store & Apps".to_string(),
            description: "Refreshes stuck Store downloads without removing signed-in account tokens or installed packages.".to_string(),
            command_preview: "wsreset.exe".to_string(),
            requires_elevation: false,
        },
        MaintenanceActionEntry {
            id: "maint.dism_health".to_string(),
            title: "Scan Windows Component Store Health (DISM)".to_string(),
            category: "System Integrity".to_string(),
            description: "Verifies WinSxS component store integrity in read-only audit mode.".to_string(),
            command_preview: "Dism.exe /Online /Cleanup-Image /ScanHealth".to_string(),
            requires_elevation: true,
        },
        MaintenanceActionEntry {
            id: "maint.sfc_verify".to_string(),
            title: "Verify Protected System Files (SFC)".to_string(),
            category: "System Integrity".to_string(),
            description: "Checks integrity of signed Windows system binaries without auto-overwriting.".to_string(),
            command_preview: "sfc /verifyonly".to_string(),
            requires_elevation: true,
        },
    ]
}

pub fn run_safe_maintenance_task(id: &str) -> Result<String, String> {
    #[cfg(windows)]
    {
        use std::process::Command;
        match id {
            "maint.dns_flush" => {
                let output = Command::new(crate::shell::system32_exe("ipconfig.exe"))
                    .arg("/flushdns")
                    .output()
                    .map_err(|e| format!("Failed invoking ipconfig: {e}"))?;
                if output.status.success() {
                    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
                } else {
                    Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
                }
            }
            "maint.store_reset" => {
                Command::new(crate::shell::system32_exe("wsreset.exe"))
                    .spawn()
                    .map_err(|e| format!("Failed launching wsreset: {e}"))?;
                Ok("Microsoft Store cache reset launched cleanly.".to_string())
            }
            "maint.dism_health" | "maint.sfc_verify" => {
                Err("Elevated maintenance check must be triggered from an Administrator terminal or elevated helper.".to_string())
            }
            _ => Err(format!("Unsupported maintenance task ID: {id}")),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = id;
        Err("Windows maintenance requires Windows".to_string())
    }
}
