# RustyDisk Reproducible Benchmark Report

All measurements were collected sequentially on the **same physical Windows workstation** (16 GB RAM, NVMe OS drive, identical scan scopes and datasets) using release binaries (`rustydisk-cli.exe` built with `opt-level = 3, lto = "thin"` and comparator `scale_bench.exe`).

---

## 1. Synthetic Scale Fixture — 30,001 Files (`scale-30k`)

Dataset: deterministic `scale-30k` fixture (`30,001` files, `700` directories, `3.81 MB` allocated). Alternating 3 runs after 1 warmup run.

| Engine / Tool | Run 1 | Run 2 | Run 3 | Median Wall | Peak Working Set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 1,756.1 ms (1,645 ms internal) | 1,681.5 ms (1,573 ms internal) | 1,767.4 ms (1,660 ms internal) | **1,756.1 ms** | **26.87 – 27.50 MB** |
| **RustyDisk (`rustydisk-cli.exe`)** | 173.5 ms (**43 ms** internal) | 180.6 ms (**41 ms** internal) | 155.6 ms (**44 ms** internal) | **173.5 ms** | **11.27 – 11.42 MB** |

- **Speedup:** **`10.1x` faster wall-clock process** (`37.8x` faster internal scan loop).
- **Peak Memory:** **`57.8%` lower resident footprint** (`11.35 MB` vs `26.87 MB`).

---

## 2. Exact Duplicate Detection — 10,001 Files / 3,500 Groups (`scale-dups`)

Dataset: deterministic `scale-dups` fixture (`10,001` files, `3,500` duplicate groups, `109.38 MB` reclaimable).

| Engine / Tool | Run 1 | Run 2 | Run 3 | Median Wall | Peak Working Set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 8,257.8 ms (8,155 ms internal) | 8,272.7 ms (8,168 ms internal) | 8,210.6 ms (8,107 ms internal) | **8,257.8 ms** | **19.58 – 19.70 MB** |
| **RustyDisk (`rustydisk-cli.exe`)** | 861.8 ms (**750 ms** internal) | 834.5 ms (**736 ms** internal) | 849.5 ms (**749 ms** internal) | **849.5 ms** | **24.69 – 25.91 MB** |

- **Speedup:** **`10.9x` faster internal deduplication** (`749 ms` vs `8,155 ms`).
- Accuracy check: identically detected `3,500` groups and `109.38 MB` reclaimable across all runs.

---

## 3. Real Codebase & Live Full-Drive Workloads

### 3A. Live Monorepo (`C:\Dev\RustyDisk` — 34,716 files, 6,308 dirs, 754 junctions, 6.81 GB)

| Engine / Tool | Measured Scan Time | Files Counted | Bytes Reported | Notes |
| --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 2,973 ms | — | 7,249,846,676 B | Peak WS `32,292 KiB` |
| **RustyDisk (`rustydisk-cli.exe`)** | **273 ms** | 34,716 (`skipped_reparse=754`) | 6.81 GB alloc / 6.75 GB logical | **`10.9x` faster** |

### 3B. Full Profile & Full OS Drive (Standard User Unprivileged Mode)

- **`C:\Users\Asus`** (`2,338,980` files, `275,586` dirs, `178.70 GB` allocated):
  - Comparator `scale_bench.exe`: stalled beyond **175+ seconds** (cancelled during interactive run).
  - **RustyDisk (`NtQueryArenaBatch`)**: completed cleanly in **`44,527 ms` (`44.5 s`)**.
- **Full `C:\` Drive** (`3,753,235` files, `451,534` dirs, `697.97 GB` allocated, `--exclude C:\Windows\WinSxS`):
  - Historical comparator baseline (`FindFirstFileExW` + per-file `GetCompressedFileSizeW` fallback): **`158,710 ms`** (`158.7 s`, recorded in comparator runtime logs on `3,812,434` files).
  - **RustyDisk (`NtQueryArenaBatch` user-mode)**: **`84,848 ms` (`84.8 s`)** — **`1.87x` faster** with zero UAC elevation prompts.

---

## 4. Hub Acceleration (`std::fs::metadata` -> Batched `fast_dir_stats`)

Replacing legacy single-threaded `std::fs::read_dir` + per-file `entry.metadata()` inside Cleanup, Dev Vault, and AI Storage hubs with our reusable `64 KiB` batched `NtQueryDirectoryFile` helper (`fast_dir_stats`) + `rayon::par_iter()` yielded:

| Hub / Command | Real-World Workload | Before (std::fs) | After (`fast_dir_stats`) | Speedup |
| --- | --- | --- | --- | --- |
| `rustydisk-cli dev` | 62 projects, `101.60 GB` builds + `20.25 GB` caches | 44,559 ms | **5,978 ms** | **7.5x** |
| `rustydisk-cli ai` | 4 local HF/LLM models + 4 coding agents | 30,265 ms | **2,988 ms** | **10.1x** |
| `rustydisk-cli gaming` | 14 game installs (`210.65 GB`) + shader caches | 2,109 ms | **198 ms** | **10.6x** |
| `rustydisk-cli clean-dry-run` | 8 system/npm/uv/Chrome/Edge cache targets (`26.67 GB`) | 36,869 ms | **3,662 ms** | **10.1x** |
