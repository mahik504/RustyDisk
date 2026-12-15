# Contributing to RustyDisk

We welcome pull requests focused on Win32/NTFS scanning speed, hardware sensor accuracy, accessibility, and cleanup safety tests.

## Local Setup

Prerequisites on Windows 10/11:
- **Rust** `1.85+` (`stable-x86_64-pc-windows-msvc`)
- **Node.js** `22+` and **pnpm** `10+`
- **Microsoft C++ Build Tools** (Desktop development with C++ + Windows 11 SDK) & WebView2 Runtime

```powershell
pnpm install
pnpm check:safety
pnpm typecheck
pnpm test
Set-Location src-tauri
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Non-Negotiable Engineering Rules

1. **Safety belongs in Rust**: Destructive actions must enforce path validation in `rustydisk-platform` / `rustydisk-core`, not only UI modals.
2. **Zero fake metrics**: Unsupported sensors must report `"Not supported"` / `null`, never fabricated values.
3. **No unmeasured performance claims**: Document reproducible command invocations and hardware context for scanning speedups.
4. **Tests use temp fixtures only**: Never mutate host registry hives or user profile files inside automated test suites.
5. **Clean-room IP**: Contributors certify submissions are original or compatible with `MIT OR Apache-2.0`.
