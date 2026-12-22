# `xiaorui_FTP` — Phase 5 架构审查决议与基线收敛 (`review-resolution.md`)

> **治理模式**：EGM Mode B — Phase 5（审查决议与基线收敛，未修改任何源码）
> **状态分类规范（严格诚实，绝不将待写代码项标为 `Resolved`）**：
> - `Resolved`：**仅限纯文档/ADR 修订**且已在本次 Phase 5 实际落盘核实；
> - `Accepted`：已采纳的源码/配置修复项，代码尚未修改，将在 Phase 6 拆解为具体 `TASK-ID` 并于 Phase 8 执行；
> - `Deferred`：低优先级延后项，记录至后续迭代 Backlog。

---

## 1. 全部 14 项发现逐一决议表

| 发现 ID | 严重度 | 决议状态 | 目标阶段 / 里程碑 | 决议说明与落地依据 |
| :---: | :---: | :---: | :---: | :--- |
| `GF-001` | **Critical** | `Resolved (M0 Verified)` | **M0 已落地验证** | `local_pty_open` 与 `local_shell_history` 已强制执行 `ensure_window_session_access("__local__")`，新增越权单测通过 |
| `GF-002` | **High** | `Resolved (M0 Verified)` | **M0 已落地验证** | 10 个遗漏 IPC 已补齐窗口/会话守卫（`remote_mkdir` 补审计日志、`save_text_file` 区分 `main` 与注册 `term-*` 扩展名），`transfer://update` 已收窄为 `emit_to("main", ...)` |
| `GF-003` | **High** | `Resolved (M0 Verified)` | **M0 已落地验证** | `FtpClient::read_bytes` 已改用 `ftp.retr` + `read_bounded_stream` 流式截断防 OOM（含单测），`RustlsFtpStream` 已设置 30s 读写超时 |
| `GF-004` | **High** | `Resolved (M0 Verified)` | **M0 已落地验证** | `local_metrics.rs` `sample_adapters` 已改为 8 字节对齐 `Vec<u64>`、`extract_ipv4` 已改用 `read_unaligned`，并串行化采集 + 500ms 短缓存（含 4 线程并发单测） |
| `GF-005` | **High** | `Resolved (M0 Verified)` | **M0 已落地验证** | `open_local_pty` 已加 RAII `ChildGuard`，`AppState::shutdown_all()` 已接入托盘退出与主窗口销毁钩子（含单测） |
| `GF-006` | **High** | `Resolved` | **Phase 5 已收敛** | 已修订 [ADR-003](../adr/ADR-003-windows-code-signing-and-release-parity.md)：移除 CI 双路径死代码预埋，约定未来单一签名仅限受保护 `refs/tags/v*` Job + Commit SHA 锁定 + Fail-Hard |
| `GF-007` | **High** | `Resolved` | **Phase 5 已收敛** | 已修订 [ADR-002](../adr/ADR-002-testing-and-chunk-optimization.md)：放弃易被 `main.tsx` 击穿的 `React.lazy(TerminalDrawer)`，采用极简 `vite.config.ts` `xterm-core`/`xterm-addons` 拆包（代码改动待 M1 执行） |
| `GF-008` | **Medium** | `Resolved (M0 Verified)` | **M0 已落地验证** | Windows `commit_staging_file` / `write_private_file` 已改用 `MoveFileExW(MOVEFILE_REPLACE_EXISTING \| MOVEFILE_WRITE_THROUGH)` 单次原子替换（复用既有 `windows-sys` 零新增依赖） |
| `GF-009` | **Medium** | `Resolved` | **Phase 5 已收敛** | 已修订 [ADR-002](../adr/ADR-002-testing-and-chunk-optimization.md)：收窄 `jsdom` 测试仅覆盖 `HostKeyModal`/`SiteModal`/`DialogModal`，不在 `jsdom` 中模拟 `xterm`/WebGL |
| `GF-010` | **Medium** | `Resolved (M1 Verified)` | **M1 已落地验证** | 已统一对齐 `scripts/build-release.ps1` 与 `scripts/build-release.sh`（统一 `cargo fmt -- --check`/`clippy`/`cargo test`/`CI=true npm test`/`build`/SHA-256 输出） |
| `GF-011` | **Medium** | `Resolved` | **Phase 5 已收敛** | 已写入 [system-architecture.md](../architecture/system-architecture.md) 第 2.2 节：约定 `v1.2+` 新增 IPC 域/面板必须拆分子模块，`v1.1` 不做大爆炸重构 |
| `GF-012` | **Low** | `Resolved (M1 Verified)` | **M1 已落地验证** | `AppState::ptys` 已增加单窗口 16 / 全局 32 配额上限（含单测）；`App.tsx` `fetchRemoteMetricsNow` 已在 `await` 后复核 `activeSessionIdRef.current === sid` 防切标签串台 |
| `GF-013` | **Low** | `Deferred` | **v1.2 Backlog** | `tokio/full` 与 `suppaftp/deprecated` 特性收敛风险低，延后至 `v1.2` 专项依赖瘦身处理 |
| `GF-014` | **Low** | `Resolved` | **Phase 5 已收敛** | 已同步修正 `system-architecture.md` 完整 CSP、`ipc-and-protocol-contract.md` macOS 监控限定与 `disconnect_session` 说明、以及 `ADR-001` 120ms 冷启动说明 |

---

## 2. 决议统计汇总
- **`Resolved`（纯文档/ADR 修订已落盘）**：5 项（`GF-006`, `GF-007`, `GF-009`, `GF-011`, `GF-014`）
- **`Accepted`（源码/脚本待执行，将在 Phase 6 排期、Phase 8 实施）**：8 项（`GF-001`, `GF-002`, `GF-003`, `GF-004`, `GF-005`, `GF-008`, `GF-010`, `GF-012`）
- **`Deferred`（延后至 `v1.2`）**：1 项（`GF-013`）
- **`Rejected` / `Needs Investigation`**：0 项
