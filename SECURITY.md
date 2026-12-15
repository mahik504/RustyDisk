# Security Policy — RustyDisk

## Supported Releases

| Component | Target Version | Support Status |
| --- | --- | --- |
| `RustyDisk.exe` (Desktop NSIS) | `1.0.x` | Active |
| `RustyDisk` (Microsoft Store MSIX) | `1.0.x` | Active |
| `rustydisk-cli` / `rustydisk-helper` | `1.0.x` | Active |

## Threat Model & Hard Boundaries

RustyDisk inspects real local filesystems and performs user-initiated trash/cleanup actions. Security and data safety are enforced in the Rust backend (`rustydisk-platform` & `rustydisk-core`), never solely in React dialogs:

1. **Protected Path Guard (`rustydisk_platform::shell::is_path_protected`)**: Refuses deletion targeting drive roots, critical Windows directories (`C:\Windows`, `Program Files\WindowsApps`, `$Recycle.Bin`, `System Volume Information`, `Microsoft Defender`), repository control folders (`.git`), environment secret files (`.env*`), SSH/GPG/AWS credential stores, and package lockfiles.
2. **Trash-First Destruction Model**: Cleanups default to `SHFileOperationW` (`FOF_ALLOWUNDO`, Windows Recycle Bin). Bypassing Recycle Bin requires explicit opt-in confirmation.
3. **No Arbitrary Shell Execution Across IPC**: All privileged diagnostics (`Dism /ScanHealth`, `sfc /verifyonly`) and Registry uninstall launches are validated strictly by backend allowlist / Registry ID (`launch_app_uninstaller_cmd`), never accepting user-supplied shell strings over Tauri IPC.
4. **Hardlink & Shared-Blob Accounting**:
   - Duplicate scans deduplicate NTFS `FileId` aliases before computing reclaimable byte counts and enforce a minimum surviving keeper invariant (`recommendedKeep`).
   - AI model storage warns when Ollama blobs share manifest references so dependent models are never corrupted.
5. **Local-Only Telemetry & Strict CSP**: No crash telemetry, analytics endpoints, or remote update servers are contacted automatically. `tauri.conf.json` enforces `default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`.

## Reporting Vulnerabilities

Please report suspected path-traversal bypasses, privilege-escalation flaws, or accidental deletion vectors privately via GitHub Security Advisories or repository maintainers rather than filing public exploit details before a patch is released.
