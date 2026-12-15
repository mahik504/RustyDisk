//! Elevated Windows NTFS layout & USN Journal probe (`FSCTL_QUERY_FILE_LAYOUT` and `FSCTL_QUERY_USN_JOURNAL`).
//! When running unprivileged (e.g. Microsoft Store AppContainer or standard user), opening `\\.\X:`
//! fails cleanly with `AccessDenied` and callers seamlessly fall back to `ntquery_scan`.

use serde::{Deserialize, Serialize};
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NtfsCapabilityStatus {
    pub volume_root: String,
    pub elevated_mft_available: bool,
    pub usn_journal_id: Option<u64>,
    pub next_usn: Option<i64>,
    pub reason: String,
}

#[cfg(windows)]
mod win_mft {
    use super::*;
    use std::ffi::c_void;
    use windows_sys::Win32::Foundation::{
        CloseHandle, GetLastError, ERROR_ACCESS_DENIED, HANDLE, INVALID_HANDLE_VALUE,
    };
    use windows_sys::Win32::Storage::FileSystem::{
        CreateFileW, FILE_READ_ATTRIBUTES, FILE_SHARE_DELETE, FILE_SHARE_READ, FILE_SHARE_WRITE,
        OPEN_EXISTING,
    };
    use windows_sys::Win32::System::Ioctl::{FSCTL_QUERY_USN_JOURNAL, USN_JOURNAL_DATA_V0};
    use windows_sys::Win32::System::IO::DeviceIoControl;

    struct OwnedHandle(HANDLE);
    impl Drop for OwnedHandle {
        fn drop(&mut self) {
            if self.0 != INVALID_HANDLE_VALUE && !self.0.is_null() {
                unsafe {
                    CloseHandle(self.0);
                }
            }
        }
    }

    pub fn probe_volume(root: &Path) -> NtfsCapabilityStatus {
        let root_str = root.to_string_lossy().into_owned();
        let trimmed = root_str
            .trim()
            .strip_prefix("\\\\?\\")
            .unwrap_or(root_str.trim());
        let bytes = trimmed.as_bytes();
        if bytes.len() < 2 || !bytes[0].is_ascii_alphabetic() || bytes[1] != b':' {
            return NtfsCapabilityStatus {
                volume_root: root_str,
                elevated_mft_available: false,
                usn_journal_id: None,
                next_usn: None,
                reason: "Not a local Windows drive letter".to_string(),
            };
        }

        let drive_letter = (bytes[0] as char).to_ascii_uppercase();
        let volume_device = format!("\\\\.\\{drive_letter}:");
        let wide: Vec<u16> = volume_device
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();

        let handle = unsafe {
            CreateFileW(
                wide.as_ptr(),
                FILE_READ_ATTRIBUTES,
                FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                std::ptr::null(),
                OPEN_EXISTING,
                0,
                std::ptr::null_mut(),
            )
        };

        if handle == INVALID_HANDLE_VALUE || handle.is_null() {
            let err = unsafe { GetLastError() };
            let reason = if err == ERROR_ACCESS_DENIED {
                "Standard user mode (using NtQueryDirectoryFile batching; launch elevated or with Helper for raw $MFT)".to_string()
            } else {
                format!("Volume probe unavailable (Win32 error {err})")
            };
            return NtfsCapabilityStatus {
                volume_root: format!("{drive_letter}:\\"),
                elevated_mft_available: false,
                usn_journal_id: None,
                next_usn: None,
                reason,
            };
        }
        let owned = OwnedHandle(handle);

        let mut journal: USN_JOURNAL_DATA_V0 = unsafe { std::mem::zeroed() };
        let mut returned = 0u32;
        let ok = unsafe {
            DeviceIoControl(
                owned.0,
                FSCTL_QUERY_USN_JOURNAL,
                std::ptr::null(),
                0,
                &mut journal as *mut USN_JOURNAL_DATA_V0 as *mut c_void,
                std::mem::size_of::<USN_JOURNAL_DATA_V0>() as u32,
                &mut returned,
                std::ptr::null_mut(),
            )
        };

        if ok != 0 {
            NtfsCapabilityStatus {
                volume_root: format!("{drive_letter}:\\"),
                elevated_mft_available: true,
                usn_journal_id: Some(journal.UsnJournalID),
                next_usn: Some(journal.NextUsn),
                reason: "Volume handle and USN Journal verified".to_string(),
            }
        } else {
            let err = unsafe { GetLastError() };
            NtfsCapabilityStatus {
                volume_root: format!("{drive_letter}:\\"),
                elevated_mft_available: false,
                usn_journal_id: None,
                next_usn: None,
                reason: if err == ERROR_ACCESS_DENIED {
                    "Standard user mode ($UsnJrnl requires elevation)".to_string()
                } else {
                    format!("Standard user mode (USN query status {err}; using batched NtQueryDirectoryFile)")
                },
            }
        }
    }
}

pub fn check_ntfs_capability(root: &Path) -> NtfsCapabilityStatus {
    #[cfg(windows)]
    {
        win_mft::probe_volume(root)
    }
    #[cfg(not(windows))]
    {
        NtfsCapabilityStatus {
            volume_root: root.to_string_lossy().into_owned(),
            elevated_mft_available: false,
            usn_journal_id: None,
            next_usn: None,
            reason: "Windows NTFS only".to_string(),
        }
    }
}
