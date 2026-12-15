//! Read-only discovery and actionable dry-run target preparation across:
//! - Developer Vault (target/, node_modules/, .venv/, .gradle/, ecosystem stores, WSL VHDX)
//! - AI Model Manager (Hugging Face, Ollama with shared blob ref safety, LM Studio, PyTorch, AI Agents)
//! - Gaming Storage Hub (Steam, Xbox/Game Pass, Epic, Riot, Battle.net + NVIDIA/DirectX Shader Caches)

use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use rayon::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SafetyConfidence {
    SafeToRegenerate,
    ReviewRequired,
    HighRisk,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevProjectItem {
    pub id: String,
    pub name: String,
    pub root_path: String,
    pub ecosystem: String,
    pub artifact_paths: Vec<String>,
    pub bytes: u64,
    pub file_count: u64,
    pub modified_ms: i64,
    pub has_git: bool,
    pub has_env: bool,
    pub confidence: SafetyConfidence,
    pub guidance: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EcosystemCacheItem {
    pub id: String,
    pub name: String,
    pub ecosystem: String,
    pub path: String,
    pub bytes: u64,
    pub file_count: u64,
    pub deletable: bool,
    pub confidence: SafetyConfidence,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DevVaultReport {
    pub observed_at_ms: i64,
    pub elapsed_ms: u64,
    pub scanned_roots: Vec<String>,
    pub total_project_bytes: u64,
    pub total_cache_bytes: u64,
    pub safe_reclaimable_bytes: u64,
    pub ecosystem_breakdown: Vec<(String, u64)>,
    pub projects: Vec<DevProjectItem>,
    pub caches: Vec<EcosystemCacheItem>,
    pub protected_patterns: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiModelItem {
    pub id: String,
    pub provider_id: String,
    pub provider_name: String,
    pub display_name: String,
    pub family: String,
    pub path: String,
    pub bytes: u64,
    pub file_count: u64,
    pub shared_blob_refs: usize,
    pub shared_blob_warning: bool,
    pub removable_cache: bool,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiAgentItem {
    pub id: String,
    pub name: String,
    pub path: String,
    pub cache_bytes: u64,
    pub protected_bytes: u64,
    pub total_bytes: u64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiModelsReport {
    pub observed_at_ms: i64,
    pub elapsed_ms: u64,
    pub total_model_bytes: u64,
    pub total_agent_cache_bytes: u64,
    pub total_agent_protected_bytes: u64,
    pub provider_breakdown: Vec<(String, u64)>,
    pub models: Vec<AiModelItem>,
    pub agents: Vec<AiAgentItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameLibraryItem {
    pub id: String,
    pub platform: String,
    pub title: String,
    pub path: String,
    pub bytes: u64,
    pub status: String,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShaderCacheItem {
    pub id: String,
    pub vendor: String,
    pub name: String,
    pub path: String,
    pub bytes: u64,
    pub file_count: u64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GamingHubReport {
    pub observed_at_ms: i64,
    pub elapsed_ms: u64,
    pub platform_supported: bool,
    pub total_install_bytes: u64,
    pub total_shader_bytes: u64,
    pub platform_breakdown: Vec<(String, u64)>,
    pub installs: Vec<GameLibraryItem>,
    pub shader_caches: Vec<ShaderCacheItem>,
    pub safety_notes: Vec<String>,
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn dir_stats_fast(path: &Path) -> (u64, u64, i64) {
    rustydisk_platform::ntquery_scan::fast_dir_stats(path)
}

pub fn default_dev_roots() -> Vec<PathBuf> {
    let mut candidates = vec![
        PathBuf::from("C:\\Dev"),
        PathBuf::from("C:\\projects"),
        PathBuf::from("C:\\Projects"),
        PathBuf::from("C:\\work"),
    ];
    if let Some(home) = std::env::var_os("USERPROFILE").map(PathBuf::from) {
        candidates.push(home.join("source").join("repos"));
        candidates.push(home.join("projects"));
        candidates.push(home.join("Dev"));
    }
    let mut seen = HashSet::new();
    candidates
        .into_iter()
        .filter(|p| p.exists() && seen.insert(p.to_string_lossy().to_ascii_lowercase()))
        .collect()
}

const BUILD_ARTIFACT_DIRS: &[(&str, &str)] = &[
    ("target", "Rust"),
    ("node_modules", "Node.js"),
    (".venv", "Python"),
    ("venv", "Python"),
    (".gradle", "Gradle"),
    (".next", "Next.js"),
    ("dist", "Build Output"),
];

pub fn scan_dev_vault(custom_roots: Option<&[String]>) -> DevVaultReport {
    let started = Instant::now();
    let mut roots = default_dev_roots();
    if let Some(list) = custom_roots {
        let mut seen: HashSet<String> = roots
            .iter()
            .map(|p| p.to_string_lossy().to_ascii_lowercase())
            .collect();
        for raw in list {
            let p = PathBuf::from(raw);
            let key = raw.to_ascii_lowercase();
            if p.exists() && seen.insert(key) {
                roots.push(p);
            }
        }
    }

    // Discover candidate project directories up to depth 3 cleanly before aggregating artifacts in parallel.
    let mut project_dirs: Vec<PathBuf> = Vec::new();
    for root in &roots {
        let mut stack = vec![(root.clone(), 0usize)];
        while let Some((dir, depth)) = stack.pop() {
            if depth > 3 {
                continue;
            }
            let Ok(rd) = std::fs::read_dir(&dir) else {
                continue;
            };
            let mut has_manifest = false;
            let mut subdirs = Vec::new();
            for entry in rd.flatten() {
                let Ok(ft) = entry.file_type() else {
                    continue;
                };
                if ft.is_symlink() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                if ft.is_file()
                    && matches!(
                        name.as_str(),
                        "Cargo.toml"
                            | "package.json"
                            | "pyproject.toml"
                            | "requirements.txt"
                            | "build.gradle"
                    )
                {
                    has_manifest = true;
                } else if ft.is_dir()
                    && !matches!(
                        name.as_str(),
                        ".git" | "node_modules" | "target" | ".venv" | "venv" | ".next" | "dist"
                    )
                {
                    subdirs.push(entry.path());
                }
            }
            if has_manifest {
                project_dirs.push(dir);
            }
            for sd in subdirs {
                stack.push((sd, depth + 1));
            }
        }
    }

    let mut projects: Vec<DevProjectItem> = project_dirs
        .into_par_iter()
        .filter_map(|proj| {
            let mut found_artifacts = Vec::new();
            let mut ecosystems = HashSet::new();
            let mut total_bytes = 0u64;
            let mut total_files = 0u64;
            let mut latest_ms = 0i64;

            for (dir_name, eco) in BUILD_ARTIFACT_DIRS {
                let candidate = proj.join(dir_name);
                if candidate.is_dir() {
                    let (b, f, m) = dir_stats_fast(&candidate);
                    if b > 0 || f > 0 {
                        total_bytes = total_bytes.saturating_add(b);
                        total_files += f;
                        latest_ms = latest_ms.max(m);
                        ecosystems.insert(*eco);
                        found_artifacts.push(candidate.to_string_lossy().into_owned());
                    }
                }
            }

            if found_artifacts.is_empty() {
                return None;
            }

            let has_git = proj.join(".git").exists();
            let has_env = proj.join(".env").exists() || proj.join(".env.local").exists();
            let confidence = if has_git && !has_env {
                SafetyConfidence::SafeToRegenerate
            } else {
                SafetyConfidence::ReviewRequired
            };
            let guidance = match confidence {
                SafetyConfidence::SafeToRegenerate => {
                    "Regenerable dependencies and build outputs clearly separated from source and .git history."
                        .to_string()
                }
                _ => {
                    if has_env {
                        "Contains .env secrets outside build artifacts; only listed artifact directories are targeted."
                            .to_string()
                    } else {
                        "No .git folder detected; verify before regenerating build outputs."
                            .to_string()
                    }
                }
            };

            let mut eco_list: Vec<&str> = ecosystems.into_iter().collect();
            eco_list.sort_unstable();

            Some(DevProjectItem {
                id: proj.to_string_lossy().into_owned(),
                name: proj
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "Project".to_string()),
                root_path: proj.to_string_lossy().into_owned(),
                ecosystem: eco_list.join(" + "),
                artifact_paths: found_artifacts,
                bytes: total_bytes,
                file_count: total_files,
                modified_ms: latest_ms,
                has_git,
                has_env,
                confidence,
                guidance,
            })
        })
        .collect();

    projects.sort_by_key(|p| Reverse(p.bytes));

    let total_project_bytes: u64 = projects.iter().map(|p| p.bytes).sum();
    let safe_reclaimable_bytes: u64 = projects
        .iter()
        .filter(|p| p.confidence == SafetyConfidence::SafeToRegenerate)
        .map(|p| p.bytes)
        .sum();

    let mut eco_map: HashMap<String, u64> = HashMap::new();
    for p in &projects {
        *eco_map.entry(p.ecosystem.clone()).or_default() += p.bytes;
    }

    // Ecosystem global caches & virtual disks
    let mut caches = Vec::new();
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from);
    let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);

    let cache_specs: Vec<(String, &str, PathBuf, bool, SafetyConfidence, &str)> = [
        home.as_ref().map(|h| ("Cargo Registry Cache".to_string(), "Rust", h.join(".cargo").join("registry"), true, SafetyConfidence::SafeToRegenerate, "Downloaded crate archives; safe to purge cleanly.")),
        local.as_ref().map(|l| ("pnpm Content Store".to_string(), "Node.js", l.join("pnpm").join("store"), true, SafetyConfidence::ReviewRequired, "Shared hardlink CAS store; run 'pnpm store prune' or remove unused packages.")),
        local.as_ref().map(|l| ("uv Python Cache".to_string(), "Python", l.join("uv").join("cache"), true, SafetyConfidence::SafeToRegenerate, "Global wheel and virtualenv extraction cache.")),
        local.as_ref().map(|l| ("Docker / WSL Virtual Disks".to_string(), "Containers", l.join("Docker").join("wsl"), false, SafetyConfidence::HighRisk, "WSL2 ext4.vhdx virtual disk; compact cleanly via 'wsl --manage' rather than file deletion.")),
    ]
    .into_iter()
    .flatten()
    .collect();

    for (name, eco, path, deletable, confidence, note) in cache_specs {
        if path.exists() {
            let (bytes, file_count, _) = dir_stats_fast(&path);
            if bytes > 0 {
                *eco_map.entry(eco.to_string()).or_default() += bytes;
                caches.push(EcosystemCacheItem {
                    id: path.to_string_lossy().into_owned(),
                    name,
                    ecosystem: eco.to_string(),
                    path: path.to_string_lossy().into_owned(),
                    bytes,
                    file_count,
                    deletable,
                    confidence,
                    note: note.to_string(),
                });
            }
        }
    }

    let total_cache_bytes: u64 = caches.iter().map(|c| c.bytes).sum();
    let mut ecosystem_breakdown: Vec<(String, u64)> = eco_map.into_iter().collect();
    ecosystem_breakdown.sort_by_key(|(_, b)| Reverse(*b));

    DevVaultReport {
        observed_at_ms: now_ms(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        scanned_roots: roots
            .into_iter()
            .map(|p| p.to_string_lossy().into_owned())
            .collect(),
        total_project_bytes,
        total_cache_bytes,
        safe_reclaimable_bytes,
        ecosystem_breakdown,
        projects,
        caches,
        protected_patterns: vec![
            ".git/".to_string(),
            ".env*".to_string(),
            "Cargo.lock / package-lock.json / pnpm-lock.yaml".to_string(),
            "WSL2 ext4.vhdx (inspection only)".to_string(),
        ],
    }
}

pub fn scan_ai_models() -> AiModelsReport {
    let started = Instant::now();
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from);
    let mut models = Vec::new();
    let mut agents = Vec::new();
    let mut provider_map: HashMap<String, u64> = HashMap::new();

    if let Some(ref h) = home {
        // 1. Hugging Face Hub (~/.cache/huggingface/hub)
        let hf_hub = h.join(".cache").join("huggingface").join("hub");
        if hf_hub.is_dir() {
            if let Ok(rd) = std::fs::read_dir(&hf_hub) {
                for entry in rd.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if name.starts_with("models--") && entry.path().is_dir() {
                        let (bytes, file_count, _) = dir_stats_fast(&entry.path());
                        if bytes > 0 {
                            let clean = name.trim_start_matches("models--").replace("--", "/");
                            *provider_map.entry("Hugging Face".to_string()).or_default() += bytes;
                            models.push(AiModelItem {
                                id: entry.path().to_string_lossy().into_owned(),
                                provider_id: "huggingface".to_string(),
                                provider_name: "Hugging Face".to_string(),
                                display_name: clean,
                                family: "HF Repository".to_string(),
                                path: entry.path().to_string_lossy().into_owned(),
                                bytes,
                                file_count,
                                shared_blob_refs: 0,
                                shared_blob_warning: false,
                                removable_cache: true,
                                note:
                                    "HF snapshot repository; deleting removes cached weights only."
                                        .to_string(),
                            });
                        }
                    }
                }
            }
        }

        // 2. Ollama (~/.ollama/models) with manifest blob reference inspection
        let ollama_models = h.join(".ollama").join("models");
        if ollama_models.is_dir() {
            let manifests_dir = ollama_models.join("manifests");
            let blobs_dir = ollama_models.join("blobs");
            let mut blob_ref_counts: HashMap<String, usize> = HashMap::new();
            let mut manifest_files = Vec::new();

            if manifests_dir.is_dir() {
                let mut stack = vec![manifests_dir];
                while let Some(cur) = stack.pop() {
                    if let Ok(rd) = std::fs::read_dir(&cur) {
                        for e in rd.flatten() {
                            if e.path().is_dir() {
                                stack.push(e.path());
                            } else if e.path().is_file() {
                                manifest_files.push(e.path());
                            }
                        }
                    }
                }
            }

            let mut parsed_manifests: Vec<(String, PathBuf, Vec<String>)> = Vec::new();
            for mp in &manifest_files {
                if let Ok(raw) = std::fs::read_to_string(mp) {
                    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&raw) {
                        let mut digests = Vec::new();
                        if let Some(cfg) = json
                            .get("config")
                            .and_then(|c| c.get("digest"))
                            .and_then(|d| d.as_str())
                        {
                            let key = cfg.replace(':', "-");
                            if !key.is_empty()
                                && !key.contains('/')
                                && !key.contains('\\')
                                && !key.contains("..")
                            {
                                *blob_ref_counts.entry(key.clone()).or_default() += 1;
                                digests.push(key);
                            }
                        }
                        if let Some(layers) = json.get("layers").and_then(|l| l.as_array()) {
                            for layer in layers {
                                if let Some(d) = layer.get("digest").and_then(|s| s.as_str()) {
                                    let key = d.replace(':', "-");
                                    if !key.is_empty()
                                        && !key.contains('/')
                                        && !key.contains('\\')
                                        && !key.contains("..")
                                    {
                                        *blob_ref_counts.entry(key.clone()).or_default() += 1;
                                        digests.push(key);
                                    }
                                }
                            }
                        }
                        let rel = mp
                            .strip_prefix(ollama_models.join("manifests"))
                            .map(|p| p.to_string_lossy().replace('\\', "/"))
                            .unwrap_or_else(|_| mp.to_string_lossy().into_owned());
                        parsed_manifests.push((rel, mp.clone(), digests));
                    }
                }
            }

            for (label, mp, digests) in parsed_manifests {
                let mut model_bytes = 0u64;
                let mut shared_refs = 0usize;
                for d in &digests {
                    let blob_path = blobs_dir.join(d);
                    if let Ok(meta) = std::fs::metadata(&blob_path) {
                        model_bytes = model_bytes.saturating_add(meta.len());
                    }
                    if blob_ref_counts.get(d).copied().unwrap_or(0) > 1 {
                        shared_refs += 1;
                    }
                }
                *provider_map.entry("Ollama".to_string()).or_default() += model_bytes;
                models.push(AiModelItem {
                    id: mp.to_string_lossy().into_owned(),
                    provider_id: "ollama".to_string(),
                    provider_name: "Ollama".to_string(),
                    display_name: label,
                    family: "GGUF / Modelfile".to_string(),
                    path: mp.to_string_lossy().into_owned(),
                    bytes: model_bytes,
                    file_count: digests.len() as u64,
                    shared_blob_refs: shared_refs,
                    shared_blob_warning: shared_refs > 0,
                    removable_cache: false,
                    note: if shared_refs > 0 {
                        format!("{shared_refs} blob(s) are shared across other Ollama models; remove via `ollama rm`.")
                    } else {
                        "Dedicated Ollama model blobs; manage cleanly via `ollama rm`.".to_string()
                    },
                });
            }
        }

        // 3. LM Studio & PyTorch / CUDA caches
        for (pid, pname, fam, path, removable) in [
            (
                "lmstudio",
                "LM Studio",
                "GGUF Local Weights",
                h.join(".cache").join("lm-studio").join("models"),
                false,
            ),
            (
                "pytorch",
                "PyTorch Hub",
                "Tensor Weights Cache",
                h.join(".cache").join("torch"),
                true,
            ),
        ] {
            if path.is_dir() {
                let (bytes, file_count, _) = dir_stats_fast(&path);
                if bytes > 0 {
                    *provider_map.entry(pname.to_string()).or_default() += bytes;
                    models.push(AiModelItem {
                        id: path.to_string_lossy().into_owned(),
                        provider_id: pid.to_string(),
                        provider_name: pname.to_string(),
                        display_name: format!("{pname} Storage"),
                        family: fam.to_string(),
                        path: path.to_string_lossy().into_owned(),
                        bytes,
                        file_count,
                        shared_blob_refs: 0,
                        shared_blob_warning: false,
                        removable_cache: removable,
                        note: if removable {
                            "Regenerable PyTorch tensor cache.".to_string()
                        } else {
                            "Local downloaded weights; verify before removal.".to_string()
                        },
                    });
                }
            }
        }

        // 4. AI Coding Agent Guarded State (.claude, .codex, .cursor, .gemini)
        for (aid, aname, rel, cache_subdirs) in [
            (
                "claude",
                "Claude Code",
                ".claude",
                &["debug", "file-history", "shell-snapshots"][..],
            ),
            ("codex", "Codex CLI", ".codex", &["log", "tmp"]),
            ("cursor", "Cursor Agent", ".cursor", &["logs"]),
            (
                "gemini",
                "Antigravity / Gemini",
                ".gemini",
                &["tmp", "telemetry"],
            ),
        ] {
            let root = h.join(rel);
            if root.is_dir() {
                let (total_bytes, _, _) = dir_stats_fast(&root);
                let mut cache_bytes = 0u64;
                for sub in cache_subdirs {
                    let p = root.join(sub);
                    if p.is_dir() {
                        cache_bytes = cache_bytes.saturating_add(dir_stats_fast(&p).0);
                    }
                }
                let protected_bytes = total_bytes.saturating_sub(cache_bytes);
                if total_bytes > 0 {
                    agents.push(AiAgentItem {
                        id: aid.to_string(),
                        name: aname.to_string(),
                        path: root.to_string_lossy().into_owned(),
                        cache_bytes,
                        protected_bytes,
                        total_bytes,
                        note: "API tokens, MCP settings, transcripts, and project memory remain protected read-only.".to_string(),
                    });
                }
            }
        }
    }

    models.sort_by_key(|m| Reverse(m.bytes));
    let total_model_bytes: u64 = models.iter().map(|m| m.bytes).sum();
    let total_agent_cache_bytes: u64 = agents.iter().map(|a| a.cache_bytes).sum();
    let total_agent_protected_bytes: u64 = agents.iter().map(|a| a.protected_bytes).sum();
    let mut provider_breakdown: Vec<(String, u64)> = provider_map.into_iter().collect();
    provider_breakdown.sort_by_key(|(_, b)| Reverse(*b));

    AiModelsReport {
        observed_at_ms: now_ms(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        total_model_bytes,
        total_agent_cache_bytes,
        total_agent_protected_bytes,
        provider_breakdown,
        models,
        agents,
    }
}

pub fn scan_gaming_hub() -> GamingHubReport {
    let started = Instant::now();
    if !cfg!(windows) {
        return GamingHubReport {
            observed_at_ms: now_ms(),
            elapsed_ms: 0,
            platform_supported: false,
            total_install_bytes: 0,
            total_shader_bytes: 0,
            platform_breakdown: Vec::new(),
            installs: Vec::new(),
            shader_caches: Vec::new(),
            safety_notes: vec!["Gaming storage discovery is tailored to Windows PC storefronts & GPU shader caches.".to_string()],
        };
    }

    let mut installs = Vec::new();
    let mut shader_caches = Vec::new();
    let mut platform_map: HashMap<String, u64> = HashMap::new();

    // Steam default common folders
    for steam_root in [
        PathBuf::from("C:\\Program Files (x86)\\Steam\\steamapps"),
        PathBuf::from("C:\\SteamLibrary\\steamapps"),
        PathBuf::from("D:\\SteamLibrary\\steamapps"),
    ] {
        let common = steam_root.join("common");
        if common.is_dir() {
            // Index active appmanifest_*.acf titles cleanly
            let mut manifest_installdirs = HashSet::new();
            if let Ok(rd) = std::fs::read_dir(&steam_root) {
                for entry in rd.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if name.starts_with("appmanifest_") && name.ends_with(".acf") {
                        if let Ok(content) = std::fs::read_to_string(entry.path()) {
                            for line in content.lines() {
                                if line.contains("\"installdir\"") {
                                    if let Some(val) = line.split('"').nth(3) {
                                        manifest_installdirs.insert(val.to_ascii_lowercase());
                                    }
                                }
                            }
                        }
                    }
                }
            }
            if let Ok(rd) = std::fs::read_dir(&common) {
                for entry in rd.flatten() {
                    if !entry.path().is_dir() {
                        continue;
                    }
                    let title = entry.file_name().to_string_lossy().into_owned();
                    let bytes = dir_stats_fast(&entry.path()).0;
                    if bytes == 0 {
                        continue;
                    }
                    let is_active = manifest_installdirs.contains(&title.to_ascii_lowercase());
                    *platform_map.entry("Steam".to_string()).or_default() += bytes;
                    installs.push(GameLibraryItem {
                        id: entry.path().to_string_lossy().into_owned(),
                        platform: "Steam".to_string(),
                        title,
                        path: entry.path().to_string_lossy().into_owned(),
                        bytes,
                        status: if is_active { "Installed".to_string() } else { "Orphan / Leftover".to_string() },
                        note: if is_active {
                            "Active Steam installation (use Steam client to uninstall).".to_string()
                        } else {
                            "No matching appmanifest_*.acf found; may contain leftover mods or unremoved game assets.".to_string()
                        },
                    });
                }
            }
        }
    }

    // Xbox / Game Pass & Riot Games folders
    for (platform, base) in [
        ("Xbox / Game Pass", PathBuf::from("C:\\XboxGames")),
        ("Riot Games", PathBuf::from("C:\\Riot Games")),
    ] {
        if base.is_dir() {
            if let Ok(rd) = std::fs::read_dir(&base) {
                for entry in rd.flatten() {
                    if entry.path().is_dir() {
                        let bytes = dir_stats_fast(&entry.path()).0;
                        if bytes > 0 {
                            *platform_map.entry(platform.to_string()).or_default() += bytes;
                            installs.push(GameLibraryItem {
                                id: entry.path().to_string_lossy().into_owned(),
                                platform: platform.to_string(),
                                title: entry.file_name().to_string_lossy().into_owned(),
                                path: entry.path().to_string_lossy().into_owned(),
                                bytes,
                                status: "Installed".to_string(),
                                note: format!("Managed via {platform} / Windows Installed Apps."),
                            });
                        }
                    }
                }
            }
        }
    }

    // GPU Shader Caches (NVIDIA & DirectX)
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        let local_low = std::env::var_os("USERPROFILE")
            .map(PathBuf::from)
            .map(|h| h.join("AppData").join("LocalLow"));

        let shader_specs: Vec<(&str, &str, PathBuf, &str)> = [
            Some(("NVIDIA", "NVIDIA DXShader Cache", local.join("NVIDIA").join("DXCache"), "DirectX shader pipelines compiled by NVIDIA drivers; safely recreated on next launch.")),
            Some(("NVIDIA", "NVIDIA OpenGL / Vulkan Cache", local.join("NVIDIA").join("GLCache"), "Compiled OpenGL/Vulkan shader artifacts.")),
            local_low.as_ref().map(|ll| ("NVIDIA", "NVIDIA Per-User Shader Cache", ll.join("NVIDIA").join("PerDriverVersion").join("DXCache"), "Per-driver NVIDIA shader cache.")),
            Some(("DirectX", "Windows DirectX Shader Cache", local.join("D3DSCache"), "Windows shared Direct3D shader compilation cache.")),
        ]
        .into_iter()
        .flatten()
        .collect();

        for (vendor, name, path, note) in shader_specs {
            if path.is_dir() {
                let (bytes, file_count, _) = dir_stats_fast(&path);
                if bytes > 0 {
                    shader_caches.push(ShaderCacheItem {
                        id: path.to_string_lossy().into_owned(),
                        vendor: vendor.to_string(),
                        name: name.to_string(),
                        path: path.to_string_lossy().into_owned(),
                        bytes,
                        file_count,
                        note: note.to_string(),
                    });
                }
            }
        }
    }

    installs.sort_by_key(|i| Reverse(i.bytes));
    shader_caches.sort_by_key(|s| Reverse(s.bytes));

    let total_install_bytes: u64 = installs.iter().map(|i| i.bytes).sum();
    let total_shader_bytes: u64 = shader_caches.iter().map(|s| s.bytes).sum();
    let mut platform_breakdown: Vec<(String, u64)> = platform_map.into_iter().collect();
    platform_breakdown.sort_by_key(|(_, b)| Reverse(*b));

    GamingHubReport {
        observed_at_ms: now_ms(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        platform_supported: true,
        total_install_bytes,
        total_shader_bytes,
        platform_breakdown,
        installs,
        shader_caches,
        safety_notes: vec![
            "Cloud saves, game executables, and anti-cheat binaries are never modified or deleted.".to_string(),
            "Only GPU Shader Caches can be directly purged; active installs link to their official launcher.".to_string(),
        ],
    }
}
