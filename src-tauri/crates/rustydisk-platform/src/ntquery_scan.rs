//! High-throughput Windows directory traversal using batched `NtQueryDirectoryFile`
//! (`FileIdFullDirectoryInformation`). Retrieves `EndOfFile`, `AllocationSize`,
//! attributes, timestamps, and 64-bit NTFS `FileId` in a single kernel buffer call per
//! directory without per-file `GetCompressedFileSizeW` syscalls.

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap, HashSet, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScannedEntry {
    pub path: String,
    pub parent_path: String,
    pub name: String,
    pub extension: String,
    pub logical_bytes: u64,
    pub allocated_bytes: u64,
    pub modified_ms: i64,
    pub file_id: u64,
    pub is_dir: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DirectoryStats {
    pub path: String,
    pub parent_path: String,
    pub name: String,
    pub direct_allocated_bytes: u64,
    pub direct_logical_bytes: u64,
    pub direct_file_count: u64,
    pub modified_ms: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionStat {
    pub extension: String,
    pub allocated_bytes: u64,
    pub logical_bytes: u64,
    pub file_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamingArenaOutput {
    pub root: String,
    pub engine: String,
    pub elapsed_ms: u64,
    pub total_files: u64,
    pub total_dirs: u64,
    pub total_logical_bytes: u64,
    pub total_allocated_bytes: u64,
    pub skipped_reparse: u64,
    pub skipped_denied: u64,
    pub dirs: HashMap<String, DirectoryStats>,
    pub top_files: Vec<ScannedEntry>,
    pub extensions: Vec<ExtensionStat>,
}

struct VisitedItem<'a> {
    name: &'a str,
    logical_bytes: u64,
    allocated_bytes: u64,
    modified_ms: i64,
    file_id: u64,
    is_dir: bool,
}

#[cfg(windows)]
mod win_impl {
    use super::*;
    use std::ffi::c_void;
    use windows_sys::Wdk::Storage::FileSystem::{
        FileIdFullDirectoryInformation, NtQueryDirectoryFile, FILE_ID_FULL_DIR_INFORMATION,
    };
    use windows_sys::Win32::Foundation::{
        CloseHandle, HANDLE, INVALID_HANDLE_VALUE, NTSTATUS, STATUS_NO_MORE_FILES,
    };
    use windows_sys::Win32::Storage::FileSystem::{
        CreateFileW, FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_REPARSE_POINT,
        FILE_FLAG_BACKUP_SEMANTICS, FILE_LIST_DIRECTORY, FILE_SHARE_DELETE, FILE_SHARE_READ,
        FILE_SHARE_WRITE, OPEN_EXISTING, SYNCHRONIZE,
    };
    use windows_sys::Win32::System::IO::IO_STATUS_BLOCK;

    const FILETIME_UNIX_EPOCH_DIFF_100NS: i64 = 116_444_736_000_000_000;
    const BUFFER_BYTES: usize = 64 * 1024;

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

    fn filetime_to_unix_ms(filetime: i64) -> i64 {
        if filetime <= FILETIME_UNIX_EPOCH_DIFF_100NS {
            0
        } else {
            (filetime - FILETIME_UNIX_EPOCH_DIFF_100NS) / 10_000
        }
    }

    fn nt_success(status: NTSTATUS) -> bool {
        status >= 0
    }

    fn encode_extended_path(path: &Path) -> Vec<u16> {
        let raw_str = path.to_string_lossy().replace('/', "\\");
        let raw: Vec<u16> = raw_str.encode_utf16().collect();
        if raw.starts_with(&['\\' as u16, '\\' as u16, '?' as u16, '\\' as u16]) {
            let mut out = raw;
            out.push(0);
            out
        } else if raw.len() >= 3
            && (raw[0] as u8 as char).is_ascii_alphabetic()
            && raw[1] == ':' as u16
            && raw[2] == '\\' as u16
        {
            let mut out = vec!['\\' as u16, '\\' as u16, '?' as u16, '\\' as u16];
            out.extend(raw);
            out.push(0);
            out
        } else {
            let mut out = raw;
            out.push(0);
            out
        }
    }

    pub fn visit_directory_entries(
        dir: &Path,
        buffer: &mut [u8],
        skipped_reparse: &AtomicU64,
        skipped_denied: &AtomicU64,
        on_item: &mut dyn FnMut(VisitedItem<'_>),
    ) {
        let wide = encode_extended_path(dir);
        let raw_handle = unsafe {
            CreateFileW(
                wide.as_ptr(),
                FILE_LIST_DIRECTORY | SYNCHRONIZE,
                FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                std::ptr::null(),
                OPEN_EXISTING,
                FILE_FLAG_BACKUP_SEMANTICS,
                std::ptr::null_mut(),
            )
        };

        if raw_handle == INVALID_HANDLE_VALUE || raw_handle.is_null() {
            skipped_denied.fetch_add(1, Ordering::Relaxed);
            return;
        }
        let handle = OwnedHandle(raw_handle);

        let mut io_status: IO_STATUS_BLOCK = unsafe { std::mem::zeroed() };
        let mut restart_scan: u8 = 1;
        let mut decoded_name = String::with_capacity(260);

        loop {
            let status = unsafe {
                NtQueryDirectoryFile(
                    handle.0,
                    std::ptr::null_mut(),
                    None,
                    std::ptr::null_mut(),
                    &mut io_status,
                    buffer.as_mut_ptr() as *mut c_void,
                    buffer.len().min(BUFFER_BYTES) as u32,
                    FileIdFullDirectoryInformation,
                    0,
                    std::ptr::null(),
                    restart_scan,
                )
            };
            restart_scan = 0;

            if status == STATUS_NO_MORE_FILES {
                break;
            }
            if !nt_success(status) {
                skipped_denied.fetch_add(1, Ordering::Relaxed);
                break;
            }

            let mut offset: usize = 0;
            loop {
                if offset + std::mem::size_of::<FILE_ID_FULL_DIR_INFORMATION>() > buffer.len() {
                    break;
                }
                // Buffer is a byte slice; read_unaligned avoids alignment/aliasing UB cleanly.
                let entry_ptr =
                    unsafe { buffer.as_ptr().add(offset) as *const FILE_ID_FULL_DIR_INFORMATION };
                let entry = unsafe { std::ptr::read_unaligned(entry_ptr) };

                let name_bytes = entry.FileNameLength as usize;
                let name_offset =
                    offset + std::mem::offset_of!(FILE_ID_FULL_DIR_INFORMATION, FileName);
                if name_bytes > 0 && name_offset + name_bytes <= buffer.len() && name_bytes % 2 == 0
                {
                    let name_slice = &buffer[name_offset..name_offset + name_bytes];
                    let is_dot = name_bytes == 2 && name_slice == [b'.', 0];
                    let is_dotdot = name_bytes == 4 && name_slice == [b'.', 0, b'.', 0];
                    if !is_dot && !is_dotdot {
                        let attrs = entry.FileAttributes;
                        let is_reparse = (attrs & FILE_ATTRIBUTE_REPARSE_POINT) != 0;
                        if is_reparse {
                            skipped_reparse.fetch_add(1, Ordering::Relaxed);
                        } else {
                            decoded_name.clear();
                            let code_units = name_slice
                                .chunks_exact(2)
                                .map(|pair| u16::from_le_bytes([pair[0], pair[1]]));
                            for ch in std::char::decode_utf16(code_units) {
                                decoded_name.push(ch.unwrap_or(char::REPLACEMENT_CHARACTER));
                            }
                            let is_dir = (attrs & FILE_ATTRIBUTE_DIRECTORY) != 0;
                            let logical_bytes = if is_dir {
                                0
                            } else {
                                u64::try_from(entry.EndOfFile).unwrap_or(0)
                            };
                            let allocated_bytes = if is_dir {
                                0
                            } else {
                                u64::try_from(entry.AllocationSize).unwrap_or(logical_bytes)
                            };
                            on_item(VisitedItem {
                                name: &decoded_name,
                                logical_bytes,
                                allocated_bytes,
                                modified_ms: filetime_to_unix_ms(entry.LastWriteTime),
                                file_id: entry.FileId as u64,
                                is_dir,
                            });
                        }
                    }
                }

                if entry.NextEntryOffset == 0 {
                    break;
                }
                offset += entry.NextEntryOffset as usize;
            }
        }
    }
}

#[cfg(not(windows))]
fn visit_directory_fallback(
    dir: &Path,
    skipped_reparse: &AtomicU64,
    skipped_denied: &AtomicU64,
    on_item: &mut dyn FnMut(VisitedItem<'_>),
) {
    let Ok(rd) = std::fs::read_dir(dir) else {
        skipped_denied.fetch_add(1, Ordering::Relaxed);
        return;
    };
    for entry in rd.flatten() {
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_symlink() {
            skipped_reparse.fetch_add(1, Ordering::Relaxed);
            continue;
        }
        let name = entry.file_name().to_string_lossy().into_owned();
        let meta = entry.metadata().ok();
        let mod_ms = meta
            .as_ref()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as i64)
            .unwrap_or(0);
        let len = if ft.is_dir() {
            0
        } else {
            meta.map(|m| m.len()).unwrap_or(0)
        };
        on_item(VisitedItem {
            name: &name,
            logical_bytes: len,
            allocated_bytes: len,
            modified_ms: mod_ms,
            file_id: 0,
            is_dir: ft.is_dir(),
        });
    }
}

fn dir_join(parent: &str, child: &str) -> String {
    if parent.ends_with('\\') || parent.ends_with('/') {
        format!("{parent}{child}")
    } else {
        format!("{parent}\\{child}")
    }
}

fn normalized_ext(name: &str) -> String {
    Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default()
}

/// Memory-bounded streaming arena scanner designed for full multi-million-file volumes.
/// Aggregates per-directory totals in-place, keeps only top `top_file_cap` files in memory,
/// and computes full extension distribution.
pub fn scan_arena_streaming(
    root: &Path,
    exclusions: &[String],
    top_file_cap: usize,
    cancel: &AtomicBool,
    worker_limit: Option<usize>,
    on_progress: &(dyn Fn(u64, u64, &str) + Sync),
) -> Result<StreamingArenaOutput, String> {
    let started = Instant::now();
    let root_path = root.to_path_buf();
    let root_str = root_path.to_string_lossy().into_owned();
    let root_name = root_path
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| root_str.clone());

    let excluded: HashSet<String> = exclusions.iter().map(|s| s.to_ascii_lowercase()).collect();
    let skipped_reparse = Arc::new(AtomicU64::new(0));
    let skipped_denied = Arc::new(AtomicU64::new(0));
    let files_seen = Arc::new(AtomicU64::new(0));
    let bytes_seen = Arc::new(AtomicU64::new(0));

    fn merge_dir_batch(
        global_dirs: &Mutex<HashMap<String, DirectoryStats>>,
        items: impl Iterator<Item = DirectoryStats>,
    ) {
        let mut gd = global_dirs.lock().unwrap();
        for d in items {
            gd.entry(d.path.clone())
                .and_modify(|existing| {
                    existing.direct_allocated_bytes = existing
                        .direct_allocated_bytes
                        .saturating_add(d.direct_allocated_bytes);
                    existing.direct_logical_bytes = existing
                        .direct_logical_bytes
                        .saturating_add(d.direct_logical_bytes);
                    existing.direct_file_count += d.direct_file_count;
                    if existing.modified_ms == 0 {
                        existing.modified_ms = d.modified_ms;
                    }
                })
                .or_insert(d);
        }
    }

    let num_workers = worker_limit.unwrap_or_else(|| {
        std::thread::available_parallelism()
            .map(|n| n.get().clamp(2, 16))
            .unwrap_or(8)
    });

    #[derive(Eq, PartialEq)]
    struct TopHeapEntry(u64, ScannedEntry);
    impl Ord for TopHeapEntry {
        fn cmp(&self, other: &Self) -> std::cmp::Ordering {
            self.0.cmp(&other.0)
        }
    }
    impl PartialOrd for TopHeapEntry {
        fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
            Some(self.cmp(other))
        }
    }

    struct ActiveWorkerGuard<'a>(&'a AtomicUsize);
    impl Drop for ActiveWorkerGuard<'_> {
        fn drop(&mut self) {
            self.0.fetch_sub(1, Ordering::AcqRel);
        }
    }

    let queue = Mutex::new(VecDeque::from([root_path.clone()]));
    let active_workers = AtomicUsize::new(0);
    let global_dirs: Mutex<HashMap<String, DirectoryStats>> = Mutex::new(HashMap::from([(
        root_str.clone(),
        DirectoryStats {
            path: root_str.clone(),
            parent_path: String::new(),
            name: root_name,
            direct_allocated_bytes: 0,
            direct_logical_bytes: 0,
            direct_file_count: 0,
            modified_ms: 0,
        },
    )]));
    let global_heap: Mutex<BinaryHeap<Reverse<TopHeapEntry>>> = Mutex::new(BinaryHeap::new());
    let global_exts: Mutex<HashMap<String, (u64, u64, u64)>> = Mutex::new(HashMap::new());

    std::thread::scope(|scope| {
        for _ in 0..num_workers {
            scope.spawn(|| {
                let mut buffer = vec![0u8; 64 * 1024];
                let mut local_dirs: HashMap<String, DirectoryStats> = HashMap::with_capacity(256);
                let mut local_exts: HashMap<String, (u64, u64, u64)> = HashMap::new();
                let mut local_heap: BinaryHeap<Reverse<TopHeapEntry>> = BinaryHeap::new();
                let mut discovered: Vec<PathBuf> = Vec::with_capacity(64);
                let mut last_tick = Instant::now();

                loop {
                    if cancel.load(Ordering::Relaxed) {
                        break;
                    }
                    let next_dir = {
                        let mut q = queue.lock().unwrap_or_else(|e| e.into_inner());
                        if let Some(d) = q.pop_front() {
                            active_workers.fetch_add(1, Ordering::AcqRel);
                            Some(d)
                        } else if active_workers.load(Ordering::Acquire) == 0 {
                            None
                        } else {
                            drop(q);
                            std::thread::yield_now();
                            continue;
                        }
                    };
                    let Some(dir) = next_dir else {
                        break;
                    };
                    let _active_guard = ActiveWorkerGuard(&active_workers);

                    discovered.clear();
                    let dir_str = dir.to_string_lossy().into_owned();
                    let mut direct_alloc = 0u64;
                    let mut direct_logic = 0u64;
                    let mut direct_files = 0u64;

                    let mut visitor = |item: VisitedItem<'_>| {
                        let full = dir_join(&dir_str, item.name);
                        if !excluded.is_empty() && excluded.contains(&full.to_ascii_lowercase()) {
                            return;
                        }
                        if item.is_dir {
                            discovered.push(PathBuf::from(&full));
                            local_dirs
                                .entry(full.clone())
                                .and_modify(|existing| {
                                    if existing.modified_ms == 0 {
                                        existing.modified_ms = item.modified_ms;
                                    }
                                })
                                .or_insert_with(|| DirectoryStats {
                                    path: full,
                                    parent_path: dir_str.clone(),
                                    name: item.name.to_string(),
                                    direct_allocated_bytes: 0,
                                    direct_logical_bytes: 0,
                                    direct_file_count: 0,
                                    modified_ms: item.modified_ms,
                                });
                        } else {
                            direct_alloc = direct_alloc.saturating_add(item.allocated_bytes);
                            direct_logic = direct_logic.saturating_add(item.logical_bytes);
                            direct_files += 1;

                            let ext = normalized_ext(item.name);
                            let entry_stat = local_exts.entry(ext.clone()).or_insert((0, 0, 0));
                            entry_stat.0 = entry_stat.0.saturating_add(item.allocated_bytes);
                            entry_stat.1 = entry_stat.1.saturating_add(item.logical_bytes);
                            entry_stat.2 += 1;

                            if top_file_cap > 0 {
                                let should_push = local_heap.len() < top_file_cap
                                    || local_heap
                                        .peek()
                                        .map(|r| item.allocated_bytes > r.0 .0)
                                        .unwrap_or(false);
                                if should_push {
                                    local_heap.push(Reverse(TopHeapEntry(
                                        item.allocated_bytes,
                                        ScannedEntry {
                                            path: full,
                                            parent_path: dir_str.clone(),
                                            name: item.name.to_string(),
                                            extension: ext,
                                            logical_bytes: item.logical_bytes,
                                            allocated_bytes: item.allocated_bytes,
                                            modified_ms: item.modified_ms,
                                            file_id: item.file_id,
                                            is_dir: false,
                                        },
                                    )));
                                    if local_heap.len() > top_file_cap {
                                        local_heap.pop();
                                    }
                                }
                            }
                        }
                    };

                    #[cfg(windows)]
                    win_impl::visit_directory_entries(
                        &dir,
                        &mut buffer,
                        &skipped_reparse,
                        &skipped_denied,
                        &mut visitor,
                    );
                    #[cfg(not(windows))]
                    visit_directory_fallback(&dir, &skipped_reparse, &skipped_denied, &mut visitor);

                    // Always record direct file sums in thread-local map so cross-worker steals merge cleanly.
                    let parent_for_dir = Path::new(&dir_str)
                        .parent()
                        .map(|p| p.to_string_lossy().into_owned())
                        .unwrap_or_default();
                    let name_for_dir = Path::new(&dir_str)
                        .file_name()
                        .map(|n| n.to_string_lossy().into_owned())
                        .filter(|n| !n.is_empty())
                        .unwrap_or_else(|| dir_str.clone());
                    let entry =
                        local_dirs
                            .entry(dir_str.clone())
                            .or_insert_with(|| DirectoryStats {
                                path: dir_str.clone(),
                                parent_path: parent_for_dir,
                                name: name_for_dir,
                                direct_allocated_bytes: 0,
                                direct_logical_bytes: 0,
                                direct_file_count: 0,
                                modified_ms: 0,
                            });
                    entry.direct_allocated_bytes =
                        entry.direct_allocated_bytes.saturating_add(direct_alloc);
                    entry.direct_logical_bytes =
                        entry.direct_logical_bytes.saturating_add(direct_logic);
                    entry.direct_file_count += direct_files;

                    let cur_files =
                        files_seen.fetch_add(direct_files, Ordering::Relaxed) + direct_files;
                    let cur_bytes =
                        bytes_seen.fetch_add(direct_alloc, Ordering::Relaxed) + direct_alloc;
                    if last_tick.elapsed().as_millis() >= 200 {
                        last_tick = Instant::now();
                        on_progress(cur_files, cur_bytes, &dir_str);
                    }

                    if !discovered.is_empty() {
                        let mut q = queue.lock().unwrap();
                        for sub in discovered.drain(..) {
                            q.push_back(sub);
                        }
                    }

                    if local_dirs.len() >= 1024 {
                        merge_dir_batch(&global_dirs, local_dirs.drain().map(|(_, d)| d));
                    }
                }

                if !local_dirs.is_empty() {
                    merge_dir_batch(&global_dirs, local_dirs.into_values());
                }
                {
                    let mut ge = global_exts.lock().unwrap();
                    for (k, (a, l, c)) in local_exts {
                        let g = ge.entry(k).or_insert((0, 0, 0));
                        g.0 = g.0.saturating_add(a);
                        g.1 = g.1.saturating_add(l);
                        g.2 += c;
                    }
                }
                if !local_heap.is_empty() && top_file_cap > 0 {
                    let mut gh = global_heap.lock().unwrap();
                    for item in local_heap {
                        gh.push(item);
                        if gh.len() > top_file_cap {
                            gh.pop();
                        }
                    }
                }
            });
        }
    });

    if cancel.load(Ordering::Acquire) {
        return Err("Scan cancelled".to_string());
    }

    let dirs = global_dirs.into_inner().unwrap();
    let total_dirs = dirs.len() as u64;
    let total_files = files_seen.load(Ordering::Relaxed);
    let total_allocated_bytes = bytes_seen.load(Ordering::Relaxed);
    let total_logical_bytes: u64 = dirs.values().map(|d| d.direct_logical_bytes).sum();

    let mut top_files: Vec<ScannedEntry> = global_heap
        .into_inner()
        .unwrap()
        .into_iter()
        .map(|r| r.0 .1)
        .collect();
    top_files.sort_by_key(|e| Reverse(e.allocated_bytes));

    let mut extensions: Vec<ExtensionStat> = global_exts
        .into_inner()
        .unwrap()
        .into_iter()
        .map(
            |(extension, (allocated_bytes, logical_bytes, file_count))| ExtensionStat {
                extension: if extension.is_empty() {
                    "(none)".to_string()
                } else {
                    format!(".{extension}")
                },
                allocated_bytes,
                logical_bytes,
                file_count,
            },
        )
        .collect();
    extensions.sort_by_key(|e| Reverse(e.allocated_bytes));
    extensions.truncate(40);

    Ok(StreamingArenaOutput {
        root: root_str,
        engine: "NtQueryArenaBatch".to_string(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        total_files,
        total_dirs,
        total_logical_bytes,
        total_allocated_bytes,
        skipped_reparse: skipped_reparse.load(Ordering::Relaxed),
        skipped_denied: skipped_denied.load(Ordering::Relaxed),
        dirs,
        top_files,
        extensions,
    })
}

