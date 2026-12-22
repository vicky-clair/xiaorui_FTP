# `scripts/` — Release Build Scripts Contract

## 1. Purpose & Responsibility
Provides reproducible local one-command test and Tauri v2 x64 release installer build scripts for Windows and Unix platforms.

## 2. Script Inventory
| Script | Target Platform(s) | Steps Executed | Parity Status |
| :--- | :--- | :--- | :--- |
| `build-release.ps1` | Windows x64 (`x86_64-pc-windows-msvc`) | 1. `cargo fmt -- --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`<br>2. `CI=true npm test` (with `$env:CI` restore) & `npm run build`<br>3. `npx tauri build --target x86_64-pc-windows-msvc` (NSIS + MSI)<br>4. Prints file sizes & SHA-256 hashes | Aligned with `build-release.sh` & CI |
| `build-release.sh` | macOS x64 (`x86_64-apple-darwin`), Linux x64 (`x86_64-unknown-linux-gnu`) | 1. `cargo fmt -- --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`<br>2. `CI=true npm test` & `npm run build`<br>3. `npx tauri build --target <target>`<br>4. Prints file sizes & SHA-256 hashes | Aligned with `build-release.ps1` & CI |
