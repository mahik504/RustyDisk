<div align="center">
  <img src="public/rustydisk-logo.svg" alt="RustyDisk Logo" width="84" height="84" />
  <h1>RustyDisk</h1>
  <p><strong>Precision-engineered Rust &amp; Tauri 2 storage intelligence, developer vault, AI/gaming analyzer, and Windows telemetry suite.</strong></p>

  <p>
    <a href="LICENSE"><img alt="License: MIT OR Apache-2.0" src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-ff6b35?style=flat-square" /></a>
    <img alt="Rust 1.85+" src="https://img.shields.io/badge/rust-1.85%2B-0a0d12?style=flat-square" />
    <img alt="Tauri 2" src="https://img.shields.io/badge/tauri-2.13-38bdf8?style=flat-square" />
    <img alt="Windows Desktop & Microsoft Store Ready" src="https://img.shields.io/badge/windows-NSIS%20%26%20MSIX-22c55e?style=flat-square" />
  </p>
</div>

---

## Why RustyDisk?

Conventional system cleaners burn minutes running single-threaded metadata calls on every file, hide destructive rules behind vague sliders, and ignore modern developer, AI model, and gaming footprints.

**RustyDisk** is built clean-room in Rust + React 19 + Tauri 2 around:
- **Kernel-Batched `NtQueryDirectoryFile` Traversal** (`FileIdFullDirectoryInformation` with `64 KiB` thread-local buffers) — extracts logical size, allocated cluster size, NTFS `FileId`, attributes, and timestamps in one batch per directory with zero per-file `GetCompressedFileSizeW` syscalls.
- **Hardlink-Aware 3-Stage BLAKE3 Deduplication** — size buckets + NTFS `FileId` alias filtering -> parallel `16 KiB` head/middle/tail sampling -> full streaming BLAKE3 verification.
- **Developer Vault, AI Model Manager & Gaming Hub** — maps `target/`, `node_modules/`, `.venv/`, Cargo/npm/uv caches, Hugging Face snapshots, Ollama manifests (warning on shared blobs), Steam/Xbox/Epic/Riot titles, and DirectX/NVIDIA shader caches in seconds.
- **Hardware-Verified Telemetry** — live CPU waveforms, physical & swap memory, **DXGI 1.4 `IDXGIAdapter3` Dedicated & Shared VRAM**, network rates, power state, and Top CPU / Top Memory process consumers.
- **Safety Enforced in Rust** — read-only scans by default, Recycle Bin (`SHFileOperationW` `FOF_ALLOWUNDO`) default staging, backend lockouts for OS roots / `.git` / `.env*` / lockfiles, and an allowlisted elevated helper (`rustydisk-helper.exe`).

---

## Verified Performance

Benchmarked sequentially on the same Windows workstation (16 GB RAM, NVMe OS volume, release `lto = "thin"` binaries) against a standard per-file `FindFirstFileExW` + `GetCompressedFileSizeW` traversal comparator (see full logs & raw runs in [docs/BENCHMARK_REPORT.md](docs/BENCHMARK_REPORT.md)):

