//! Allowlisted privileged helper binary for optional elevated NTFS checks and signed Windows
//! system integrity diagnostics (`Dism /ScanHealth`, `sfc /verifyonly`).
//!
//! Security boundary: never executes arbitrary strings or user-supplied commands; accepts only an
//! explicit subcommand enum (`probe-volume`, `run-maintenance`).

use std::path::Path;
use std::process::{Command, ExitCode};

use rustydisk_platform::mft_scan::check_ntfs_capability;
use rustydisk_platform::shell::system32_exe;
use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HelperResponse<T: Serialize> {
    ok: bool,
    payload: Option<T>,
    error: Option<String>,
}

fn emit_json<T: Serialize>(resp: &HelperResponse<T>) {
    if let Ok(text) = serde_json::to_string_pretty(resp) {
        println!("{text}");
    }
}

fn validate_drive_root(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let bytes = trimmed.as_bytes();
    if bytes.len() < 2 || !bytes[0].is_ascii_alphabetic() || bytes[1] != b':' {
        return Err("Expected a local Windows drive specifier such as C:\\".to_string());
    }
    let letter = (bytes[0] as char).to_ascii_uppercase();
    Ok(format!("{letter}:\\"))
}

fn run_allowlisted_maintenance(task_id: &str) -> Result<String, String> {
    #[cfg(windows)]
    {
        match task_id {
            "maint.dism_health" => {
                let output = Command::new(system32_exe("Dism.exe"))
                    .args(["/Online", "/Cleanup-Image", "/ScanHealth"])
                    .output()
                    .map_err(|e| format!("Failed invoking Dism.exe: {e}"))?;
                let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                if output.status.success() {
                    Ok(stdout)
                } else {
                    Err(if stderr.is_empty() { stdout } else { stderr })
                }
            }
            "maint.sfc_verify" => {
                let output = Command::new(system32_exe("sfc.exe"))
                    .arg("/verifyonly")
                    .output()
                    .map_err(|e| format!("Failed invoking sfc.exe: {e}"))?;
                let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                if output.status.success() {
                    Ok(stdout)
                } else {
                    Err(if stderr.is_empty() { stdout } else { stderr })
                }
            }
            _ => Err(format!("Maintenance task ID not allowlisted: {task_id}")),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = task_id;
        Err("Privileged helper operates on Windows hosts only".to_string())
    }
}

fn main() -> ExitCode {
    let mut args = std::env::args().skip(1);
    let Some(cmd) = args.next() else {
        emit_json(&HelperResponse::<String> {
            ok: false,
            payload: None,
            error: Some(
                "Missing subcommand (expected: probe-volume | run-maintenance)".to_string(),
            ),
        });
        return ExitCode::from(2);
    };

    match cmd.as_str() {
        "probe-volume" => {
            let raw = args.next().unwrap_or_else(|| "C:\\".to_string());
            match validate_drive_root(&raw) {
                Ok(root) => {
                    let status = check_ntfs_capability(Path::new(&root));
                    emit_json(&HelperResponse {
                        ok: true,
                        payload: Some(status),
                        error: None,
                    });
                    ExitCode::SUCCESS
                }
                Err(err) => {
                    emit_json(&HelperResponse::<String> {
                        ok: false,
                        payload: None,
                        error: Some(err),
                    });
                    ExitCode::from(2)
                }
            }
        }
        "run-maintenance" => {
            let Some(task_id) = args.next() else {
                emit_json(&HelperResponse::<String> {
                    ok: false,
                    payload: None,
                    error: Some("Missing maintenance task ID".to_string()),
                });
                return ExitCode::from(2);
            };
            match run_allowlisted_maintenance(&task_id) {
                Ok(msg) => {
                    emit_json(&HelperResponse {
                        ok: true,
                        payload: Some(msg),
                        error: None,
                    });
                    ExitCode::SUCCESS
                }
                Err(err) => {
                    emit_json(&HelperResponse::<String> {
                        ok: false,
                        payload: None,
                        error: Some(err),
                    });
                    ExitCode::from(1)
                }
            }
        }
        other => {
            emit_json(&HelperResponse::<String> {
                ok: false,
                payload: None,
                error: Some(format!("Unknown subcommand: {other}")),
            });
            ExitCode::from(2)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_drive_specifiers_and_rejects_injection() {
        assert_eq!(validate_drive_root("c:").unwrap(), "C:\\");
        assert_eq!(validate_drive_root("D:\\").unwrap(), "D:\\");
        assert!(validate_drive_root("C:\\Windows\\System32").is_ok()); // normalizes to drive root
        assert!(validate_drive_root("; rm -rf /").is_err());
        assert!(run_allowlisted_maintenance("cmd.exe /c whoami").is_err());
    }
}