/// Enumerates every individual file inside a targeted scope (for exact duplicate detection & size search).
pub fn collect_all_files(
    root: &Path,
    min_bytes: u64,
    exclusions: &[String],
    cancel: &AtomicBool,
) -> Result<Vec<ScannedEntry>, String> {
    let root_path = root.to_path_buf();
    let excluded: HashSet<String> = exclusions.iter().map(|s| s.to_ascii_lowercase()).collect();
    let skipped_reparse = Arc::new(AtomicU64::new(0));
    let skipped_denied = Arc::new(AtomicU64::new(0));
    let num_workers = std::thread::available_parallelism()
        .map(|n| n.get().clamp(2, 16))
        .unwrap_or(8);

    struct ActiveGuard<'a>(&'a AtomicUsize);
    impl Drop for ActiveGuard<'_> {
        fn drop(&mut self) {
            self.0.fetch_sub(1, Ordering::AcqRel);
        }
    }

    let queue = Mutex::new(VecDeque::from([root_path]));
    let active = AtomicUsize::new(0);
    let output = Mutex::new(Vec::<ScannedEntry>::new());

    std::thread::scope(|scope| {
        for _ in 0..num_workers {
            scope.spawn(|| {
                let mut buffer = vec![0u8; 64 * 1024];
                let mut local = Vec::with_capacity(512);
                let mut discovered = Vec::with_capacity(64);

                loop {
                    if cancel.load(Ordering::Relaxed) {
                        break;
                    }
                    let next = {
                        let mut q = queue.lock().unwrap_or_else(|e| e.into_inner());
                        if let Some(d) = q.pop_front() {
                            active.fetch_add(1, Ordering::AcqRel);
                            Some(d)
                        } else if active.load(Ordering::Acquire) == 0 {
                            None
                        } else {
                            drop(q);
                            std::thread::yield_now();
                            continue;
                        }
                    };
                    let Some(dir) = next else {
                        break;
                    };
                    let _active_guard = ActiveGuard(&active);
                    discovered.clear();
                    let dir_str = dir.to_string_lossy().into_owned();

                    let mut visitor = |item: VisitedItem<'_>| {
                        let full = dir_join(&dir_str, item.name);
                        if !excluded.is_empty() && excluded.contains(&full.to_ascii_lowercase()) {
                            return;
                        }
                        if item.is_dir {
                            discovered.push(PathBuf::from(&full));
                        } else if item.allocated_bytes >= min_bytes
                            || item.logical_bytes >= min_bytes
                        {
                            local.push(ScannedEntry {
                                path: full,
                                parent_path: dir_str.clone(),
                                name: item.name.to_string(),
                                extension: normalized_ext(item.name),
                                logical_bytes: item.logical_bytes,
                                allocated_bytes: item.allocated_bytes,
                                modified_ms: item.modified_ms,
                                file_id: item.file_id,
                                is_dir: false,
                            });
                        }
                    };

                    #[cfg(windows)]
                    win_impl::visit_directory_entries(
                        &dir,
                        &mut buffer,
                        &skipped_reparse,
                        &skipped_denied,
                        &mut visitor,
                    );
                    #[cfg(not(windows))]
                    visit_directory_fallback(&dir, &skipped_reparse, &skipped_denied, &mut visitor);

                    if !discovered.is_empty() {
                        let mut q = queue.lock().unwrap_or_else(|e| e.into_inner());
                        for sub in discovered.drain(..) {
                            q.push_back(sub);
                        }
                    }
                }
                output
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .extend(local);
            });
        }
    });

    if cancel.load(Ordering::Acquire) {
        return Err("Cancelled".to_string());
    }
    Ok(output.into_inner().unwrap())
}

