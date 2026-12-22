# `xiaorui_FTP` — Phase 1 功能清单与追踪矩阵 (`feature-list.md`)

> **治理模式**：EGM Mode B — Phase 1
> **基线依据**：[requirements-analysis.md](./requirements-analysis.md) · [docs/SITEMAP.md](../SITEMAP.md)

## 1. 已确认基线功能矩阵（`v1.0` 已落地并经 Phase 0 核实）

| 功能 ID | 模块域 | 功能名称 | 关联需求 | 优先级 | 实现位置 | 当前状态 |
| :--- | :--- | :--- | :--- | :---: | :--- | :---: |
| `FEAT-001` | 协议引擎 | SFTP over SSH（含 ProxyJump、Agent、安全 Pageant、`lstat` 防误删） | `REQ-FUNC-001`, `REQ-FUNC-004` | P0 | `src-tauri/src/protocols/sftp.rs` | `Confirmed (Implemented)` |
| `FEAT-002` | 协议引擎 | FTPS（显/隐式 TLS 1.2/1.3）与 FTP（含递归删目录与 CRLF 防御） | `REQ-FUNC-001`, `REQ-SEC-003` | P0 | `src-tauri/src/protocols/ftp.rs` | `Confirmed (Implemented)` |
| `FEAT-003` | 协议引擎 | S3 兼容对象存储（AWS/OSS/COS/MinIO/R2、SigV4、流式与分页） | `REQ-FUNC-001` | P0 | `src-tauri/src/protocols/s3.rs` | `Confirmed (Implemented)` |
| `FEAT-004` | 协议引擎 | WebDAV / HTTPS（Basic/Bearer/匿名、RFC 4918、中文路径） | `REQ-FUNC-001` | P0 | `src-tauri/src/protocols/webdav.rs` | `Confirmed (Implemented)` |
| `FEAT-005` | 工作台 UI | 双栏/单栏独立切换、面包屑、多盘浮层、列头排序与右键菜单 | `REQ-FUNC-002` | P0 | `src/App.tsx`, `src/components/FilePane.tsx` | `Confirmed (Implemented)` |
| `FEAT-006` | 传输引擎 | 3 并发流式队列、系统拖放递归上传、`.part` 原子下载与取消清理 | `REQ-FUNC-002`, `REQ-SEC-003` | P0 | `src-tauri/src/transfer.rs`, `src/components/TransferDrawer.tsx` | `Confirmed (Implemented)` |
| `FEAT-007` | 站点与凭据 | 站点分组、URI 快速直连（`Ctrl+K`）、OS Keyring 托管与 `zeroize` | `REQ-FUNC-003`, `REQ-SEC-002` | P0 | `src-tauri/src/storage.rs`, `src/components/SiteModal.tsx` | `Confirmed (Implemented)` |
| `FEAT-008` | 安全核心 | SSH Host Key 首次显式核对、MITM 变更阻断与损坏 Fail Secure | `REQ-SEC-001` | P0 | `src-tauri/src/known_hosts.rs`, `src/components/HostKeyModal.tsx` | `Confirmed (Implemented)` |
| `FEAT-009` | 安全核心 | 双窗口最小权限 Capability、后端归属校验与脱敏审计日志 | `REQ-SEC-004`, `REQ-SEC-005` | P0 | `src-tauri/capabilities/*.json`, `src-tauri/src/audit.rs` | `Confirmed (Implemented)` |
| `FEAT-010` | 交互终端 | 多标签 SSH PTY、停靠/全屏/独立窗口、搜索、主题、原生剪贴板 | `REQ-FUNC-005` | P0 | `src/components/TerminalDrawer.tsx`, `StandaloneTerminalApp.tsx` | `Confirmed (Implemented)` |
| `FEAT-011` | 终端增强 | Command Guard、OSC 7 跟随、脱敏历史模糊检索、ANSI 关键词高亮 | `REQ-FUNC-005`, `REQ-SEC-004` | P1 | `src/utils/terminalEnhance.ts` | `Confirmed (Implemented)` |
| `FEAT-012` | 本地终端 | 白名单本地 ConPTY/Unix PTY、Windows Terminal 主题同步（纯交互启动） | `REQ-FUNC-006`, `REQ-SEC-006` | P1 | `src-tauri/src/local_pty.rs` | `Confirmed (Implemented)` |
| `FEAT-013` | 运维工具 | SSH 本地端口转发隧道、Ed25519 密钥生成/纯 SFTP 部署、`~/.ssh/config` 导入 | `REQ-FUNC-007`, `REQ-FUNC-008` | P1 | `ssh_keys.rs`, `ssh_config.rs`, `commands.rs` | `Confirmed (Implemented)` |
| `FEAT-014` | 系统监控 | 远端 SSH 硬件/温度/多盘监控 + 本机零子进程原生 Win32/procfs 监控 | `REQ-FUNC-009`, `REQ-SEC-006` | P1 | `src-tauri/src/local_metrics.rs`, `src/components/MonitorPanel.tsx` | `Confirmed (Implemented)` |
| `FEAT-015` | 桌面体验 | 在线远程文本轻编辑（`Ctrl+S`）与系统托盘驻留开关 | `REQ-FUNC-001`, `REQ-FUNC-010` | P1 | `src/components/EditorModal.tsx`, `src-tauri/src/lib.rs` | `Confirmed (Implemented)` |

