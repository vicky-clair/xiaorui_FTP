# `xiaorui_FTP` — Phase 6 原子任务拆解表 (`task-breakdown.md`)

> **治理模式**：EGM Mode B — Phase 6
> **约束**：每个任务严格触及 **1–3 个关联模块**，具备明确依赖、验收标准与自动化测试要求。

---

## 1. 里程碑 `M0`：安全红线、内存安全与资源生命周期修复（`v1.1` 必选）

| Task ID | 关联项 | 目标模块（≤3） | 依赖 | 任务内容与验收标准 | 必选自动化测试 |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `TASK-001` | `GF-001` (`Critical`) | `src-tauri/src/commands.rs` | 无 | 在 `local_pty_open` 与 `local_shell_history` 强制执行 `state.ensure_window_session_access(&window, "__local__", ...).await?`，阻止远端 SSH `term-*` 窗口越权拉起宿主机 Shell 或读取本地 Shell 历史。 | 新增单测：验证绑定远端会话的 `term-*` 窗口调用 `ensure_window_session_access("__local__")` 返回 `PermissionDenied`，而 `main` 与 `"__local__"` 窗口放行 |
| `TASK-002` | `GF-002` (`High`) | `src-tauri/src/commands.rs`, `src-tauri/src/transfer.rs` | `TASK-001` | 为 `list_sites`、`list_known_hosts`、`list_sessions`、`list_transfers`、`cancel_transfer`、`clear_finished_transfers` 添加 `ensure_main_window`；为 `remote_list_dir`、`remote_mkdir`（补 `audit.record`）、`remote_server_metrics` 添加 `ensure_window_session_access`；收紧 `save_text_file` 窗口/扩展名策略；将 `transfer://update` 改为 `app.emit_to("main", ...)`。 | 核验 `StandaloneTerminalApp` 仅调用其授权 IPC（不破坏独立终端拖放上传/日志导出）；`cargo clippy` & `cargo test` 全绿 |
| `TASK-003` | `GF-003` (`High`) | `src-tauri/src/protocols/ftp.rs` | 无 | 将 `FtpClient::read_bytes` 从 `retr_as_buffer` 改为 `ftp.retr` 流式 `Read::take((max_bytes as u64) + 1)`，超限立即返回 `InvalidInput` 杜绝 OOM；为 `RustlsFtpStream` 底层 TCP socket 设置明确读写超时（如 30s）。 | 新增 `ftp.rs` 边界单测验证受限流式读取在超 `max_bytes` 时立即中止且不分配超限缓冲区 |
| `TASK-004` | `GF-004` (`High`) | `src-tauri/src/local_metrics.rs` | 无 | `sample_adapters` 改用 8 字节对齐 `Vec<u64>`（消除 `&*IP_ADAPTER_ADDRESSES_LH` 未对齐 UB）；`extract_ipv4` 改用 `std::ptr::read_unaligned`；在 `LocalMetricsCollector` 中串行化采集并增加短 TTL（如 500ms）缓存，消除手动刷新与 6s 轮询并发竞态。 | 新增并发调用与短 TTL 缓存单测，验证连续并发 `collect()` 不触发 `0 B/s` 竞态且 Windows 原生单测通过 |
| `TASK-005` | `GF-005` (`High`) | `src-tauri/src/local_pty.rs`, `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs` | `TASK-001` | `open_local_pty` 用 RAII `ChildGuard` 托管 `child` 防止 `try_clone_reader`/`take_writer` 失败泄漏子进程；在 `AppState` 新增 `shutdown_all()` 关闭全部活跃 PTY 与 SSH 隧道，并在 `lib.rs` 托盘 `"quit"` 与非最小化关闭 `main` 时调用。 | 新增单测验证 `AppState::shutdown_all()` 可完整回收所有 PTY 与隧道 |
| `TASK-006` | `GF-008` (`Medium`) | `src-tauri/src/security.rs`, `src-tauri/Cargo.toml` | 无 | Windows 下 `commit_staging_file` 与 `write_private_file` 改用 `windows_sys::Win32::Storage::FileSystem::MoveFileExW(MOVEFILE_REPLACE_EXISTING \| MOVEFILE_WRITE_THROUGH)` 实现单次原子替换（消除 `remove_file` + `rename` 数据丢失与 TOCTOU 窗口）。 | 复跑并扩展 `security.rs` 原子写入/覆盖已存在文件单测，验证 Windows 原子覆盖与符号链接拒绝 |

