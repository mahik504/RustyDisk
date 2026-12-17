# Architecture

RustyDisk pairs a clean-room Cargo workspace with a React 19 + Tauri 2 desktop UI.

## Crate boundaries

```mermaid
flowchart LR
  UI["React 19 + shadcn/ui + Tailwind 4\n(TS Strict + Zustand + 1 R3F Canvas)"] -->|Tauri 2 IPC| Tauri["src-tauri (RustyDisk.exe)\nCommands, Tray, CSP, ACL"]
  Tauri --> Core["rustydisk-core\nAnalysis, BLAKE3 Dups, Cleanup, Dev/AI/Gaming"]
  CLI["rustydisk-cli\nHeadless Benchmark & Triage Binary"] --> Core
  Core --> Platform["rustydisk-platform\nNtQueryDirectoryFile, DXGI VRAM, Registry, Recycle Bin"]
  Helper["rustydisk-helper\nAllowlisted Elevated Maintenance"] --> Platform
```

## Scanning and deduplication pipeline

1. Batched kernel directory enumeration (`ntquery_scan.rs`):
   Opens directory handles with `FILE_LIST_DIRECTORY | SYNCHRONIZE` and reads `FileIdFullDirectoryInformation` into `64 KiB` thread-local buffers. Extracting `EndOfFile`, `AllocationSize`, `LastWriteTime`, `FileAttributes`, and 64-bit NTFS `FileId` directly from each batch avoids per-file `GetCompressedFileSizeW` kernel calls. Worker-local maps merge additively via `merge_dir_batch`, and reparse points/junctions (`FILE_ATTRIBUTE_REPARSE_POINT`) are skipped by default to avoid cycles.
2. Iterative bottom-up tree rollup (`analysis.rs`):
   Aggregates subdirectory metrics with BFS discovery and reverse leaf-to-root summation so recursion depth stays flat across deep trees. Serialized IPC trees are bounded cleanly while volume baselines log to `%LOCALAPPDATA%\RustyDisk\rustydisk.db` in SQLite WAL mode.
3. Three-stage parallel deduplication (`duplicates.rs`):
   Stage 1 groups files by exact byte length and collapses shared NTFS `FileId` links so hardlink aliases do not inflate reclaimable space. Stage 2 hashes three `16 KiB` head/middle/tail windows (or single read below `32 KiB`). Stage 3 streams full parallel `BLAKE3` digests only for partial-hash matches, preserving one keeper per group (`oldest`, `newest`, or `shortestPath`).
4. Hardware and registry telemetry (`hardware.rs`, `registry_catalog.rs`):
   Reads dedicated and shared GPU memory through `IDXGIFactory4` and `IDXGIAdapter3::QueryVideoMemoryInfo`, combines CPU/RAM/network counters with `sysinfo` top consumer processes and `GetSystemPowerStatus`, and looks up Win32 `Uninstall`, `Run`, and `StartupApproved` keys strictly by backend Registry ID.

## Windows packaging targets

- Desktop NSIS installer ([src-tauri/tauri.conf.json](../src-tauri/tauri.conf.json)): Current-user NSIS setup using WebView2 `downloadBootstrapper` and `rustydisk-helper.exe` for explicit elevated maintenance actions.
- Microsoft Store AppContainer readiness ([src-tauri/tauri.microsoftstore.conf.json](../src-tauri/tauri.microsoftstore.conf.json)): Configures WebView2 `offlineInstaller` (`allowDowngrades: false`) and standard user-mode NTFS reads without UAC prompts.
