# `xiaorui_FTP` — Phase 3 IPC 与协议接口契约 (`ipc-and-protocol-contract.md`)

> **治理模式**：EGM Mode B — Phase 3
> **核实来源**：`src-tauri/src/lib.rs`、`src-tauri/src/commands.rs`、`src/api/tauri.ts`、`src-tauri/src/protocols/mod.rs`

---

## 1. Tauri IPC 命令全景契约（共 62 个命令）

| 分组 | 命令清单 | 数量 | 窗口访问策略 |
| :--- | :--- | :---: | :--- |
| **站点与凭据** | `list_sites`, `save_site`, `delete_site`, `export_sites_to_file`, `import_sites_from_file`, `check_ssh_agent_status`, `list_known_hosts`, `remove_known_host`, `trust_known_host` | 9 | 写删/导入导出限 `main` 窗口（`ensure_main_window`） |
| **审计与偏好** | `list_audit_logs`, `export_audit_logs`, `get_app_settings`, `set_minimize_to_tray`, `focus_main_window`, `save_text_file` | 6 | 审计导出/偏好修改限 `main`；`save_text_file` 限制扩展名白名单与 10 MB 上限 |
| **SSH 密钥与配置** | `list_ssh_keys`, `generate_ssh_key`, `deploy_ssh_public_key`, `discover_ssh_config_hosts`, `import_ssh_config_hosts` | 5 | 限 `main` 窗口；绝不返回私钥明文 |
| **会话生命周期** | `connect_saved_site`, `connect_adhoc`, `quick_connect_uri`, `disconnect_session`, `list_sessions` | 5 | `disconnect_session` 强制 `ensure_main_window`，同步取消关联传输、停止关联 SSH 端口转发隧道并关闭绑定 PTY 与独立终端窗口 |
| **远程文件系统** | `remote_list_dir`, `remote_mkdir`, `remote_delete`, `remote_rename`, `remote_chmod`, `remote_read_text`, `remote_write_text` | 7 | 高危写删限 `main` 窗口并记入审计日志；`remote_list_dir` / `remote_mkdir` 强制 `ensure_window_session_access` 且 `remote_mkdir` 记入审计日志；路径禁止控制字符 |
| **本地文件系统** | `local_home_dir`, `local_list_roots`, `local_list_dir`, `local_mkdir`, `local_delete`, `local_rename` | 6 | 写删限 `main` 窗口；`local_delete` 拦截根目录/主目录/系统目录 |
| **并发传输队列** | `enqueue_upload`, `enqueue_upload_paths`, `enqueue_download`, `list_transfers`, `cancel_transfer`, `clear_finished_transfers` | 6 | 上传按窗口会话授权（允许独立终端拖放上传）；下载限 `main` 且强制 `.part` 原子提交 |
| **监控与隧道** | `remote_server_metrics`, `local_server_metrics`, `ssh_tunnel_start`, `ssh_tunnel_list`, `ssh_tunnel_stop` | 5 | 隧道强制绑定 `127.0.0.1` 并校验窗口会话归属；Windows/Linux 本机监控零子进程（macOS 暂保留 `sh` 兼容回退，见 ADR-001） |
| **终端与剪贴板** | `list_local_shells`, `get_local_terminal_defaults`, `local_shell_history`, `remote_shell_history`, `local_pty_open`, `ssh_pty_open`, `ssh_pty_write`, `ssh_pty_resize`, `ssh_pty_close`, `open_terminal_window`, `open_local_terminal_window`, `clipboard_read_text`, `clipboard_write_text` | 13 | 严格按 `owner_window` 与 `session_id` 隔离 PTY 读写/关闭；PTY 输出限流 1 MB/s |

*(注：经 `src-tauri/src/lib.rs` `generate_handler![]` 逐行核实，`9 + 6 + 5 + 5 + 7 + 6 + 6 + 5 + 13 = 62` 个已注册 IPC 命令，与 `src/api/tauri.ts` 1:1 对齐。)*

---

## 2. 后端 → 前端事件通道契约

| 事件名 | 载荷类型 | 推送机制与安全约束 |
| :--- | :--- | :--- |
| `transfer://update` | `TransferTask` | 传输进度节流推送，状态变更（Completed/Failed/Cancelled）即时推送 |
| `pty://data` | `PtyDataEvent` (`terminalId`, `dataB64`) | Base64 编码原始字节流（避免 UTF-8 跨包截断），单片 ≤16 KB，限流 1 MB/s |
| `pty://exit` | `PtyExitEvent` (`terminalId`) | PTY 通道或本地子进程退出时推送，驱动前端清理终端标签态 |

---

## 3. `RemoteFs` 协议适配契约

所有远程协议适配器均实现 `src-tauri/src/protocols/mod.rs` 中的 `#[async_trait] pub trait RemoteFs: Send + Sync`：
- **必选实现**：`list_dir`, `mkdir`, `remove`, `rename`, `read_bytes`, `write_bytes`, `download_file`, `upload_file`；
- **可选能力（默认返回 `AppError::Unsupported`）**：`chmod`（SFTP/FTP）、`exec_shell` / `server_metrics` / `open_pty` / `deploy_public_key` / `read_shell_history` / `start_local_forward`（仅 SFTP/SSH）。
