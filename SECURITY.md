# Security policy

## Supported versions

| Component | Version | Status |
| --- | --- | --- |
| `RustyDisk.exe` (Desktop NSIS) | `1.0.x` | Supported |
| `RustyDisk` (Microsoft Store MSIX config) | `1.0.x` | Supported |
| `rustydisk-cli` and `rustydisk-helper` | `1.0.x` | Supported |

## Security model

RustyDisk accesses local volumes, caches, and Windows Registry metadata. All security and deletion invariants live in `rustydisk-platform` and `rustydisk-core`:

1. Protected path enforcement (`rustydisk_platform::shell::is_path_protected`): Rejects drive roots, Windows OS paths (`C:\Windows`, `Program Files\WindowsApps`, `$Recycle.Bin`, `System Volume Information`, Microsoft Defender directories), `.git`, `.env*`, credential directories, and package lockfiles before any file mutation runs.
2. Reparse and symlink boundaries: Rejects reparse points, junctions, and relative traversal segments during canonicalization and `clear_contents_only` cleanup flows.
3. Reversible default cleanup: Destructive calls default to `SHFileOperationW` (`FOF_ALLOWUNDO`, Recycle Bin). Bypassing the Recycle Bin requires explicit user confirmation.
4. Allowlisted execution only: Privileged commands (`Dism /ScanHealth`, `sfc /verifyonly`, `probe-volume`) and application uninstallers run through strict allowlists and verified backend Registry IDs rather than raw IPC shell strings.
5. Hardlink and shared-blob checks: Duplicate detection separates NTFS `FileId` aliases before totaling reclaimable bytes and keeps at least one survivor per group. AI model cleanup flags shared Ollama manifests before removal.
6. Local operation and strict CSP: Telemetry stays local in memory and SQLite. `tauri.conf.json` enforces `default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`.

## Reporting issues

Report suspected path validation bypasses, privilege escalation flaws, or unintended deletion bugs via GitHub Security Advisories on `mahik504/RustyDisk` so a fix can ship before public disclosure.
