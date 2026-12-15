//! Safe native filesystem trash, reveal, and path-protection primitives.

use std::path::{Component, Path, PathBuf};
use std::process::Command;

use serde::{Deserialize, Serialize};

/// Resolves standard Windows system binaries strictly from `%SystemRoot%\System32`
/// to prevent CWD or local-directory binary planting.
pub fn system32_exe(binary: &str) -> PathBuf {
    let root = std::env::var_os("SystemRoot")
        .or_else(|| std::env::var_os("WINDIR"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("C:\\Windows"));
    root.join("System32").join(binary)
}

/// Detects symbolic links, NTFS junctions, and reparse points without following links.
pub fn has_reparse_or_symlink(path: &Path) -> bool {
    let Ok(meta) = std::fs::symlink_metadata(path) else {
        return false;
    };
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
        (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0
    }
    #[cfg(not(windows))]
    {
        false
    }
}

fn check_normalized_components(normalized: &str, path: &Path) -> Option<&'static str> {
    if normalized.is_empty() {
        return Some("Empty path is disallowed");
    }
    if normalized.starts_with("\\\\.\\") {
        return Some("Raw device paths are protected");
    }

    let stripped = normalized.strip_prefix("\\\\?\\").unwrap_or(normalized);
    let bytes = stripped.as_bytes();

    // Drive-relative (e.g. C:foo) or root-only paths (C:\, \) must never be deleted.
    if stripped == "\\"
        || (bytes.len() == 2 && bytes[1] == b':')
        || (bytes.len() <= 3 && stripped.ends_with(":\\"))
    {
        return Some("Drive root is protected");
    }
    if !(bytes.len() >= 3
        && bytes[0].is_ascii_alphabetic()
        && bytes[1] == b':'
        && bytes[2] == b'\\')
        && !stripped.starts_with("\\\\")
    {
        #[cfg(windows)]
        return Some("Relative paths are disallowed for destructive operations");
    }

    let critical_prefixes = [
        "c:\\windows",
        "c:\\program files\\windowsapps",
        "c:\\system volume information",
        "c:\\$recycle.bin",
        "c:\\recovery",
        "c:\\programdata\\microsoft\\windows defender",
    ];
    for prefix in critical_prefixes {
        if stripped == prefix || stripped.starts_with(&format!("{prefix}\\")) {
            return Some("Critical operating system location");
        }
    }

    for component in path.components() {
        let part = component.as_os_str().to_string_lossy().to_ascii_lowercase();
        if part == ".git" || part == ".ssh" || part == ".gnupg" || part == ".aws" {
            return Some("Protected repository or credential directory");
        }
        if part == ".env" || part.starts_with(".env.") {
            return Some("Protected environment secret file");
        }
        if matches!(
            part.as_str(),
            "package-lock.json" | "pnpm-lock.yaml" | "cargo.lock" | "yarn.lock"
        ) {
            return Some("Protected dependency lockfile");
        }
    }

    None
}

/// Validates that a candidate path is never relative, traversing via `..`, pointing through a
/// junction/symlink into an OS root, system directory, `.git`, `.env`, or credential store.
pub fn is_path_protected(path: &Path) -> Option<&'static str> {
    if path.components().any(|c| matches!(c, Component::ParentDir)) {
        return Some("Parent traversal segments (..) are disallowed");
    }

    let raw = path.to_string_lossy();
    let lower = raw.trim().to_ascii_lowercase().replace('/', "\\");
    if let Some(reason) = check_normalized_components(&lower, path) {
        return Some(reason);
    }

    if has_reparse_or_symlink(path) {
        return Some("Refusing to traverse symbolic link or junction");
    }

    // Check resolved canonical target so an intermediate junction cannot alias C:\Windows or .ssh.
    if let Ok(canon) = std::fs::canonicalize(path) {
        let canon_lower = canon
            .to_string_lossy()
            .to_ascii_lowercase()
            .replace('/', "\\");
        if let Some(reason) = check_normalized_components(&canon_lower, &canon) {
            return Some(reason);
        }
    }

    None
}

