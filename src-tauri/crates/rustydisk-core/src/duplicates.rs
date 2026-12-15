//! Multi-threaded 3-stage BLAKE3 exact duplicate file detection with NTFS hardlink awareness:
//! 1. Size bucketing + same-volume NTFS FileId hardlink deduplication.
//! 2. Parallel 16 KiB head/middle/tail partial sample hashing (single contiguous read <= 32 KiB).
//! 3. Full streaming parallel BLAKE3 content verification.

use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::time::Instant;

use rayon::prelude::*;
use rustydisk_platform::ntquery_scan::{collect_all_files, ScannedEntry};
use serde::{Deserialize, Serialize};

const SAMPLE_SEGMENT_BYTES: u64 = 16 * 1024;
const SMALL_CONTIGUOUS_LIMIT: u64 = SAMPLE_SEGMENT_BYTES * 2;
const IO_CHUNK: usize = 64 * 1024;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum KeeperRule {
    Oldest,
    Newest,
    ShortestPath,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateFileMember {
    pub path: String,
    pub name: String,
    pub modified_ms: i64,
    pub file_id: u64,
    pub is_hardlink_alias: bool,
    pub recommended_keep: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateGroup {
    pub hash: String,
    pub size_bytes: u64,
    pub reclaimable_bytes: u64,
    pub unique_inode_count: usize,
    pub files: Vec<DuplicateFileMember>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateReport {
    pub root: String,
    pub elapsed_ms: u64,
    pub total_files_scanned: usize,
    pub total_reclaimable_bytes: u64,
    pub total_duplicate_groups: usize,
    pub groups: Vec<DuplicateGroup>,
}

fn partial_sample_hash(path: &str, size: u64) -> Option<[u8; 32]> {
    let mut file = File::open(path).ok()?;
    let mut hasher = blake3::Hasher::new();

    if size <= SMALL_CONTIGUOUS_LIMIT {
        let mut buf = vec![0u8; size as usize];
        let mut read_total = 0usize;
        while read_total < buf.len() {
            let n = file.read(&mut buf[read_total..]).ok()?;
            if n == 0 {
                break;
            }
            read_total += n;
        }
        hasher.update(&buf[..read_total]);
        return Some(*hasher.finalize().as_bytes());
    }

    let mut seg = [0u8; SAMPLE_SEGMENT_BYTES as usize];
    // Head
    let n = file.read(&mut seg).ok()?;
    hasher.update(&seg[..n]);

    // Middle
    let mid_offset = (size / 2).saturating_sub(SAMPLE_SEGMENT_BYTES / 2);
    file.seek(SeekFrom::Start(mid_offset)).ok()?;
    let n = file.read(&mut seg).ok()?;
    hasher.update(&seg[..n]);

    // Tail
    let tail_offset = size.saturating_sub(SAMPLE_SEGMENT_BYTES);
    file.seek(SeekFrom::Start(tail_offset)).ok()?;
    let n = file.read(&mut seg).ok()?;
    hasher.update(&seg[..n]);

    Some(*hasher.finalize().as_bytes())
}

fn full_blake3_hash(path: &str) -> Option<String> {
    let mut file = File::open(path).ok()?;
    let mut hasher = blake3::Hasher::new();
    let mut buf = vec![0u8; IO_CHUNK];
    loop {
        let n = file.read(&mut buf).ok()?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Some(hasher.finalize().to_hex().to_string())
}

fn pick_keeper_index(files: &[DuplicateFileMember], rule: KeeperRule) -> usize {
    match rule {
        KeeperRule::Oldest => files
            .iter()
            .enumerate()
            .min_by_key(|(_, f)| (f.modified_ms, f.path.len()))
            .map(|(i, _)| i)
            .unwrap_or(0),
        KeeperRule::Newest => files
            .iter()
            .enumerate()
            .max_by_key(|(_, f)| (f.modified_ms, Reverse(f.path.len())))
            .map(|(i, _)| i)
            .unwrap_or(0),
        KeeperRule::ShortestPath => files
            .iter()
            .enumerate()
            .min_by_key(|(_, f)| (f.path.len(), f.path.as_str()))
            .map(|(i, _)| i)
            .unwrap_or(0),
    }
}

pub fn find_duplicates(
    root: &Path,
    min_bytes: u64,
    keeper_rule: KeeperRule,
    exclusions: &[String],
    cancel: &AtomicBool,
) -> Result<DuplicateReport, String> {
    let started = Instant::now();
    let all_files = collect_all_files(root, min_bytes.max(1), exclusions, cancel)?;
    let total_files_scanned = all_files.len();

    // Stage 1: Exact logical size grouping.
    let mut by_size: HashMap<u64, Vec<ScannedEntry>> = HashMap::new();
    for f in all_files {
        if f.logical_bytes >= min_bytes.max(1) {
            by_size.entry(f.logical_bytes).or_default().push(f);
        }
    }
    let size_candidates: Vec<(u64, ScannedEntry)> = by_size
        .into_iter()
        .filter(|(_, entries)| entries.len() >= 2)
        .flat_map(|(sz, entries)| entries.into_iter().map(move |e| (sz, e)))
        .collect();

    // Stage 2: Parallel 16 KiB partial sample hash.
    let sampled: Vec<(u64, [u8; 32], ScannedEntry)> = size_candidates
        .into_par_iter()
        .filter_map(|(sz, entry)| {
            if cancel.load(std::sync::atomic::Ordering::Relaxed) {
                return None;
            }
            partial_sample_hash(&entry.path, sz).map(|h| (sz, h, entry))
        })
        .collect();

    let mut by_sample: HashMap<(u64, [u8; 32]), Vec<ScannedEntry>> = HashMap::new();
    for (sz, h, entry) in sampled {
        by_sample.entry((sz, h)).or_default().push(entry);
    }
    let full_candidates: Vec<ScannedEntry> = by_sample
        .into_values()
        .filter(|v| v.len() >= 2)
        .flatten()
        .collect();

    // Stage 3: Full parallel BLAKE3 hash.
    let hashed: Vec<(String, ScannedEntry)> = full_candidates
        .into_par_iter()
        .filter_map(|entry| {
            if cancel.load(std::sync::atomic::Ordering::Relaxed) {
                return None;
            }
            full_blake3_hash(&entry.path).map(|h| (h, entry))
        })
        .collect();

    let mut by_hash: HashMap<String, Vec<ScannedEntry>> = HashMap::new();
    for (h, entry) in hashed {
        by_hash.entry(h).or_default().push(entry);
    }

    let mut groups = Vec::new();
    let mut total_reclaimable_bytes = 0u64;

    for (hash, entries) in by_hash {
        if entries.len() < 2 {
            continue;
        }
        let size_bytes = entries[0].logical_bytes;
        let mut seen_ids: HashSet<u64> = HashSet::new();
        let mut unique_inode_count = 0usize;
        let mut members: Vec<DuplicateFileMember> = entries
            .into_iter()
            .map(|e| {
                let is_hardlink_alias = e.file_id != 0 && !seen_ids.insert(e.file_id);
                if !is_hardlink_alias {
                    unique_inode_count += 1;
                }
                DuplicateFileMember {
                    path: e.path,
                    name: e.name,
                    modified_ms: e.modified_ms,
                    file_id: e.file_id,
                    is_hardlink_alias,
                    recommended_keep: false,
                }
            })
            .collect();

        // Only genuinely distinct physical copies reclaim disk space when deleted.
        let reclaimable_copies = unique_inode_count.saturating_sub(1);
        if reclaimable_copies == 0 {
            continue;
        }
        let keeper_idx = pick_keeper_index(&members, keeper_rule);
        if let Some(m) = members.get_mut(keeper_idx) {
            m.recommended_keep = true;
        }
        let reclaimable_bytes = size_bytes.saturating_mul(reclaimable_copies as u64);
        total_reclaimable_bytes = total_reclaimable_bytes.saturating_add(reclaimable_bytes);

        groups.push(DuplicateGroup {
            hash,
            size_bytes,
            reclaimable_bytes,
            unique_inode_count,
            files: members,
        });
    }

    groups.sort_by_key(|g| Reverse(g.reclaimable_bytes));
    let total_duplicate_groups = groups.len();

    Ok(DuplicateReport {
        root: root.to_string_lossy().into_owned(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        total_files_scanned,
        total_reclaimable_bytes,
        total_duplicate_groups,
        groups,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn finds_exact_duplicates_and_keeps_one() {
        let dir = tempfile::tempdir().unwrap();
        let p1 = dir.path().join("copy_a.dat");
        let p2 = dir.path().join("copy_longer_name.dat");
        let p3 = dir.path().join("unique.dat");
        fs::write(&p1, vec![42u8; 40_000]).unwrap();
        fs::write(&p2, vec![42u8; 40_000]).unwrap();
        fs::write(&p3, vec![99u8; 40_000]).unwrap();

        let cancel = AtomicBool::new(false);
        let report =
            find_duplicates(dir.path(), 1024, KeeperRule::ShortestPath, &[], &cancel).unwrap();
        assert_eq!(report.total_duplicate_groups, 1);
        assert_eq!(report.total_reclaimable_bytes, 40_000);
        assert_eq!(
            report.groups[0]
                .files
                .iter()
                .filter(|f| f.recommended_keep)
                .count(),
            1
        );
    }
}