---

## 2. 里程碑 `M1`：质量测试、拆包、脚本对齐与文档收敛（`v1.1` 收口）

| Task ID | 关联项 | 目标模块（≤3） | 依赖 | 任务内容与验收标准 | 必选自动化测试 |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `TASK-007` | `FEAT-018`, `REQ-NFR-003` | `src-tauri/src/protocols/ftp.rs` | `TASK-003` | 抽离 FTP 路径拼装与目录列表解析/过滤纯函数，补齐 Unix/DOS LIST 解析、软链接标识、非法穿越名过滤与递归删除保护单元测试（零新增 crate）。 | `cargo test` 中 `protocols::ftp::tests` 全部通过 |
| `TASK-008` | `FEAT-019`, `GF-009` | `package.json`, `vite.config.ts`, `src/components/*.test.tsx` | 无 | 引入 devDependencies `@testing-library/react`、`@testing-library/jest-dom`、`jsdom`（零生产包变化），为纯 DOM 安全门禁组件 `HostKeyModal`、`SiteModal`、`DialogModal` 补充自动化渲染与交互单测（不模拟 `xterm`/WebGL）。 | `npm test`（`CI=true`）与 `tsc --noEmit` 全绿 |
| `TASK-009` | `FEAT-020`, `GF-007` | `vite.config.ts` | 无 | 将 `manualChunks.xterm` 拆分为 `xterm-core`（`@xterm/xterm`）与 `xterm-addons`（4 个插件），消除 Vite >500 kB 构建告警（零运行时复杂度）。 | `npm run build` 零 chunk 体积警告 |
| `TASK-010` | `GF-012` (`Low`) | `src-tauri/src/commands.rs`, `src/App.tsx` | `TASK-002` | 为 `AppState::ptys` 增加每窗口 16 / 全局 32 活跃 PTY 上限；在 `App.tsx` 的 `fetchRemoteMetricsNow` 回调写入前复核 `activeSessionIdRef.current === sid`，杜绝切标签串台覆盖。 | 新增 PTY 上限单测 + `tsc --noEmit` & `npm run build` 通过 |
| `TASK-011` | `FEAT-017`, `GF-010` | `scripts/build-release.ps1`, `scripts/build-release.sh` | 无 | 统一两端发布脚本门禁顺序：`cargo fmt -- --check` → `cargo clippy --all-targets -- -D warnings` → `cargo test` → `npm test` → `npm run build` → `npx tauri build` → 输出文件体积与 SHA-256。 | 检查脚本语法（`bash -n` / PowerShell AST 校验）无误 |
| `TASK-012` | `FEAT-016`, `DRIFT-01..03` | `README.md`, `docs/DEVELOPMENT_PLAN.md`, `docs/security/THREAT_MODEL.md` | `TASK-007`, `TASK-008` | 同步更新历史文档中的模块树、62 个 IPC 清单、双 Capability 说明、零子进程本机监控安全声明与最新实测单测数，消除所有文档漂移。 | 人工核对 3 份文档与实际代码 100% 一致 |

---

## 3. 隔离的未批准可选任务（`M2` / `v1.2+` — 严禁在 `M0`/`M1` 擅自执行）

| Task ID | 关联项 | 说明 | 前置条件 |
| :--- | :--- | :--- | :--- |
| `TASK-OPT-001` | `FEAT-021`, `ADR-003` | 在 `.github/workflows/` 新增受保护 `refs/tags/v*` 单一代码签名 Job（Action 锁 SHA + Fail-Hard） | 用户明确选定 SignPath.io 或 Azure Trusted Signing 并完成账号审批 |
| `TASK-OPT-002` | `GF-013` | 收窄 `src-tauri/Cargo.toml` 中 `tokio` 特性集并核实 `suppaftp/deprecated` | 另行审批 |
| `TASK-OPT-003` | `FEAT-023` | 跨协议大文件断点续传与 `TransferManager` 令牌桶带宽限速（QoS） | `v1.2` 专项 ADR 审批 |
| `TASK-OPT-004` | `FEAT-024` | 本地/远程目录差异对比增量同步与 Ed25519 验签自动更新 | `v1.2+` 专项 ADR 审批 |
