<div align="center">
  <img src="public/rustydisk-logo.svg" alt="RustyDisk Logo" width="84" height="84" />
  <h1>RustyDisk</h1>
  <p><strong>Precision-engineered Rust &amp; Tauri 2 storage intelligence, developer vault, AI/gaming analyzer, and Windows telemetry suite.</strong></p>

  <p>
    <a href="LICENSE"><img alt="License: MIT OR Apache-2.0" src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-18181b?style=flat-square" /></a>
    <img alt="Rust 1.85+" src="https://img.shields.io/badge/rust-1.85%2B-09090b?style=flat-square" />
    <img alt="Tauri 2" src="https://img.shields.io/badge/tauri-2.13-27272a?style=flat-square" />
    <img alt="Windows Desktop & Microsoft Store Ready" src="https://img.shields.io/badge/windows-NSIS%20%26%20MSIX-fafafa?style=flat-square&labelColor=09090b" />
  </p>
</div>

---

## Why RustyDisk?

Conventional system cleaners burn minutes running single-threaded metadata calls on every file, hide destructive rules behind vague sliders, and ignore modern developer, AI model, and gaming footprints.

**RustyDisk** is built clean-room in Rust + React 19 + Tauri 2 around:
- **Kernel-Batched `NtQueryDirectoryFile` Traversal** (`FileIdFullDirectoryInformation` with `64 KiB` thread-local buffers) — extracts logical size, allocated cluster size, NTFS `FileId`, attributes, and timestamps in one batch per directory with zero per-file `GetCompressedFileSizeW` syscalls.
- **Hardlink-Aware 3-Stage BLAKE3 Deduplication** — size buckets + NTFS `FileId` alias filtering -> parallel `16 KiB` head/middle/tail sampling -> full streaming BLAKE3 verification.
- **Developer Vault, AI Model Manager & Gaming Hub** — maps `target/`, `node_modules/`, `.venv/`, Cargo/npm/uv caches, Hugging Face snapshots, Ollama manifests (warning on shared blobs), Steam/Xbox/Epic/Riot titles, and DirectX/NVIDIA shader caches cleanly.
- **Hardware-Verified Telemetry** — live CPU waveforms, physical & swap memory, **DXGI 1.4 `IDXGIAdapter3` Dedicated & Shared VRAM**, network rates, power state, and Top CPU / Top Memory process consumers.
- **Safety Enforced in Rust** — read-only scans by default, Recycle Bin (`SHFileOperationW` `FOF_ALLOWUNDO`) default staging, backend lockouts for OS roots / `.git` / `.env*` / lockfiles, and an allowlisted elevated helper (`rustydisk-helper.exe`).

---

## Verified Performance

Benchmarked sequentially on the same Windows workstation (16 GB RAM, NVMe OS volume, release `lto = "thin"` binaries) against a standard per-file `FindFirstFileExW` + `GetCompressedFileSizeW` traversal comparator (see full logs & raw runs in [docs/BENCHMARK_REPORT.md](docs/BENCHMARK_REPORT.md)):

| Workload | Comparator (`scale_bench`) | **RustyDisk (`rustydisk-cli`)** | Speedup & RAM Delta |
| --- | --- | --- | --- |
| `scale-30k` (`30,001` files / `700` dirs) | 1,005.8 ms median wall (26.30 MB RAM) | **68.5 ms** wall / **23 ms** internal (**11.30 MB** RAM) | **14.7x** wall / **41.8x** internal · **-57.0% RAM** |
| `scale-dups` (`10,001` files / `3,500` groups) | 2,514.5 ms wall (`2,475 ms` internal) | **636.2 ms** wall / **569 ms** internal (`109.38 MiB` match) | **3.95x** wall / **4.35x faster** dedup |
| Live Monorepo (`C:\Dev\RustyDisk`, `40,212` files) | 2,066.0 ms (`34.64 MB` RAM) | **378.0 ms** (`248 ms` internal, `skip_reparse=1,183`) | **5.47x faster** · **-25.2% RAM** (`25.91 MB`) |
| Live Host Cold Hubs (`dev` / `ai` / `gaming` / `clean-dry-run`) | — | **27.4 s** / **18.5 s** / **1.05 s** / **19.8 s** | Uncached host NTFS enumeration (`4.55–10.58 MB` WS) |

> Release footprint: standalone **`RustyDisk.exe` (`9.55 MB`)**, **`rustydisk-cli.exe` (`2.57 MB`)**, **`rustydisk-helper.exe` (`0.24 MB`)**, and full NSIS installer **`RustyDisk_1.0.0_x64-setup.exe` (`3.81 MiB`)**.

---

## Core Workspaces ("Obsidian Glass Atelier" UI)

Built directly with genuine **`shadcn/ui`** primitives, **Tailwind CSS 4**, **`GSAP`**, **`Lenis`** smooth scrolling, pointer-reactive CSS **`GlassLighting`** (`@property --glass-reactive`), **3-way `Light / Dark / System`** monochrome obsidian & warm-paper modes, and a single scoped **`@react-three/fiber` + `@react-three/drei`** Apple Liquid Glass refractive platter (`MeshTransmissionMaterial`):

- **Overview Cockpit**: Editorial monochrome layout with live 3D Apple Liquid Glass optical platter (plus instant SVG still fallback), connected NTFS volume bars, `01`–`04` hairline triage grid, storage composition bar, and live CPU/RAM waveforms.
- **Disk Explorer**: Monochrome **Squarified SVG Treemap**, extension allocation bar, shadcn breadcrumbs, `@tanstack/react-virtual` directory table, and Target Inspector with logical vs cluster-allocated accounting.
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
  UI["React 19 + shadcn/ui + Tailwind 4 + Lenis + 1 R3F Liquid Glass Canvas"] -->|Strict Tauri 2 IPC| Desktop["src-tauri (RustyDisk.exe)"]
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
pnpm tauri:build --no-sign

# Microsoft Store AppContainer-compatible release binary (offlineInstaller WebView2)
pnpm tauri build --config src-tauri/tauri.microsoftstore.conf.json --no-bundle --no-sign
```

See [docs/MICROSOFT_STORE.md](docs/MICROSOFT_STORE.md) for Windows App Certification Kit (`WACK`) and Store tile details, [SECURITY.md](SECURITY.md) for the threat model, and [DESIGN.md](DESIGN.md) for the **Obsidian Glass Atelier** design specification.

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
