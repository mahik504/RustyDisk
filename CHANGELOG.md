# Changelog — RustyDisk

## [1.0.0] — Initial Clean-Room Release

### Architecture & Engine
- Clean-room MIT / Apache-2.0 Cargo workspace (`rustydisk-platform`, `rustydisk-core`, `rustydisk-cli`, `rustydisk-privileged`, and `rustydisk` desktop shell).
- Implemented multi-threaded `NtQueryDirectoryFile` (`FileIdFullDirectoryInformation`) `64 KiB` batched directory traversal, iterative non-recursive bottom-up directory roll-up, and SQLite `%LOCALAPPDATA%\RustyDisk\rustydisk.db` snapshot & cleanup audit history.
- Accelerated Developer Vault, AI Models & Agents, Gaming Hub, and Deep Cleanup scanning with `fast_dir_stats` batched kernel enumeration + Rayon rule parallelism.
- Implemented 3-stage parallel BLAKE3 exact duplicate hunter with `FileId` hardlink alias tracking and minimum keeper guarantees.
- Added DXGI 1.4 `IDXGIAdapter3` dedicated/shared VRAM accounting, Top CPU & Top Memory consumer process lists, power telemetry, and Win32 Registry App/Startup/Tuning/Maintenance controls.

### Frontend & Packaging
- Built custom **Ferrous Liquid** UI with React 19, TypeScript strict mode, Tailwind CSS 4, `shadcn`/Radix primitives, GSAP (`useGSAP`), virtualized trees/tables (`@tanstack/react-virtual`), squarified interactive Treemap, SVG Telemetry waveforms, 4 color themes, and 1 scoped `@react-three/fiber` Liquid Aperture centerpiece.
- Configured dual Windows packaging for desktop NSIS setup (`tauri.conf.json`) and Microsoft Store MSIX readiness (`tauri.microsoftstore.conf.json`) with custom generated desktop/Store PNG/ICO/BMP assets.