pub fn reveal_in_explorer(path: &Path) -> Result<(), String> {
    if !path.exists() {
        return Err("Target path no longer exists".to_string());
    }
    #[cfg(windows)]
    {
        let arg = format!("/select,{}", path.to_string_lossy());
        let root = std::env::var_os("SystemRoot")
            .or_else(|| std::env::var_os("WINDIR"))
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("C:\\Windows"));
        Command::new(root.join("explorer.exe"))
            .arg(arg)
            .spawn()
            .map_err(|e| format!("Failed to open Explorer: {e}"))?;
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        Err("Explorer reveal is supported on Windows".to_string())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeletionOutcome {
    pub removed_paths: Vec<String>,
    pub failed: Vec<(String, String)>,
    pub freed_bytes: u64,
    pub used_trash: bool,
}

#[cfg(windows)]
fn send_to_recycle_bin(path: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::{
        SHFileOperationW, FOF_ALLOWUNDO, FOF_NOCONFIRMATION, FOF_NOERRORUI, FOF_SILENT, FO_DELETE,
        SHFILEOPSTRUCTW,
    };

    // SHFileOperationW with FOF_ALLOWUNDO requires standard X:\ paths without \\?\.
    let raw = path.to_string_lossy();
    let clean = raw.strip_prefix("\\\\?\\").unwrap_or(&raw);
    let mut wide: Vec<u16> = Path::new(clean).as_os_str().encode_wide().collect();
    wide.push(0);
    wide.push(0);

    let mut op = SHFILEOPSTRUCTW {
        hwnd: std::ptr::null_mut(),
        wFunc: FO_DELETE,
        pFrom: wide.as_ptr(),
        pTo: std::ptr::null(),
        fFlags: (FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_NOERRORUI | FOF_SILENT) as u16,
        fAnyOperationsAborted: 0,
        hNameMappings: std::ptr::null_mut(),
        lpszProgressTitle: std::ptr::null(),
    };

    let code = unsafe { SHFileOperationW(&mut op) };
    if code == 0 && op.fAnyOperationsAborted == 0 {
        Ok(())
    } else {
        Err(format!("Recycle Bin operation returned error code {code}"))
    }
}

fn dir_or_file_size(path: &Path) -> u64 {
    if let Ok(meta) = std::fs::symlink_metadata(path) {
        if meta.file_type().is_symlink() {
            return 0;
        }
        if meta.is_file() {
            return meta.len();
        }
        if meta.is_dir() {
            let mut sum = 0u64;
            if let Ok(rd) = std::fs::read_dir(path) {
                for entry in rd.flatten() {
                    sum = sum.saturating_add(dir_or_file_size(&entry.path()));
                }
            }
            return sum;
        }
    }
    0
}

pub fn remove_paths(paths: &[String], permanent: bool) -> DeletionOutcome {
    let mut removed_paths = Vec::new();
    let mut failed = Vec::new();
    let mut freed_bytes = 0u64;

    for raw in paths {
        let path = Path::new(raw);
        if let Some(reason) = is_path_protected(path) {
            failed.push((raw.clone(), reason.to_string()));
            continue;
        }
        let Ok(meta) = std::fs::symlink_metadata(path) else {
            failed.push((raw.clone(), "Path does not exist".to_string()));
            continue;
        };
        if has_reparse_or_symlink(path) {
            failed.push((
                raw.clone(),
                "Refusing to traverse symbolic link or junction".to_string(),
            ));
            continue;
        }

        let estimated = dir_or_file_size(path);
        let op_res = if !permanent {
            #[cfg(windows)]
            {
                send_to_recycle_bin(path)
            }
            #[cfg(not(windows))]
            {
                Err("Permanent deletion required off-Windows".to_string())
            }
        } else if meta.is_dir() {
            std::fs::remove_dir_all(path).map_err(|e| e.to_string())
        } else {
            std::fs::remove_file(path).map_err(|e| e.to_string())
        };

        match op_res {
            Ok(()) => {
                freed_bytes = freed_bytes.saturating_add(estimated);
                removed_paths.push(raw.clone());
            }
            Err(err) => failed.push((raw.clone(), err)),
        }
    }

    DeletionOutcome {
        removed_paths,
        failed,
        freed_bytes,
        used_trash: !permanent && cfg!(windows),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_traversal_prefixes_and_sensitive_files() {
        assert!(is_path_protected(Path::new("C:\\")).is_some());
        assert!(is_path_protected(Path::new("C:")).is_some());
        assert!(is_path_protected(Path::new("\\")).is_some());
        assert!(is_path_protected(Path::new("\\\\?\\C:\\Windows")).is_some());
        assert!(is_path_protected(Path::new("\\\\.\\C:")).is_some());
        assert!(is_path_protected(Path::new("C:\\Temp\\..\\Windows")).is_some());
        assert!(is_path_protected(Path::new("relative\\temp.txt")).is_some());
        assert!(is_path_protected(Path::new("C:\\Dev\\proj\\.git\\HEAD")).is_some());
        assert!(is_path_protected(Path::new("C:\\Dev\\proj\\.env.local")).is_some());
        assert!(is_path_protected(Path::new("C:\\Dev\\proj\\Cargo.lock")).is_some());
        assert!(
            is_path_protected(Path::new("C:\\Users\\Dev\\AppData\\Local\\Temp\\foo")).is_none()
        );
    }
}