/// Ultra-fast batched directory subtree tally (`(allocated_bytes, file_count, latest_modified_ms)`)
/// using a single reusable 64 KiB kernel buffer and zero per-file `metadata()` calls.
pub fn fast_dir_stats(root: &Path) -> (u64, u64, i64) {
    if !root.exists() {
        return (0, 0, 0);
    }
    let skipped_reparse = AtomicU64::new(0);
    let skipped_denied = AtomicU64::new(0);
    let mut stack = vec![root.to_path_buf()];
    let mut buffer = vec![0u8; 64 * 1024];
    let mut bytes = 0u64;
    let mut files = 0u64;
    let mut latest = 0i64;

    while let Some(dir) = stack.pop() {
        let dir_str = dir.to_string_lossy().into_owned();
        let mut visitor = |item: VisitedItem<'_>| {
            if item.is_dir {
                stack.push(PathBuf::from(dir_join(&dir_str, item.name)));
            } else {
                bytes = bytes.saturating_add(item.allocated_bytes);
                files += 1;
                if item.modified_ms > latest {
                    latest = item.modified_ms;
                }
            }
        };

        #[cfg(windows)]
        win_impl::visit_directory_entries(
            &dir,
            &mut buffer,
            &skipped_reparse,
            &skipped_denied,
            &mut visitor,
        );
        #[cfg(not(windows))]
        visit_directory_fallback(&dir, &skipped_reparse, &skipped_denied, &mut visitor);
    }

    (bytes, files, latest)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn arena_scan_aggregates_files_and_top_extensions() {
        let dir = tempfile::tempdir().unwrap();
        fs::create_dir(dir.path().join("sub")).unwrap();
        fs::write(dir.path().join("a.bin"), vec![1u8; 4096]).unwrap();
        fs::write(dir.path().join("sub").join("b.rs"), vec![2u8; 8192]).unwrap();

        let (fast_bytes, fast_files, _) = fast_dir_stats(dir.path());
        assert_eq!(fast_files, 2);
        assert!(fast_bytes >= 12_288);

        let cancel = AtomicBool::new(false);
        let out =
            scan_arena_streaming(dir.path(), &[], 10, &cancel, Some(2), &|_, _, _| {}).unwrap();
        assert_eq!(out.total_files, 2);
        assert!(out.total_logical_bytes >= 12_288);
        assert_eq!(out.top_files.len(), 2);
        assert_eq!(out.extensions[0].extension, ".rs");
    }
}
