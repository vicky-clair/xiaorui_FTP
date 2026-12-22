# `xiaorui_FTP` `v1.1.0` 发布说明草案 (`release-notes.md`)

> **治理模式**：EGM Mode B — Phase 11（发布说明草案，待正式打 Tag 时同步至 `CHANGELOG.md` 与 GitHub Release）

## 核心亮点

### 1. 安全边界深度加固
- **双窗口与本地终端严格隔离**：修复远端 SSH 独立终端窗口（`term-*`）可能越权调用 `local_pty_open` / `local_shell_history` 的高危边界问题，强制校验 `"__local__"` 会话绑定。
- **全面补齐 IPC 窗口归属守卫**：为 `list_sites`、`list_known_hosts`、`list_sessions`、`list_transfers`、`cancel_transfer`、`clear_finished_transfers`、`remote_list_dir`、`remote_mkdir`（新增审计日志）、`remote_server_metrics` 及 `save_text_file` 补齐窗口/会话权限隔离，并将 `transfer://update` 收窄为定向推送至 `main` 窗口。
- **FTP 协议流式防 OOM 与恶意名过滤**：`FtpClient::read_bytes` 改为分块流式 `max_bytes` 截断（防大文件内存耗尽），为底层 TCP socket 设置 30 秒读写超时；抽离 `parse_ftp_list_entries` 过滤含 `/`、`\` 与控制字符的恶意文件名。

### 2. 杀软零行为误报与稳定性升级
- **本机监控纯原生零子进程**：Windows 端基于 `windows-sys` 标准只读 API（8 字节对齐 `Vec<u64>` + `read_unaligned` 消除 FFI 未对齐 UB），Linux 端基于 `/proc` + `libc::statvfs`，彻底移除后台隐藏拉起 `powershell.exe` / `sh`，并加入 500ms 串行防抖缓存消除并发竞态。
- **本地终端纯交互启动**：移除 `powershell.exe -Command` 与 `cmd.exe /K` 内联启动脚本参数，依赖 ConPTY 原生 Unicode 管道。
- **Windows 真原子文件替换与子进程回收**：`sites.json`/`known_hosts.json` 与 `.part` 下载提交在 Windows 改用 `MoveFileExW(MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`；新增 `ChildGuard` RAII 与退出时 `shutdown_all()` 清理全部活跃 PTY 与隧道；增加 PTY 数量配额（单窗 16 / 全局 32）及切标签监控防串台保护。

### 3. 工程质量与构建优化
- **自动化测试扩充**：Rust 单元测试增至 **36 项**（含 `protocols/ftp.rs` 与越权/配额/回收单测），前端 Vitest 增至 **18 项**（新增 `HostKeyModal` / `DialogModal` / `SiteModal` 纯 DOM 安全单测，零生产依赖增长）。
- **构建与脚本优化**：Vite 拆分 `xterm-core`（332.62 kB）与 `xterm-addons`（171.26 kB），彻底消除 >500 kB 构建告警；对齐 Windows/Unix 发布脚本门禁与 SHA-256 输出；NSIS 支持选择安装至 `C:\Program Files\xiaorui_FTP`。

---

## 已知限制与透明披露
- **数字签名（`KI-001`）**：当前开源安装包尚未附带商业 Authenticode 代码签名证书，请务必核对随发布附带的 SHA-256 校验值；首次运行如遇 SmartScreen 提示请核验哈希后放行。
- **平台与并发边界**：macOS 本机监控暂保留轻量 `sh` 回退（`KI-004`）；单 FTP 会话长传输期间目录浏览按单连接排队（`KI-003`）；Phase 10 识别的 6 项 Medium 边界改进（`CQR-001`~`CQR-006`）已登记至 `v1.1.1` / `v1.2` 迭代计划。
