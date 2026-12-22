# `xiaorui_FTP` — Phase 3 正式系统架构文档 (`system-architecture.md`)

> **治理模式**：EGM Mode B — Phase 3（正式技术架构，只读不改源码）
> **关联文档**：[docs/SITEMAP.md](../SITEMAP.md) · [docs/architecture/ipc-and-protocol-contract.md](./ipc-and-protocol-contract.md) · [docs/security/THREAT_MODEL.md](../security/THREAT_MODEL.md)
> **架构状态**：`v1.0` 已实现基线 + `v1.1` 已确认质量/安全增强架构（新增决策见 `docs/adr/ADR-*.md`，状态均标注 `Proposed`）

---

## 1. 系统上下文与总体分层架构

`xiaorui_FTP` 是一款**纯本地运行的原生 x64 桌面客户端**，无中心化云端后端、无后台遥测服务。

```mermaid
flowchart TD
    User["用户 (Windows / macOS / Linux x64)"] --> MainWin["主窗口 WebView (main)\nReact 19 + TS + Vite"]
    User --> TermWin["独立终端窗口 WebView (term-*)\nStandaloneTerminalApp + xterm.js"]

    MainWin -->|"Tauri Typed IPC (default.json)"| Core["Rust 核心进程 (xiaorui_FTP)\nAppState · 权限守卫 · 审计日志"]
    TermWin -->|"受限 IPC (terminal.json + 会话绑定)"| Core

    Core --> Transfer["TransferManager\nSemaphore(3) 流式并发队列"]
    Core --> Protocols["RemoteFs 协议适配层\nSFTP / FTPS / FTP / S3 / WebDAV"]
    Core --> LocalFS["local_fs.rs\n跨平台本地文件与安全删除"]
    Core --> LocalPTY["local_pty.rs\n白名单 ConPTY / Unix PTY"]
    Core --> LocalMetrics["local_metrics.rs\nWin32 / procfs 零子进程监控"]
    Core --> Storage["storage.rs & known_hosts.rs\nJSON 原子落盘 + OS Keyring"]

    Protocols --> Remote["远端服务器\nSSH/SFTP · FTPS/FTP · S3/OSS · WebDAV"]
    Storage --> OSKeyring["OS 原生凭据库\nWindows 凭据管理器 / Keychain / Secret Service"]
```

---

## 2. 进程模型、窗口隔离与安全边界

### 2.1 双窗口最小权限隔离
| 窗口标识 | Capability 文件 | 授权范围 | 后端强制防线 |
| :--- | :--- | :--- | :--- |
| `main` | `src-tauri/capabilities/default.json` | `core:default`, `dialog:allow-open`, `dialog:allow-save` | 允许执行站点管理、本地删改、系统偏好、全局传输等主控 IPC |
| `term-*` | `src-tauri/capabilities/terminal.json` | `core:default`, `dialog:allow-open`, `dialog:allow-save` | 后端 `ensure_main_window()` 拒绝站点/本地高危操作；`ensure_window_session_access()` 仅放行其绑定的单一 `session_id` 及所属 `owner_window` 的 PTY |

### 2.2 关键安全不变量
1. **严格 CSP（与 `src-tauri/tauri.conf.json:25` 原文一致）**：`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src ipc: http://ipc.localhost https://ipc.localhost; object-src 'none'; base-uri 'self'`（禁用内联与外部脚本，仅允许内联样式与本地资源）。
2. **凭据零明文落盘**：站点密钥仅托管于 OS Keyring（服务名固定 `com.xiaorui.ftp`），不可用时 `load_secrets_strict` 直接报错不降级；敏感结构体实现 `zeroize::Zeroize` 与脱敏 `Debug`。
3. **Host Key 零信任与 Fail Secure**：未知主机弹窗核对 SHA-256 指纹；指纹变更阻断连接；`known_hosts.json` 损坏时拒绝连接。
4. **零行为误报架构**：Windows / Linux 本机监控仅调用标准只读内核计数 API（见 [ADR-001](../adr/ADR-001-zero-subprocess-native-local-metrics.md)），不拉起隐藏 `powershell.exe` / `cmd.exe` / `sh`，不导入 `ntapi` / `OpenProcess` / `ReadProcessMemory`。
5. **模块演进边界约定（Boy-Scout Rule，`GF-011`）**：`v1.1` 不对现有 `commands.rs`（2,049 行）与 `App.tsx`（1,674 行）做大爆炸重构；自 `v1.2+` 起，任何新增业务 IPC 域或大型功能面板必须落入独立子模块（`commands/<domain>.rs` / 独立 Hook），避免继续向单体文件追加逻辑。

---

## 3. 数据持久化与内存状态归属

| 存储介质 / 文件 | 位置 | 写策略与权限 | 归属模块 | 升级兼容性 |
| :--- | :--- | :--- | :--- | :--- |
| `sites.json` | `<appDataDir>/` | 原子写 + Unix `0o600`（不含密码） | `storage.rs` | 向后兼容缺省字段 |
| `known_hosts.json` | `<appDataDir>/` | 原子写 + Unix `0o600`（损坏 Fail Secure） | `known_hosts.rs` | 独立文件，升级保留 |
| `settings.json` | `<appDataDir>/` | 原子写 + Unix `0o600`（`minimizeToTray`） | `commands.rs` | 独立文件，升级保留 |
| `audit.log.jsonl` | `<appDataDir>/` | 脱敏 JSONL、2 MB 轮转、Unix `0o600` | `audit.rs` | 独立文件，升级保留 |
| OS Keyring | 系统凭据库 | 服务名 `com.xiaorui.ftp`，按 `site_id` 索引 | `storage.rs` | 与安装路径完全解耦 |

**内存并发状态（`AppState`）**：
- `sessions: RwLock<HashMap<String, ActiveSession>>`
- `ptys: Arc<RwLock<HashMap<String, ActivePty>>>`
- `terminal_windows: RwLock<HashMap<String, String>>`
- `tunnels: RwLock<HashMap<String, ActiveTunnel>>`
- `transfers: TransferManager`（内部 `Semaphore(3)` 限制并发传输）
- `local_metrics: Arc<LocalMetricsCollector>`（`Mutex` 保护 CPU/网卡增量基线）
- `minimize_to_tray: AtomicBool`（窗口关闭钩子无锁读取）

---

## 4. 构建、打包与不适用项声明（N/A）

### 4.1 构建与分发架构
- **前端构建**：Vite 6 + TypeScript 5.8；`v1.1` 拟按 [ADR-002](../adr/ADR-002-testing-and-chunk-optimization.md) 对 `TerminalDrawer` 实施 `React.lazy` 懒加载并拆分 `xterm-core` / `xterm-addons`。
- **原生打包**：Tauri v2 产出 Windows NSIS (`installMode: "both"`) + MSI、macOS `.app`/`.dmg`、Linux `.deb`/`.AppImage`。代码签名与发布脚本对齐见 [ADR-003](../adr/ADR-003-windows-code-signing-and-release-parity.md)。

### 4.2 明确不适用项（N/A — 诚实标注）
- **Docker / Kubernetes / 容器编排**：`N/A`（本项目为原生桌面 GUI 客户端，依赖操作系统 WebView、系统托盘与 OS Keyring，无服务端容器部署形态）。
- **关系型数据库 / 缓存中间件（PostgreSQL / Redis）**：`N/A`（纯本地单机 JSON 原子文件 + OS Keyring）。
- **分布式微服务 / API 网关 / 负载均衡**：`N/A`（单进程本地桌面应用）。
