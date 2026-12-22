# `src-tauri/` — Rust Core Backend & Tauri v2 Configuration Contract

## 1. Purpose & Responsibility
Provides the native x64 desktop runtime, system tray, window/capability isolation, OS keyring credential management, multi-protocol file transfer engine, local/remote PTY management, SSH port forwarding, and zero-subprocess native local system monitoring.

## 2. Top-Level Configuration & Security Files
| File | Role |
| :--- | :--- |
| `Cargo.toml` / `Cargo.lock` | Rust crate manifest (pure Rust `russh` + `rustls`, zero OpenSSL; `profile.release` with `lto = true`, `opt-level = "s"`, `strip = true`) |
| `deny.toml` | `cargo-deny` supply-chain policy: allowed OSI licenses, deny wildcards, crates.io-only registry |
| `tauri.conf.json` | App identifier (`com.xiaorui.ftp`), strict CSP, PE bundle metadata (`publisher`, `copyright`), NSIS `installMode: "both"` & MSI/macOS/Linux targets |
| `capabilities/default.json` | Minimal capability for `main` window (`core:default`, `dialog:allow-open`, `dialog:allow-save`) |
| `capabilities/terminal.json` | Minimal capability for `term-*` detached terminal windows |
| `build.rs` | `tauri_build::build()` Windows manifest/icon/resource generator |

## 3. Source Module Map (`src-tauri/src/`)
| Module | Responsibility | Unit Tests |
| :--- | :--- | :---: |
| `main.rs` | Windows subsystem release entrypoint calling `xiaorui_ftp_lib::run()` | 0 |
| `lib.rs` | Tauri `Builder`, `AppState` init, system tray, close-to-tray & terminal-window cleanup hooks, 62 IPC handler registrations | 0 |
| `commands.rs` | All 62 Tauri IPC commands, `AppState`, window/session ownership checks, PTY rate limiting (1 MB/s) & quotas (16/32), `shutdown_all()`, recursive upload planner | 5 |
| `models.rs` | Domain models (`SiteConfig`, `SiteInput`/`SiteSecrets` with `zeroize` + redacted `Debug`, `ServerMetrics`, `TransferTask`), path normalization, URI parser | 4 |
| `error.rs` | Structured `AppError` enum serialized to frontend (including `HOST_KEY_UNKNOWN::` / `HOST_KEY_MISMATCH::`) | 0 |
| `security.rs` | Path control-char/CRLF rejection, Windows reserved device name & ADS defense, `.part` atomic download commit, critical-path local delete blocker, Unix `0o600` atomic writes | 4 |
| `audit.rs` | Sanitized JSONL local audit logger (`audit.log.jsonl`, 2 MB rotation, newline injection prevention) | 1 |
| `storage.rs` | `sites.json` persistence + strict OS Keyring (`com.xiaorui.ftp`) read/write/delete with `zeroize` | 1 |
| `known_hosts.rs` | `known_hosts.json` explicit-trust host key store with Fail Secure corruption refusal | 1 |
| `local_fs.rs` | Cross-platform local directory listing, drive enumeration, safe mkdir/rename/delete | 1 |
| `local_metrics.rs` | Zero-subprocess native local monitoring (Windows Win32 `kernel32`/`iphlpapi`/`advapi32`; Linux `/proc` + `libc::statvfs`; macOS fallback) | 3 |
| `local_pty.rs` | Whitelist-only local PTY (`portable-pty`), Windows Terminal `settings.json` JSONC parser, local shell history reader with secret filtering | 3 |
| `ssh_config.rs` | `~/.ssh/config` parser (`Host *`, `IdentityFile` expansion, `ProxyJump`) | 1 |
| `ssh_keys.rs` | `~/.ssh` scanner & native Ed25519 keypair generator (`zeroize`, no overwrite, Unix `0o600`) | 1 |
| `transfer.rs` | Semaphore-bounded (3 concurrent) transfer queue with progress throttling and per-task / per-session cancellation | 1 |
| `protocols/` | Unified `RemoteFs` trait & 4 protocol adapters (see [src/protocols/README.md](./src/protocols/README.md)) | 10 |

## 4. Non-Negotiable Security & Stability Invariants
- **Stable Identity**: `com.xiaorui.ftp` (bundle ID & Keyring service name) must never change to preserve user data across upgrades.
- **No Plaintext Secrets on Disk**: Credentials never fall back to plaintext files if OS Keyring is unavailable.
- **Zero Background Shell Spawning on Windows/Linux**: Local monitoring must use native read-only OS APIs only (`local_metrics.rs`), never hidden `powershell.exe` or `cmd.exe`.
