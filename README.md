<div align="center">
  <img src="public/rustydisk-logo.svg" alt="RustyDisk Logo" width="84" height="84" />
  <h1>RustyDisk</h1>
  <p>Windows disk analyzer, developer artifact inspector, duplicate finder, and hardware monitor built with Rust and Tauri 2.</p>

  <p>
    <a href="LICENSE"><img alt="License: MIT OR Apache-2.0" src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-18181b?style=flat-square" /></a>
    <img alt="Rust 1.85+" src="https://img.shields.io/badge/rust-1.85%2B-09090b?style=flat-square" />
    <img alt="Tauri 2" src="https://img.shields.io/badge/tauri-2.12-27272a?style=flat-square" />
    <img alt="Windows NSIS and MSIX ready" src="https://img.shields.io/badge/windows-NSIS%20%26%20MSIX-fafafa?style=flat-square&labelColor=09090b" />
  </p>
</div>

## Overview

Most Windows disk utilities call `FindFirstFileExW` and `GetCompressedFileSizeW` file by file, or focus strictly on generic temp folders. RustyDisk separates directory enumeration, deduplication, and deletion safety inside standalone Rust workspace crates paired with a React 19 desktop interface.

What the v1.0.0 release does:

- Scans directories using kernel-batched `NtQueryDirectoryFile` (`FileIdFullDirectoryInformation` with `64 KiB` thread-local buffers) so logical sizes, allocated cluster sizes, `FileId` values, timestamps, and attributes arrive in one pass per directory.
- Detects exact duplicate files through three stages: size bucketing with NTFS `FileId` hardlink alias tracking, parallel `16 KiB` head/middle/tail reads, and streaming `BLAKE3` hashes.
- Inspects developer build outputs (`target/`, `node_modules/`, `.venv/`, package stores), local AI models and coding agent folders (Ollama, Hugging Face snapshots, LM Studio, Claude Code, Codex, Cursor), and Steam/Xbox/Epic/Riot game libraries plus DirectX/NVIDIA shader caches.
- Queries per-adapter DXGI 1.4 dedicated and shared VRAM (`IDXGIAdapter3`), CPU and memory telemetry, network throughput, power status, and top CPU/memory processes without vendor-specific telemetry SDKs.
- Keeps scans read-only by default and routes deletions through the Windows Recycle Bin (`SHFileOperationW` with `FOF_ALLOWUNDO`), while blocking Windows system directories, `.git`, `.env*`, and lockfiles inside the Rust backend.

## Measured benchmarks

Headless CLI measurements were recorded sequentially on a local Windows workstation (16 GB RAM, NVMe OS drive, release builds with `opt-level = 3` and `lto = "thin"`) against `scale_bench.exe`, a comparator harness using per-file metadata calls. Full methodology and logs sit in [docs/BENCHMARK_REPORT.md](docs/BENCHMARK_REPORT.md).

| Workload | Comparator (`scale_bench`) | RustyDisk (`rustydisk-cli`) | Difference |
| --- | --- | --- | --- |
| `scale-30k` (30,001 files, 700 dirs) | 1,005.8 ms median wall (26.30 MB WS) | 68.5 ms median wall, 23 ms internal (11.30 MB WS) | 14.7x faster wall, 57.0% less memory |
| `scale-dups` (10,001 files, 3,500 pairs) | 2,514.5 ms wall, 2,475 ms internal (19.90 MB WS) | 636.2 ms wall, 569 ms internal (28.84 MB WS) | 3.95x faster wall, +8.94 MB WS for parallel buffers |
| Local repo (`C:\Dev\RustyDisk`, 40,212 files) | 2,066.0 ms wall (34.64 MB WS) | 378.0 ms wall, 248 ms internal (`skipReparse=1,183`, 25.91 MB WS) | 5.47x faster wall, 25.2% less memory |
| Cold uncached host hubs (`dev`, `ai`, `gaming`, `clean-dry-run`) | Not measured against comparator | 27.4 s / 18.5 s / 1.05 s / 19.8 s | 4.55 MB to 10.58 MB peak WS |

Compiled release sizes: `RustyDisk.exe` (9.55 MB), `rustydisk-cli.exe` (2.57 MB), `rustydisk-helper.exe` (0.24 MB), and `RustyDisk_1.0.0_x64-setup.exe` (3.81 MiB). Note that end-to-end GUI timing and signed MSIX certification are tracked separately from CLI benchmarks.

## Desktop interface

