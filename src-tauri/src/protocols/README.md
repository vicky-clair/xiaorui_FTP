# `src-tauri/src/protocols/` — Remote Storage Protocol Adapters Contract

## 1. Purpose & Responsibility
Abstracts all supported remote storage and shell protocols behind a single asynchronous `RemoteFs` trait (`mod.rs`), keeping `commands.rs` and `transfer.rs` protocol-agnostic.

## 2. Module Inventory
| File | Protocol(s) | Core Capabilities | Unit Tests |
| :--- | :--- | :--- | :---: |
| `mod.rs` | Factory + Trait | `RemoteFs` trait, `PtyHandle`, `TunnelRuntimeHandle`, `connect_protocol()` dispatcher | 0 |
| `sftp.rs` | SFTP / SSH (`russh` + `russh-sftp`) | Password / PrivateKey / Agent (OpenSSH pipe, safe `connect_safe_pageant()`, `SSH_AUTH_SOCK`), `ProxyJump`, strict Host Key check, `lstat`-verified delete, streaming upload/download (`.part`), CHMOD, interactive PTY, local port-forward (`127.0.0.1`), pure-SFTP `authorized_keys` deploy, remote shell history, remote Linux/Windows server metrics | 3 |
| `ftp.rs` | FTP / FTPS Explicit & Implicit (`suppaftp` + `rustls`) | TLS 1.2/1.3, EPSV/PASV fallback, CRLF control-channel injection guard, iterative recursive directory delete (with `parse_ftp_list_entries` unsafe-name filtering), CHMOD, bounded streaming `read_bytes` (`retr_as_stream` + `abort`), 30s socket timeouts, `.part` atomic download | 2 |
| `s3.rs` | S3-compatible (`reqwest` + AWS SigV4) | AWS/OSS/COS/MinIO/R2 support, STS token, path-style toggle, 64 KB streaming upload, paginated list & recursive delete, `.part` atomic download, `zeroize` secret cleanup | 2 |
| `webdav.rs` | WebDAV / HTTPS (`reqwest` + `quick-xml`) | RFC 4918 PROPFIND XML parsing, Basic / Bearer Token / Anonymous auth, UTF-8/percent-encoded Chinese path handling, streaming transfer, `.part` atomic download, `zeroize` cleanup | 3 |

## 3. Trait Contract Rules
- Every network connect/handshake path enforces explicit timeouts.
- Every download writes to a sibling `.part` temporary file and commits atomically on completion (cleaning up on cancel/error).
- Protocol-specific operations (`chmod`, `exec_shell`, `server_metrics`, `open_pty`, `deploy_public_key`, `read_shell_history`, `start_local_forward`) return `AppError::Unsupported` by default on protocols that do not support them.
- **Test Status**: `ftp.rs` now includes unit tests covering `read_bounded_stream` OOM protection and `parse_ftp_list_entries` Unix/DOS/symlink parsing and unsafe-name filtering.
