# Changelog

## [1.0.0]

Initial public release of RustyDisk.

### Rust backend and CLI

- Organized Cargo workspace into `rustydisk-core`, `rustydisk-platform`, `rustydisk-cli`, `rustydisk-privileged`, and the Tauri 2 host binary (`src-tauri`).
- Added batched `NtQueryDirectoryFile` (`FileIdFullDirectoryInformation`, `64 KiB` buffers) directory scanning, iterative BFS/bottom-up size rollups, and local SQLite snapshot history in `%LOCALAPPDATA%\RustyDisk\rustydisk.db`.
- Added parallel `fast_dir_stats` kernel enumeration across Developer Vault, AI Models & Agents, Gaming Hub, and Deep Cleanup workflows.
- Added 3-stage `BLAKE3` deduplication (size bucketing, `FileId` hardlink alias tracking, partial stride hashing, full streaming hash, and keeper protection).
- Added DXGI 1.4 `IDXGIAdapter3` dedicated/shared VRAM monitoring, CPU/RAM/network/power metrics, top CPU/memory consumer tables, and Win32 Registry App/Startup/Tuning/Maintenance controls.
- Enforced protected path checks and Recycle Bin (`SHFileOperationW`) default staging in Rust.

### Frontend and Windows packaging

- Built desktop shell and 13 workspaces using React 19, strict TypeScript, Tailwind CSS 4, `shadcn/ui` components, `Lenis` smooth scrolling, pointer-reactive CSS `GlassLighting`, `@tanstack/react-virtual` lists, squarified SVG treemap, and one scoped `@react-three/fiber` optical platter scene.
- Added NSIS setup packaging (`src-tauri/tauri.conf.json`), Microsoft Store WebView2 `offlineInstaller` configuration (`src-tauri/tauri.microsoftstore.conf.json`), and monochrome app/Store/NSIS icon generation (`scripts/generate-icons.mjs`).
