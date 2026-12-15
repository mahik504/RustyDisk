//! Headless RustyDisk CLI for reproducible storage benchmarks, duplicate checks,
//! developer/AI/gaming triage, and dry-run cleanup previews.

use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::atomic::AtomicBool;

use clap::{Parser, Subcommand, ValueEnum};
use rustydisk_core::analysis::analyze_storage;
use rustydisk_core::cleanup::scan_cleanup_candidates;
use rustydisk_core::duplicates::{find_duplicates, KeeperRule};
use rustydisk_core::intelligence::{scan_ai_models, scan_dev_vault, scan_gaming_hub};

#[derive(Parser)]
#[command(
    name = "rustydisk-cli",
    version,
    about = "RustyDisk headless storage analyzer and safety triage CLI"
)]
struct Cli {
    /// Emit machine-readable JSON output for scripting and benchmarks
    #[arg(long, global = true)]
    json: bool,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Clone, Copy, ValueEnum)]
enum KeepMode {
    Oldest,
    Newest,
    Shortest,
}

#[derive(Subcommand)]
enum Commands {
    /// Analyze disk usage across a folder or volume using batched NtQueryDirectoryFile
    Analyze {
        #[arg(default_value = "C:\\")]
        path: PathBuf,
        #[arg(long)]
        exclude: Vec<String>,
    },
    /// Scan exact duplicate files via 3-stage parallel BLAKE3 with hardlink awareness
    Dups {
        #[arg(default_value = ".")]
        path: PathBuf,
        #[arg(long, default_value_t = 1024)]
        min_bytes: u64,
        #[arg(long, value_enum, default_value_t = KeepMode::Oldest)]
        keep: KeepMode,
        #[arg(long)]
        exclude: Vec<String>,
    },
    /// Discover developer build caches (target/, node_modules/, .venv/, stores)
    Dev {
        #[arg(long)]
        root: Vec<String>,
    },
    /// Discover local AI models (Hugging Face, Ollama, LM Studio) & coding agents
    Ai,
    /// Discover Steam, Xbox/Game Pass, Epic, Riot titles & GPU shader caches
    Gaming,
    /// Dry-run audit of Windows temporary & browser cache cleanup candidates
    CleanDryRun,
}

fn fmt_bytes(bytes: u64) -> String {
    const UNITS: [&str; 5] = ["B", "KB", "MB", "GB", "TB"];
    let mut val = bytes as f64;
    let mut idx = 0usize;
    while val >= 1024.0 && idx < UNITS.len() - 1 {
        val /= 1024.0;
        idx += 1;
    }
    if idx == 0 {
        format!("{bytes} B")
    } else {
        format!("{val:.2} {}", UNITS[idx])
    }
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    let cancel = AtomicBool::new(false);

    match cli.command {
        Commands::Analyze { path, exclude } => {
            match analyze_storage(&path, &exclude, &cancel, &|_, _, _| {}) {
                Ok(snap) => {
                    if cli.json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&snap).unwrap_or_default()
                        );
                    } else {
                        println!(
                        "RustyDisk Analyze | root={} | engine={} | elapsed={}ms | files={} | dirs={} | allocated={} | logical={} | skipped_reparse={} | skipped_denied={}",
                        snap.root,
                        snap.engine,
                        snap.elapsed_ms,
                        snap.total_files,
                        snap.total_dirs,
                        fmt_bytes(snap.total_allocated_bytes),
                        fmt_bytes(snap.total_logical_bytes),
                        snap.skipped_reparse,
                        snap.skipped_denied
                    );
                        for child in snap.root_children.iter().take(12) {
                            println!(
                                "  {:>10}  {:>8} files  {}",
                                fmt_bytes(child.allocated_bytes),
                                child.file_count,
                                child.name
                            );
                        }
                    }
                    ExitCode::SUCCESS
                }
                Err(err) => {
                    eprintln!("Analyze failed: {err}");
                    ExitCode::FAILURE
                }
            }
        }
        Commands::Dups {
            path,
            min_bytes,
            keep,
            exclude,
        } => {
            let rule = match keep {
                KeepMode::Oldest => KeeperRule::Oldest,
                KeepMode::Newest => KeeperRule::Newest,
                KeepMode::Shortest => KeeperRule::ShortestPath,
            };
            match find_duplicates(&path, min_bytes, rule, &exclude, &cancel) {
                Ok(report) => {
                    if cli.json {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&report).unwrap_or_default()
                        );
                    } else {
                        println!(
                            "RustyDisk Duplicates | root={} | elapsed={}ms | files={} | groups={} | reclaimable={}",
                            report.root,
                            report.elapsed_ms,
                            report.total_files_scanned,
                            report.total_duplicate_groups,
                            fmt_bytes(report.total_reclaimable_bytes)
                        );
                        for group in report.groups.iter().take(10) {
                            println!(
                                "  group {} | size={} | reclaimable={} | copies={}",
                                &group.hash[..12.min(group.hash.len())],
                                fmt_bytes(group.size_bytes),
                                fmt_bytes(group.reclaimable_bytes),
                                group.files.len()
                            );
                        }
                    }
                    ExitCode::SUCCESS
                }
                Err(err) => {
                    eprintln!("Duplicates failed: {err}");
                    ExitCode::FAILURE
                }
            }
        }
        Commands::Dev { root } => {
            let roots_opt = if root.is_empty() {
                None
            } else {
                Some(root.as_slice())
            };
            let report = scan_dev_vault(roots_opt);
            if cli.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&report).unwrap_or_default()
                );
            } else {
                println!(
                    "RustyDisk Dev Vault | elapsed={}ms | projects={} ({}) | caches={} | safe_reclaimable={}",
                    report.elapsed_ms,
                    report.projects.len(),
                    fmt_bytes(report.total_project_bytes),
                    fmt_bytes(report.total_cache_bytes),
                    fmt_bytes(report.safe_reclaimable_bytes)
                );
            }
            ExitCode::SUCCESS
        }
        Commands::Ai => {
            let report = scan_ai_models();
            if cli.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&report).unwrap_or_default()
                );
            } else {
                println!(
                    "RustyDisk AI Storage | elapsed={}ms | models={} ({}) | agent_cache={}",
                    report.elapsed_ms,
                    report.models.len(),
                    fmt_bytes(report.total_model_bytes),
                    fmt_bytes(report.total_agent_cache_bytes)
                );
            }
            ExitCode::SUCCESS
        }
        Commands::Gaming => {
            let report = scan_gaming_hub();
            if cli.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&report).unwrap_or_default()
                );
            } else {
                println!(
                    "RustyDisk Gaming Hub | elapsed={}ms | installs={} ({}) | shaders={}",
                    report.elapsed_ms,
                    report.installs.len(),
                    fmt_bytes(report.total_install_bytes),
                    fmt_bytes(report.total_shader_bytes)
                );
            }
            ExitCode::SUCCESS
        }
        Commands::CleanDryRun => {
            let report = scan_cleanup_candidates();
            if cli.json {
                println!(
                    "{}",
                    serde_json::to_string_pretty(&report).unwrap_or_default()
                );
            } else {
                println!(
                    "RustyDisk Cleanup Dry-Run | elapsed={}ms | candidates={} | reclaimable={}",
                    report.elapsed_ms,
                    report.candidates.len(),
                    fmt_bytes(report.total_reclaimable_bytes)
                );
                for cand in report.candidates.iter().take(15) {
                    println!(
                        "  [{:>7}] {:>10}  {}",
                        cand.risk,
                        fmt_bytes(cand.bytes),
                        cand.title
                    );
                }
            }
            ExitCode::SUCCESS
        }
    }
}
