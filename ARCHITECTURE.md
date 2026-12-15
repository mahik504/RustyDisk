# RustyDisk Architecture

RustyDisk is engineered as a clean-room modular Cargo workspace paired with a strict React 19 + Tauri 2 desktop UI.

## Crate Boundaries

```mermaid
flowchart LR
  UI["React 19 + Tailwind 4 UI\n(TS Strict + Zustand + 1 R3F Canvas)"] -->|Typed Tauri 2 IPC| Tauri["src-tauri (RustyDisk.exe)\nCommands + Tray + CSP + ACL"]
  Tauri --> Core["rustydisk-core\nAnalysis + BLAKE3 Dups + Safe Cleanup + Dev/AI/Gaming"]
  CLI["rustydisk-cli\nHeadless Benchmark & Triage Binary"] --> Core
  Core --> Platform["rustydisk-platform\nNtQueryDirectoryFile + DXGI VRAM + Win32 Registry + Trash"]
  Helper["rustydisk-helper\nAllowlisted Elevated Maintenance"] --> Platform
```

## High-Throughput Scanning Pipeline

1. **Batched Kernel Directory Queries (`ntquery_scan.rs`)**:
   - Opens directory handles with `FILE_LIST_DIRECTORY | SYNCHRONIZE` and calls `NtQueryDirectoryFile` using `FileIdFullDirectoryInformation` (`64 KiB` thread-local buffers).
   - Eliminates millions of per-file `GetCompressedFileSizeW` / `stat` kernel round-trips by extracting `EndOfFile`, `AllocationSize`, `LastWriteTime`, `FileAttributes`, and 64-bit NTFS `FileId` directly from each directory batch.
   - Merges worker-local `HashMap<String, DirectoryStats>` containers at flush/completion via additive entry reduction (`merge_dir_batch`), preventing cross-worker size drops.
   - Skips reparse points/junctions cleanly (`FILE_ATTRIBUTE_REPARSE_POINT`) to avoid infinite directory loops.
2. **Iterative Bottom-Up Aggregation (`analysis.rs`)**:
   - Computes directory subtotals using BFS discovery followed by reverse leaf-to-root summation, keeping stack depth O(1) even on 200+ nested directories.
   - Bounds serialized IPC tree payloads and stores volume growth baselines locally in `%LOCALAPPDATA%\RustyDisk\rustydisk.db` (SQLite).
3. **3-Stage Parallel BLAKE3 Deduplication (`duplicates.rs`)**:
   - Stage 1: Groups files by exact byte length and collapses shared NTFS `FileId` hardlink aliases so hardlinks count accurately as zero reclaimable overhead.
   - Stage 2: Runs multi-threaded `16 KiB` head/middle/tail partial hashing (single read under `32 KiB`).
   - Stage 3: Streams full parallel `BLAKE3` hashes strictly for colliding candidates, enforcing a keeper invariant (`oldest`, `newest`, or `shortestPath`).
4. **DXGI 1.4 GPU & Consumer Telemetry (`hardware.rs`)**:
   - Queries `IDXGIFactory4` -> `IDXGIAdapter3::QueryVideoMemoryInfo` (`DedicatedVideoMemory` & `CurrentUsage`) without external vendor DLL requirements, paired with `sysinfo` Top CPU & Top Memory process consumers and `GetSystemPowerStatus`.

## Dual Windows Distribution Architecture

- **Desktop Installer (`tauri.conf.json`)**: NSIS current-user setup packaging `RustyDisk.exe` with `tauri-plugin-prevent-default` enabled in release builds and optional `rustydisk-helper` for elevated DISM/SFC checks.
- **Microsoft Store (`tauri.microsoftstore.conf.json`)**: Standard AppContainer-compatible user-mode runtime using bundled `offlineInstaller` WebView2 bootstrapper (`allowDowngrades: false`) without requiring admin privileges.
