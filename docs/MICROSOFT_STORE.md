# Windows desktop and Microsoft Store packaging

RustyDisk includes two Windows packaging configurations built from the same Rust core and frontend bundle.

## 1. Desktop setup installer (NSIS)

- Config: [src-tauri/tauri.conf.json](../src-tauri/tauri.conf.json)
- Build command: `pnpm tauri:build` (or `pnpm tauri build --no-sign` for unsigned local verification)
- WebView2 mode: `downloadBootstrapper` installing per current user with custom header and sidebar bitmaps under `src-tauri/icons/nsis/`.
- Optional elevation: `rustydisk-helper.exe` (`crates/rustydisk-privileged`) exposes strictly allowlisted Administrator maintenance commands (`probe-volume`, `maint.dism_health`, `maint.sfc_verify`).

## 2. Microsoft Store MSIX configuration

- Config: [src-tauri/tauri.microsoftstore.conf.json](../src-tauri/tauri.microsoftstore.conf.json)
- WebView2 mode: `offlineInstaller` with `allowDowngrades: false` so Store AppContainer installs do not depend on runtime network bootstrappers.
- Store visual tiles generated under `src-tauri/icons/store/`:
  - `StoreLogo.png` (50x50)
  - `Square44x44Logo.png` (44x44)
  - `Square71x71Logo.png` (71x71)
  - `Square150x150Logo.png` (150x150)
  - `Square310x310Logo.png` (310x310)
  - `Wide310x150Logo.png` (310x150)
- User-mode compatibility: Under AppContainer isolation, raw volume device probes handle `AccessDenied` cleanly and fall back to standard read-only `NtQueryDirectoryFile` directory scans without UAC prompts.
- Capabilities ([src-tauri/capabilities/default.json](../src-tauri/capabilities/default.json)): Restricts window actions, folder picker dialogs, read-only platform queries, and external links to `https://github.com/mahik504/*`.

## Submission checklist

1. Verify `pnpm tauri build --config src-tauri/tauri.microsoftstore.conf.json --no-bundle`.
2. Package the release binary and `src-tauri/icons/store/` PNG assets into a signed `.msix` matching your Partner Center publisher certificate.
3. Run the Windows App Certification Kit (`WACK`) locally before submitting to Partner Center.
