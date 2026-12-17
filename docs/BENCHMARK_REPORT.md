# Benchmark report (v1.0.0)

Measurements were collected sequentially on a single Windows workstation (16 GB RAM, NVMe OS drive, release binaries compiled with `opt-level = 3` and `lto = "thin"`), comparing headless `rustydisk-cli.exe` against `scale_bench.exe`, a comparator harness using per-file metadata calls.

## 1. Synthetic `scale-30k` fixture

Dataset: `30,001` files distributed across `700` directories (`3,840,128` bytes total). One warmup run followed by three alternating timed runs (`task-2673`).

| Tool | Run 1 | Run 2 | Run 3 | Median wall | Peak working set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 994.0 ms (949 ms internal) | 1,005.8 ms (962 ms internal) | 1,047.5 ms (1,004 ms internal) | 1,005.8 ms | 26.30 MB (26,932 KiB) |
| RustyDisk (`rustydisk-cli.exe`) | 85.0 ms (23 ms internal) | 68.5 ms (23 ms internal) | 67.0 ms (22 ms internal) | 68.5 ms | 11.30 MB |

Measured delta: `14.7x` faster wall-clock process (`41.8x` faster internal scan) and `57.0%` lower peak working set (`11.30 MB` vs `26.30 MB`).

## 2. Exact duplicate detection (`scale-dups`)

Dataset: `10,001` files containing `3,500` identical `32 KiB` file pairs (`114,688,000` bytes / `109.38 MiB` reclaimable) plus `3,001` unique files. One warmup run followed by three alternating runs.

| Tool | Run 1 | Run 2 | Run 3 | Median wall | Peak working set |
| --- | --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 2,514.5 ms (2,475 ms internal) | 2,684.6 ms (2,646 ms internal) | 2,375.2 ms (2,321 ms internal) | 2,514.5 ms | 19.90 MB |
| RustyDisk (`rustydisk-cli.exe`) | 641.4 ms (573 ms internal) | 636.2 ms (569 ms internal) | 618.5 ms (539 ms internal) | 636.2 ms | 28.84 MB |

Measured delta: `3.95x` faster wall-clock process (`4.35x` faster internal hashing). Note two trade-offs: RustyDisk serialized all `3,500` groups cleanly (the comparator capped summary output at `groups=50`, `dup_files=7000`, `114,688,000` reclaimable bytes) while allocating `+8.94 MB` additional memory (`28.84 MB` vs `19.90 MB`) for parallel Rayon BLAKE3 worker buffers.

## 3. Local codebase and cold host hubs

### Live repository (`C:\Dev\RustyDisk`: 40,212 files, 1,183 reparse junctions skipped)

| Tool | Wall time | Internal engine time | Peak working set | Notes |
| --- | --- | --- | --- | --- |
| Comparator (`scale_bench.exe`) | 2,066.0 ms | 2,013 ms | 34.64 MB (35,468 KiB) | 9,079,459,322 B |
| RustyDisk (`rustydisk-cli.exe`) | 378.0 ms | 248 ms | 25.91 MB | 5.47x faster wall, 25.2% less RAM |

### Host hub CLI commands (`--json`, cold uncached pass)

- `rustydisk-cli dev`: `27,446 ms` wall (`27,399 ms` internal, `10.58 MB` Peak WS)
- `rustydisk-cli ai`: `18,458.8 ms` wall (`18,403 ms` internal, `5.36 MB` Peak WS)
- `rustydisk-cli gaming`: `1,052.1 ms` wall (`997 ms` internal, `4.55 MB` Peak WS)
- `rustydisk-cli clean-dry-run`: `19,756.9 ms` wall (`19,704 ms` internal, `6.32 MB` Peak WS)

## Scope note

Benchmarks above compare the Rust headless CLI against `scale_bench.exe`. Direct head-to-head GUI runtime telemetry, 1,000,000-file stress tests, and signed MSIX certification benchmarks have not yet been executed against external GUI desktop applications.