---

## 2. 提案功能与治理改进矩阵（`Proposed` — 需用户确认是否纳入后续迭代）

| 功能 ID | 类别 | 提案名称 | 关联需求 | 建议优先级 | 建议目标阶段 | 关联待决问题 |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `FEAT-016` | 文档治理 | 消除 `README.md`、`DEVELOPMENT_PLAN.md`、`THREAT_MODEL.md` 文档漂移 | `REQ-NFR-005`, `REQ-SEC-008` | P0 | `v1.0.x` / M0 | — |
| `FEAT-017` | 工程治理 | 对齐 `build-release.ps1` 与 `build-release.sh`（统一 `fmt` / `npm test` / SHA-256） | `REQ-NFR-004` | P1 | `v1.0.x` / M0 | `OQ-007` |
| `FEAT-018` | 质量测试 | 补齐 `protocols/ftp.rs` 单元测试（LIST 解析、目录遍历边界、CRLF 拦截） | `REQ-NFR-003` | P1 | `v1.1` / M1 | `OQ-003` |
| `FEAT-019` | 质量测试 | 补齐前端核心安全与表单组件的自动化测试（Vitest + Testing Library） | `REQ-NFR-003` | P1 | `v1.1` / M1 | `OQ-004` |
| `FEAT-020` | 构建性能 | 拆包或懒加载 `xterm` chunk，消除 Vite >500 kB 告警 | `REQ-NFR-006` | P2 | `v1.1` / M1 | `OQ-005` |
| `FEAT-021` | 安全分发 | Windows Authenticode 代码签名接入 CI/本地构建（开源 SignPath / Azure Trusted Signing） | `REQ-SEC-007` | P1 | `v1.1` | `OQ-001` |
| `FEAT-022` | 跨平台一致性 | `local_metrics.rs` macOS 分支原生化（移除 `sh -c` 回退） | `REQ-NFR-007` | P2 | `v1.1` | `OQ-006` |
| `FEAT-023` | 产品演进 | 大文件断点续传、失败自动重试与传输限速（QoS） | `REQ-FUNC-011`, `REQ-FUNC-012` | P1 | `v1.2` | `OQ-002` |
| `FEAT-024` | 产品演进 | 本地/远程目录差异对比与增量同步 + 安全验签自动更新 | `REQ-FUNC-013`, `REQ-NFR-008` | P2 | `v1.2+` | `OQ-002`, `OQ-008` |