| Workload | Comparator (`scale_bench`) | **RustyDisk (`rustydisk-cli`)** | Speedup & RAM Delta |
| --- | --- | --- | --- |
| `scale-30k` (`30,001` files / `700` dirs) | 1,756 ms median wall (26.87 MB RAM) | **173.5 ms** wall / **43 ms** internal (**11.35 MB** RAM) | **10.1x** process / **37.8x** scan · **-57.8% RAM** |
| `scale-dups` (`10,001` files / `3,500` groups) | 8,155 ms internal | **749 ms** internal (`109.38 MB` exact match) | **10.9x faster** exact BLAKE3 dedup |
| Live Monorepo (`C:\Dev\RustyDisk`, `34,716` files) | 2,973 ms (`32.29 MB` RAM) | **273 ms** (`skipped_reparse=754`) | **10.9x faster** real tree |
| Full `C:\Users` profile (`2,338,980` files) | Stalled > 175 s (cancelled) | **44.5 s** (`178.70 GB` mapped) | Completed unprivileged |
| Full OS Drive `C:\` (`3,753,235` files, `697.97 GB`) | 158.7 s fallback baseline | **84.8 s** (`451,534` dirs, standard user) | **1.87x faster** non-elevated |
| Specialized Hubs (`dev` / `ai` / `gaming` / `cleanup`) | `std::fs::metadata` baseline (44.6s / 30.3s / 2.1s / 36.9s) | **5.98s** / **2.99s** / **198ms** / **3.66s** | **7.5x – 10.6x faster** |

> Release footprint: standalone **`RustyDisk.exe` (`9.09 MB`)**, **`rustydisk-cli.exe` (`2.56 MB`)**, **`rustydisk-helper.exe` (`0.24 MB`)**, and full NSIS installer **`RustyDisk_1.0.0_x64-setup.exe` (`3.38 MB`)**.

---

## Core Workspaces ("Ferrous Liquid" UI)

- **Overview Cockpit**: Interactive **Liquid Aperture** (`@react-three/fiber` centerpiece with instant SVG fallback), live CPU/RAM waveforms, DXGI VRAM readout, volume capacity bars, and quick workspace launchpads.
- **Disk Explorer**: Interactive **Squarified SVG Treemap**, file-extension breakdown bar, breadcrumbs, `@tanstack/react-virtual` directory table, and Target Inspector with logical vs cluster-allocated accounting.
- **Deep Cleanup & Browser Hygiene**: Container-content clearing via Windows Recycle Bin (`npm`, `uv`, `pip`, `%TEMP%`, Chrome/Edge cache, DirectX shaders) preserving logins & bookmarks.
- **Large Files & 3-Stage Duplicates**: Fast binary filter + keeper-rule deduplication (`Oldest`, `Newest`, `Shortest Path`) separating NTFS hardlinks from genuinely reclaimable copies.
- **Developer Vault**: Identifies regenerable `target/`, `node_modules/`, `.venv/`, Gradle/Go/.NET builds while locking `.git`, `.env*`, lockfiles, and Docker VHDX volumes.
- **AI Models & Coding Agents**: Detects Hugging Face, Ollama (checking manifest references before deletion), LM Studio, PyTorch caches, plus Claude Code / Codex / Cursor / Antigravity storage with read-only credential guards.
- **Gaming Hub**: Discovers Steam, Xbox / Game Pass, Epic Games, Riot, Battle.net installs and DirectX/NVIDIA shader caches cleanly.
- **System Monitor, Apps & Startup, Windows Tuning & History**: Real DXGI VRAM usage, top process consumers, Win32 uninstall registry launcher (verified strictly by backend Registry ID), reversible Win32 Long Paths / Game Mode / Privacy toggles, allowlisted DISM/SFC maintenance helpers, and local SQLite snapshot history (`%LOCALAPPDATA%\RustyDisk\rustydisk.db`).

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Tailwind 4 + GSAP + 1 R3F Canvas"] -->|Strict Tauri 2 IPC| Desktop["src-tauri (RustyDisk.exe)"]
  Desktop --> Core["rustydisk-core\nAnalysis · BLAKE3 Dups · Cleanup · Dev/AI/Gaming"]
  CLI["rustydisk-cli.exe\nHeadless Benchmarks & Triage"] --> Core
  Core --> Platform["rustydisk-platform\nNtQueryDirectoryFile · DXGI VRAM · Registry · SHFileOperationW"]
  Helper["rustydisk-helper.exe\nAllowlisted Elevated Maintenance"] --> Platform
```

---

## Quick Start & Packaging

### Prerequisites (Windows 10 / 11)
- Rust `1.85+` (`stable-x86_64-pc-windows-msvc`)
- Node.js `22+` and `pnpm` `10+`
- Microsoft Visual Studio C++ Build Tools + Windows 11 SDK + WebView2 Runtime

### Development & Verification

```powershell
pnpm install
pnpm check         # safety audit + tsc --noEmit + vitest + vite build + rustfmt + clippy + cargo test
pnpm tauri:dev     # launch hot-reload desktop shell
```

### Production Builds (Desktop NSIS & Microsoft Store MSIX)

```powershell
# Headless benchmark & automation CLI
pnpm cli:build

# Desktop EXE + NSIS setup installer (src-tauri/target/release/bundle/nsis/)
pnpm tauri:build

# Microsoft Store AppContainer-compatible release binary (offlineInstaller WebView2)
pnpm tauri build --config src-tauri/tauri.microsoftstore.conf.json --no-bundle
```

See [docs/MICROSOFT_STORE.md](docs/MICROSOFT_STORE.md) for Windows App Certification Kit (`WACK`) and Store tile details, [SECURITY.md](SECURITY.md) for the threat model, and [DESIGN.md](DESIGN.md) for the **Ferrous Liquid** visual specification.

---

## Headless CLI Usage

```powershell
.\src-tauri\target\release\rustydisk-cli.exe analyze C:\ --exclude C:\Windows\WinSxS
.\src-tauri\target\release\rustydisk-cli.exe dups C:\Dev --min-bytes 1048576 --keep oldest
.\src-tauri\target\release\rustydisk-cli.exe dev --json
.\src-tauri\target\release\rustydisk-cli.exe ai
.\src-tauri\target\release\rustydisk-cli.exe gaming
.\src-tauri\target\release\rustydisk-cli.exe clean-dry-run
```

---

## License

Dual-licensed under **[MIT](LICENSE)** or **Apache-2.0**.