The desktop UI uses React 19, TypeScript strict mode, Tailwind CSS 4, `shadcn/ui` primitives, `GSAP`, `Lenis` smooth scrolling, `morphicons`, Bayer `DitherField` / `GlyphMatrix` canvas effects, and one lazy-loaded `@react-three/fiber` scene. It supports Silicon Rig Dark (`#101318` steel slate with `#E06D3B` copper accents), Cyanotype Vellum Light (`#EEF2F6` drafting paper with `#1D5FD6` cobalt accents), and System appearance modes across 13 docked screens:

1. Overview Cockpit: Volume utilization telemetry (`UsageMeter` with interactive segment filtering and ASCII block density strip), smoked-quartz 3D `SectorPlatterRig` (with SVG still fallback), quick triage tiles (`01` to `04`), and stepped live oscilloscope waveform.
2. Disk Explorer: CAD-hatched squarified treemap highlighting regenerable build/cache folders, semantic extension share bar, path breadcrumbs, virtualized tree table (`@tanstack/react-virtual`), and Target Inspector.
3. Deep Cleanup & Privacy: Declarative system cache, shader, and browser cleanup targets filtered by safety risk, preserving logins and bookmarks alongside a 1.4 s hold-to-confirm bypass gate for permanent deletion.
4. Large Files: Virtualized heaviest binary search filtered by extension and size threshold.
5. Duplicate Files: Exact `BLAKE3` duplicate groups with keeper rules (`oldest`, `newest`, `shortestPath`) and hardlink isolation.
6. Developer Vault: Project build outputs separated from protected source and secret paths.
7. AI Models & Agents: Local model stores with Ollama shared-blob warnings and read-only coding agent guards.
8. Gaming Hub: Installed libraries, orphaned game folders, and GPU shader caches.
9. System Monitor: `CircularGauge` dials, stepped CPU/RAM oscilloscope curves, DXGI VRAM readout, battery/network metrics, and top resource consumers.
10. Apps & Startup: Registry uninstall inventory (launched strictly by backend Registry ID) and login items.
11. Tuning & Maintenance: Reversible Windows developer/storage toggles and allowlisted native maintenance utilities (`Dism`, `sfc`).
12. History & Audit: SQLite volume scan deltas and cleanup logs stored locally under `%LOCALAPPDATA%\RustyDisk\rustydisk.db`.
13. Settings: Silicon Rig Dark, Cyanotype Vellum Light, and System mode controls, scan exclusions, and local polling interval controls.

## Repository layout

```text
RustyDisk/
├── docs/                  Architecture, benchmarks, and Microsoft Store packaging guides
├── public/                Vector mark and static assets
├── scripts/               Icon generator and clean-room release checks
├── src/                   React 19 UI, shadcn/ui components, pages, R3F scene, tests
├── src-tauri/             Tauri 2 runtime, capabilities, icons, and workspace Rust crates
│   └── crates/
│       ├── rustydisk-core/        Scan trees, BLAKE3 dedup, cleanup, Dev/AI/Gaming triage
│       ├── rustydisk-platform/    NtQueryDirectoryFile, DXGI VRAM, registry, Recycle Bin
│       ├── rustydisk-cli/         Headless CLI for automation and benchmarks
│       └── rustydisk-privileged/  Allowlisted elevation helper
├── CHANGELOG.md
├── CONTRIBUTING.md
├── DESIGN.md
├── LICENSE
└── SECURITY.md
```

More technical detail is available in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/MICROSOFT_STORE.md](docs/MICROSOFT_STORE.md), [SECURITY.md](SECURITY.md), and [DESIGN.md](DESIGN.md).

## Building from source

Prerequisites on Windows 10 or 11:

- Rust 1.85+ (`stable-x86_64-pc-windows-msvc`)
- Node.js 22+ and `pnpm` 10+
- Visual Studio C++ Build Tools, Windows 11 SDK, and WebView2 Runtime

```powershell
pnpm install
pnpm check         # safety check, typecheck, vitest, vite build, rustfmt, clippy, cargo test
pnpm tauri:dev     # launch hot-reload desktop window
```

Production packaging commands:

```powershell
pnpm cli:build
pnpm tauri:build --no-sign
pnpm tauri build --config src-tauri/tauri.microsoftstore.conf.json --no-bundle --no-sign
```

Headless CLI usage:

```powershell
.\src-tauri\target\release\rustydisk-cli.exe analyze C:\ --exclude C:\Windows\WinSxS
.\src-tauri\target\release\rustydisk-cli.exe dups C:\Dev --min-bytes 1048576 --keep oldest
.\src-tauri\target\release\rustydisk-cli.exe dev --json
.\src-tauri\target\release\rustydisk-cli.exe ai
.\src-tauri\target\release\rustydisk-cli.exe gaming
.\src-tauri\target\release\rustydisk-cli.exe clean-dry-run
```

## License

Dual-licensed under [MIT](LICENSE) or Apache-2.0.
