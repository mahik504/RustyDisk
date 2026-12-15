# Microsoft Store & Windows Desktop Packaging Guide

RustyDisk supports **two clean Windows distribution pipelines** from the same Rust core and React 19 UI:

## 1. Windows Desktop Installer (`NSIS`)

- **Configuration:** [`src-tauri/tauri.conf.json`](../src-tauri/tauri.conf.json)
- **Command:** `pnpm tauri:build` (or `pnpm tauri build --no-sign` for local unsigned testing)
- **WebView2 Strategy:** `downloadBootstrapper` (`currentUser` NSIS install mode with custom header/sidebar BMP artwork in `src-tauri/icons/nsis/`)
- **Optional Elevated Helper:** `rustydisk-helper.exe` (`crates/rustydisk-privileged`) supports strictly allowlisted Administrator checks (`probe-volume`, `maint.dism_health`, `maint.sfc_verify`).

## 2. Microsoft Store Package Readiness (`MSIX`)

- **Configuration:** [`src-tauri/tauri.microsoftstore.conf.json`](../src-tauri/tauri.microsoftstore.conf.json)
- **WebView2 Strategy:** `offlineInstaller` (`allowDowngrades: false`), eliminating runtime network downloads during Windows App Certification Kit (`WACK`) validation.
- **Required Store Tiles Generated (`src-tauri/icons/store/`):**
  - `StoreLogo.png` (`50x50`)
  - `Square44x44Logo.png` (`44x44`)
  - `Square71x71Logo.png` (`71x71`)
  - `Square150x150Logo.png` (`150x150`)
  - `Square310x310Logo.png` (`310x310`)
  - `Wide310x150Logo.png` (`310x150`)
- **Non-Elevated Mode Guarantee:** Under Store AppContainer restrictions, raw `\\.\X:` volume handle probes cleanly return `AccessDenied` / status fallback and execute read-only drive & workspace analysis via batched Win32 `NtQueryDirectoryFile` without UAC prompts.
- **Strict Permission Capabilities (`src-tauri/capabilities/default.json`):**
  - Only minimal window controls (`close`, `minimize`, `toggle-maximize`, `start-dragging`), folder picker (`dialog:allow-open`), read-only OS info (`os:allow-platform`, `os:allow-locale`), and allowlisted HTTPS external links (`github.com/rustydisk/*`, `rustydisk.dev/*`).

## Packaging & Certification Checklist

1. Build `RustyDisk.exe` cleanly via `pnpm tauri build --config src-tauri/tauri.microsoftstore.conf.json --no-bundle`.
2. Wrap the release executable + `src-tauri/icons/store/` PNG assets into a signed `.msix` using Microsoft Partner Center / `MakeAppx.exe` + EV/Trusted Signing certificate matching Store Publisher identity.
3. Run the local **Windows App Certification Kit (WACK)** before Partner Center upload.
