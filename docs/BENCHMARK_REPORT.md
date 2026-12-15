# RustyDisk Reproducible Benchmark Report

All post-redesign measurements were collected sequentially on the **same physical Windows workstation** (16 GB RAM, NVMe OS drive, identical synthetic and repository scopes) using release binaries built with `opt-level = 3, lto = "thin"` (`rustydisk-cli.exe` vs comparator `scale_bench.exe`).

---

## 1. Synthetic Scale Fixture — 30,001 Files (`scale-30k`)

Dataset: deterministic `scale-30k` fixture (`30,001` files across `700` subdirectories, `3,840,128` B payload). Measured via alternating 3 runs after 1 warmup run (`task-2673`).

| Engine / Tool | Run 1 | Run 2 | Run 3 | Median Wall | Peak Working Set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 994.0 ms (949 ms internal) | 1,005.8 ms (962 ms internal) | 1,047.5 ms (1,004 ms internal) | **1,005.8 ms** | **26.30 MB** (`26,932 KiB`) |
| **RustyDisk (`rustydisk-cli.exe`)** | 85.0 ms (**23 ms** internal) | 68.5 ms (**23 ms** internal) | 67.0 ms (**22 ms** internal) | **68.5 ms** | **11.30 MB** |

- **Speedup:** **`14.7x` faster wall-clock process** (`41.8x` faster internal scan loop).
- **Peak Memory:** **`57.0%` lower resident footprint** (`11.30 MB` vs `26.30 MB`).

---

## 2. Exact Duplicate Detection — 10,001 Files / 3,500 Pairs (`scale-dups`)

Dataset: deterministic `scale-dups` fixture (`10,001` files: `3,500` identical `32 KiB` pairs = `114,688,000 B` / `109.38 MiB` reclaimable + `3,001` unique files). Alternating 3 runs after 1 warmup run.

| Engine / Tool | Run 1 | Run 2 | Run 3 | Median Wall | Peak Working Set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 2,514.5 ms (2,475 ms internal) | 2,684.6 ms (2,646 ms internal) | 2,375.2 ms (2,321 ms internal) | **2,514.5 ms** | **19.90 MB** |
| **RustyDisk (`rustydisk-cli.exe`)** | 641.4 ms (**573 ms** internal) | 636.2 ms (**569 ms** internal) | 618.5 ms (**539 ms** internal) | **636.2 ms** | **28.84 MB** |

- **Speedup:** **`3.95x` faster wall-clock process** (`4.35x` faster internal deduplication).
- **Accuracy & Memory Trade-off:** RustyDisk reported all `3,500` groups cleanly (`114,688,000 B` reclaimable) vs comparator's output cap (`groups=50`, `dup_files=7000`, `114,688,000 B`), using `+8.94 MB` additional resident working set (`28.84 MB` vs `19.90 MB`) for parallel Rayon BLAKE3 worker buffers.

---

## 3. Live Codebase & Host Workloads

### 3A. Live Monorepo (`C:\Dev\RustyDisk` — `40,212` files, `1,183` junctions/reparse skipped)

| Engine / Tool | Wall-Clock Time | Internal Engine Time | Peak Working Set | Notes |
| --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 2,066.0 ms | 2,013 ms | **34.64 MB** (`35,468 KiB`) | `9,079,459,322` B counted |
| **RustyDisk (`rustydisk-cli.exe`)** | **378.0 ms** | **248 ms** | **25.91 MB** | **`5.47x` faster wall** · **`25.2%` lower RAM** |

### 3B. Live Host Hubs (`rustydisk-cli.exe --json <command>`, cold NTFS uncached pass)

- `rustydisk-cli dev`: `27,446 ms` wall (`27,399 ms` internal, `10.58 MB` Peak WS)
- `rustydisk-cli ai`: `18,458.8 ms` wall (`18,403 ms` internal, `5.36 MB` Peak WS)
- `rustydisk-cli gaming`: `1,052.1 ms` wall (`997 ms` internal, `4.55 MB` Peak WS)
- `rustydisk-cli clean-dry-run`: `19,756.9 ms` wall (`19,704 ms` internal, `6.32 MB` Peak WS)

*(Note: Live workstation directory counts and disk cache state reflect active build artifacts and host filesystem activity; warm OS page-cache passes run faster.)*
