# `xiaorui_FTP` — Phase 13 下一版本需求规划 (`next-version-requirements.md`)

> **治理模式**：EGM Mode B — Phase 13（下一版本迭代规划）
> **输入来源**：[code-quality-report.md](../audits/code-quality-report.md)（Phase 10）· [known-issues.md](../qa/known-issues.md)（Phase 9）· [architecture-drift-report.md](../audits/architecture-drift-report.md)（Phase 12）· [task-breakdown.md](../development/task-breakdown.md)（`TASK-OPT-*`）
> **状态声明**：以下全部条目在未获新周期审批前均保持 `Proposed` 状态。

---

## 1. 缺陷修复与边界加固（Bug Fixes — 建议归入 `v1.1.1` 补丁版）

| 需求 ID | 来源 | 严重度 | 需求描述 |
| :--- | :---: | :---: | :--- |
| `NV-BUG-001` | `CQR-001` | Medium | `local_metrics.rs::sample_adapters` 3 次 `ERROR_BUFFER_OVERFLOW` 失败后立即返回空集合，彻底堵死未填充缓冲解引用路径 |
| `NV-BUG-002` | `CQR-002` | Medium | `lib.rs` 非最小化关闭 `main` 时与托盘退出保持一致：先 `api.prevent_close()`，异步 `await state.shutdown_all()` 后再 `exit(0)`，杜绝进程退出竞态与僵尸 `term-*` 窗口 |
| `NV-BUG-003` | `CQR-003` | Medium | `FtpClient::read_bytes` 先用 `ftp.size` 预检超限即拒，并在流式超限中止时通过 `retr_as_stream` + `abort` 保持控制通道同步 |
| `NV-BUG-004` | `CQR-004`, `IG-02` | Medium | `FtpClient::remove` 递归删除复用 `parse_ftp_list_entries`，统一拦截含 `/`、`\` 或控制字符的恶意 LIST 条目 |
| `NV-BUG-005` | `CQR-005` | Medium | `App.tsx::loadRemoteDir` 增加单调递增请求序号与 `activeSessionIdRef` 复核，消除慢会话切标签覆盖目录列表竞态 |
| `NV-BUG-006` | `CQR-006` | Medium | `App.tsx` 的 `onTransferUpdate` 与 `onDragDropEvent` 补充 `disposed` 卸载防泄漏标志，避免 StrictMode 双挂载重复监听 |
| `NV-BUG-007` | `CQR-007`~`015`, `IG-01`, `DD-01`~`06` | Low | `local_server_metrics` 补齐 `"__local__"` 窗口校验；PTY 配额写锁二次复核；FTP 密码改 `Zeroizing`；`handleDisconnect`/`handleRemoteChmod`/`DialogModal`/`build-release.ps1` 恢复 `$env:CI`；同步 Phase 0 遗留 6 处目录文档与 `ADR-001..003` 状态 |

---

## 2. 功能增强（Enhancements — 建议归入 `v1.2.0`）

| 需求 ID | 来源 | 优先级 | 需求描述 |
| :--- | :---: | :---: | :--- |
| `NV-ENH-001` | `FEAT-023`, `TASK-OPT-003` | P1 | **大文件断点续传与失败自动重试**：SFTP 偏移量追加 `.part`、FTP `REST`、S3 Multipart 断点恢复，支持冲突策略（覆盖/跳过/续传）与可配置退避重试 |
| `NV-ENH-002` | `FEAT-023`, `TASK-OPT-003` | P1 | **统一传输限速（QoS）**：在 `TransferManager` 公共流式拷贝层引入异步令牌桶，支持全局与单会话上传/下载速率上限 |
| `NV-ENH-003` | `FEAT-022`, `KI-004` | P2 | **macOS 本机监控纯原生化**：在具备 macOS 验证机/CI 后，将 `local_metrics.rs` macOS 分支从 `sh -c` 升级为 `libc::sysctl` / `statfs`，达成三平台 100% 零子进程 |
| `NV-ENH-004` | `TASK-OPT-002`, `CQR-015` | P2 | **依赖瘦身与表单测试扩充**：收窄 `Cargo.toml` 中 `tokio` 特性集、评估移除 `suppaftp/deprecated`；补齐 `SiteModal` 端口/S3/WebDAV/ProxyJump 与正向提交单测 |

---

## 3. 架构演进 RFC 提案（RFC Architecture Change Proposals — 须独立 ADR 与用户审批）

| RFC ID | 关联项 | 架构变更内容与审批门槛 |
| :--- | :---: | :--- |
| `RFC-001` | `TASK-OPT-001`, `ADR-003`, `KI-001` | **Windows Authenticode 代码签名受保护发布流水线**：在用户正式开通 SignPath.io Foundation 或 Microsoft Azure Trusted Signing 后，新增仅限 `refs/tags/v*` 受保护 Environment 的独立签名 Job，全部 GitHub Actions 锁定至完整 Commit SHA，缺失签名凭证强制 Fail-Hard |
| `RFC-002` | `GF-011`, `AGENTS.md` §12 | **单体文件渐进模块化拆分**：按 Boy-Scout Rule 为 `v1.2+` 新增的断点续传/QoS/目录同步能力建立独立子模块（`src-tauri/src/commands/<domain>.rs` 与 `src/hooks/use*.ts`），逐步控制 `commands.rs` 与 `App.tsx` 体积 |
| `RFC-003` | `FEAT-024`, `TASK-OPT-004` | **目录差异对比与增量同步 + 可选手动验签更新器**：设计本地↔远端目录树差异引擎与预览确认交互；评估引入仅手动触发、强 Ed25519 公钥验签的 `tauri-plugin-updater`（默认保持零后台静默联网） |
