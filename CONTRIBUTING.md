# Contributing to RustyDisk

Contributions focusing on Win32 and NTFS traversal performance, hardware sensor correctness, UI accessibility, and deletion safety tests are welcome.

## Local development on Windows

Requirements:

- Rust `1.85+` (`stable-x86_64-pc-windows-msvc`)
- Node.js `22+` and `pnpm` `10+`
- Visual Studio C++ Build Tools (Desktop development with C++ and Windows 11 SDK) plus WebView2 Runtime

Verification commands:

```powershell
pnpm install
pnpm check
```

Individual Rust checks inside `src-tauri`:

```powershell
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Project guidelines

1. Keep destructive checks in Rust. File deletions and uninstaller invocations must validate targets in `rustydisk-platform` and `rustydisk-core`, not just in frontend dialogs.
2. Do not fabricate metrics. Hardware or OS values that cannot be queried must return `Not supported` or `null`.
3. Include measurement context for optimization PRs. Document commands, hardware details, sample counts, and memory trade-offs alongside speed changes.
4. Keep automated tests isolated. Create temporary directories for disk or duplicate tests rather than touching real user profiles or host registry keys.
5. Certify license compatibility. Submissions must be original work licensed under `MIT OR Apache-2.0`.
