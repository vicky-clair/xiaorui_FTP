# `xiaorui_FTP` — Phase 1 需求分析文档 (`requirements-analysis.md`)

> **治理模式**：EGM Mode B — Phase 1（需求分析）
> **基线依据**：[docs/SITEMAP.md](../SITEMAP.md)（Commit `4f854f2`）、[SECURITY.md](../../SECURITY.md)、[docs/security/THREAT_MODEL.md](../security/THREAT_MODEL.md)
> **状态约定**：
> - `Confirmed`：经 Phase 0 源码盘点核实、属于当前 `v1.0` 基线既定契约的需求；
> - `Proposed`：基于 Phase 0 发现的缺口、文档漂移、杀软信任度与产品演进方向提出的提案需求，**必须经用户审批确认后方可进入后续阶段设计或排期**。

---

## 1. 产品目标与范围界定

### 1.1 核心目标
打造一款**极简、跨平台原生 x64、零 OpenSSL 依赖、安全可信赖**的文件传输与 SSH/本地终端桌面工作台，满足运维工程师、后端/全栈开发者与 NAS/云存储用户的日常文件管理与主机操作需求。

### 1.2 范围外（Non-Goals / 明确不做）
- **不做服务端托管软件**：不替代 OpenSSH Server / Wing FTP Server / MinIO 等服务端。
- **不引入 Electron 重型运行时**：坚持 Rust + Tauri v2 原生架构，保持安装包与常驻内存轻量。
- **不以降低安全底线换取便利**：严禁静默绕过 SSH Host Key 指纹变化、严禁凭据库不可用时静默回退明文落盘、严禁在 Windows/Linux 本机监控中后台拉起隐藏脚本解释器。

---

## 2. 目标用户画像与核心场景

| 画像 | 典型诉求 | 高频工作流 |
| :--- | :--- | :--- |
| **运维 / SRE 工程师** | 安全直连跳板机后内网服务器、多标签 SSH 终端、主机硬件与磁盘监控、端口转发 | `ProxyJump` + `ssh-agent` → 核对指纹 → 双栏 SFTP + 独立窗口 SSH PTY + 隧道转发 |
| **后端 / 全栈开发者** | 快速上传构建产物至测试/生产机或对象存储、在线微调配置文件、本地/远端对照终端 | `Ctrl+K` 快速直连 / S3 预设 → 拖拽递归上传 → `Ctrl+S` 在线编辑 → 本地终端对照 |
| **NAS / 个人云用户** | 管理群晖/Nextcloud/Alist/R2 资源，界面清爽、深浅主题、数据跨升级不丢失 | WebDAV / S3 站点收藏 → 托盘常驻 → 双栏拖拽下载 |
| **安全敏感企业/个人用户** | 零误报（不被卡巴斯基/Defender 判定为木马）、可验证源码与 SHA-256、清晰审计日志 | `Program Files` 安装 → 零子进程监控 → 查看/导出脱敏审计日志 |

---

## 3. 功能需求清单 (`REQ-FUNC-*`)

| 需求 ID | 需求名称 | 需求描述与验收要点 | 状态 | 关联证据 / 缺口 |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-FUNC-001` | 多协议统一文件浏览与操作 | 支持 SFTP、FTPS（显/隐式）、FTP、S3 兼容对象存储、WebDAV 的目录列举、新建、重命名、递归删除、在线文本读写（≤2 MB）与 CHMOD（协议支持时）。 | `Confirmed` | `src-tauri/src/protocols/*.rs` |
| `REQ-FUNC-002` | 双栏/单栏工作台与拖拽传输 | 支持本地 ↔ 远程双栏与纯远程单栏独立开关、系统原生文件/文件夹拖放递归上传、双栏跨栏拖拽直传、3 并发流式队列与单任务/按会话取消。 | `Confirmed` | `App.tsx`, `FilePane.tsx`, `transfer.rs` |
| `REQ-FUNC-003` | 站点持久化、URI 直连与迁移 | 支持分组管理、URI 快速直连（`Ctrl+K`，含 `?jump=`）、不含明文密钥的 JSON 备份导出/导入、向后兼容旧版 `sites.json`。 | `Confirmed` | `storage.rs`, `models.rs` |
| `REQ-FUNC-004` | SSH 跳板机与本地 Agent 认证 | 支持纯 Rust `direct-tcpip` ProxyJump、Windows OpenSSH Agent、零 panic `connect_safe_pageant()` 与 Unix `SSH_AUTH_SOCK`。 | `Confirmed` | `protocols/sftp.rs` |
| `REQ-FUNC-005` | 交互式 SSH PTY 与独立终端窗口 | 支持 `xterm.js` 多标签、停靠/全屏/独立原生窗口（`term-*`）、`Ctrl+Shift+F` 搜索、OSC 7 目录跟随、Command Guard、模糊历史检索（`Ctrl+Shift+H`）、关键词高亮、`.log` 导出与 Windows 原生 `arboard` 剪贴板。 | `Confirmed` | `TerminalDrawer.tsx`, `StandaloneTerminalApp.tsx`, `terminalEnhance.ts` |
| `REQ-FUNC-006` | 白名单本地原生终端 | 支持基于 `portable-pty` 的白名单本地 Shell（PowerShell / Git Bash / CMD / WSL / Zsh / Bash），自动读取 Windows Terminal `settings.json` 主题/字体，纯交互启动不注入 `-Command` / `/K`。 | `Confirmed` | `local_pty.rs` |
| `REQ-FUNC-007` | SSH 本地端口转发隧道 | 支持在 `127.0.0.1:<local_port>` 建立受会话生命周期管控的 SSH 本地端口转发隧道，支持查看活跃连接数与一键停止。 | `Confirmed` | `commands.rs`, `protocols/sftp.rs` |
| `REQ-FUNC-008` | SSH 密钥管理与 `~/.ssh/config` 导入 | 支持扫描 `~/.ssh` 元数据（绝不向前端暴露私钥原文）、生成带可选口令的 Ed25519 密钥、纯 SFTP 幂等部署公钥至 `authorized_keys`，以及解析导入 `~/.ssh/config`。 | `Confirmed` | `ssh_keys.rs`, `ssh_config.rs` |
| `REQ-FUNC-009` | 远端与本机多平台系统监控 | 远端 SSH 会话支持 Linux/macOS/Windows 硬件、温度、网络与多磁盘监测；无远端 SSH 时支持本机零子进程原生监控与多盘符一键跳转。 | `Confirmed` | `MonitorPanel.tsx`, `local_metrics.rs`, `protocols/sftp.rs` |
| `REQ-FUNC-010` | 系统托盘与关闭偏好 | 默认关闭最小化到托盘且不中断传输/会话，状态栏可一键切换并独立持久化于 `settings.json`。 | `Confirmed` | `lib.rs`, `commands.rs` |
| `REQ-FUNC-011` | 断点续传与失败自动重试 | 大文件传输中断后支持基于字节偏移量（SFTP/FTP/S3 Multipart）的断点续传与可配置退避重试，并在冲突时提供覆盖/跳过/续传策略。 | `Proposed` | `COMPETITIVE_COMPARISON.md` 短板项 / `OQ-002` |
| `REQ-FUNC-012` | 传输速率限制（QoS） | 支持全局或单会话上传/下载带宽限速，防止大文件同步占满办公或生产出口带宽。 | `Proposed` | `COMPETITIVE_COMPARISON.md` 短板项 / `OQ-002` |
| `REQ-FUNC-013` | 目录对比与增量同步 | 支持本地与远程目录按大小/修改时间差异高亮对比及一键单向增量同步（含预览确认）。 | `Proposed` | `COMPETITIVE_COMPARISON.md` 短板项 / `OQ-002` |

---

## 4. 安全与合规需求 (`REQ-SEC-*`)

| 需求 ID | 需求名称 | 需求描述与验收要点 | 状态 | 关联证据 / 缺口 |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-SEC-001` | SSH Host Key 零信任与 Fail Secure | 首次连接未知主机（含跳板机）强制弹窗核对算法与 SHA-256 指纹；指纹变更触发高危阻断且禁止静默覆盖；`known_hosts.json` 损坏时 Fail Secure 拒绝连接。 | `Confirmed` | `known_hosts.rs`, `HostKeyModal.tsx` |
| `REQ-SEC-002` | 凭据安全托管与内存清零 | 敏感凭据仅存 OS 原生凭据库（`com.xiaorui.ftp`），不可用时明确报错不降级明文；敏感结构体实现 `zeroize` 与脱敏 `Debug`；Unix 私有文件强制 `0o600`。 | `Confirmed` | `storage.rs`, `models.rs`, `security.rs` |
| `REQ-SEC-003` | 文件传输与路径纵深防御 | 拦截路径控制字符/CRLF/NUL、目录穿越、盘符覆盖、Windows 保留设备名、NTFS ADS 与本地符号链接覆写；下载全协议采用 `.part` 原子提交；拦截删除根目录/主目录/系统目录。 | `Confirmed` | `security.rs`, `protocols/*.rs` |
| `REQ-SEC-004` | 窗口最小权限隔离与终端防护 | 主窗口与 `term-*` 独立 Capability；后端强制 `ensure_main_window` 与 `ensure_window_session_access`；拦截 OSC 52/OSC 8、多行粘贴二次确认、PTY 1 MB/s 限流。 | `Confirmed` | `capabilities/*.json`, `commands.rs`, `TerminalDrawer.tsx` |
| `REQ-SEC-005` | 本地脱敏安全审计日志 | 记录主机指纹、连接、凭据变更、高危文件操作与策略拦截（严禁记录密码/私钥/按键流），防换行伪造并支持 2 MB 轮转与导出。 | `Confirmed` | `audit.rs`, `AuditLogModal.tsx` |
| `REQ-SEC-006` | 杀毒软件零行为误报架构 | Windows/Linux 本机监控严禁后台拉起 `powershell.exe` / `cmd.exe` / `sh` 或调用 `OpenProcess` / `ReadProcessMemory` / `ntapi`；NSIS 支持 `both` 安装至 `Program Files` 并提供完整 PE 元信息。 | `Confirmed` | `local_metrics.rs`, `local_pty.rs`, `tauri.conf.json` |
| `REQ-SEC-007` | 发布制品代码签名（Authenticode / Notarization） | 为 Windows `.exe`/`.msi` 配置受信任 Authenticode 代码签名与时间戳（可选同步规划 macOS Notarization），从分发侧消除 SmartScreen 与杀软低信誉误报。 | `Proposed` | `SITEMAP.md` `GAP-03` / `OQ-001` |
| `REQ-SEC-008` | 威胁模型与安全文档持续同步 | 将 `local_metrics.rs` 零子进程监控、本地终端纯交互启动与最新测试覆盖状态同步写入 `docs/security/THREAT_MODEL.md`。 | `Proposed` | `SITEMAP.md` `DRIFT-03` |

---

## 5. 非功能性需求：质量、性能、构建与治理 (`REQ-NFR-*`)

| 需求 ID | 需求名称 | 需求描述与验收要点 | 状态 | 关联证据 / 缺口 |
| :--- | :--- | :--- | :---: | :--- |
| `REQ-NFR-001` | 三平台 x64 CI 零警告门禁 | Windows / macOS / Linux x64 持续通过 `tsc --noEmit`、`npm test`、`cargo fmt -- --check`、`cargo clippy --all-targets -- -D warnings`、`cargo test` 与安全扫描工作流。 | `Confirmed` | `.github/workflows/*.yml` |
| `REQ-NFR-002` | 数据跨版本无损升级 | 保持 `com.xiaorui.ftp` 标识与 Keyring 服务名永久稳定，`sites.json`/`known_hosts.json`/`settings.json` 与安装目录解耦。 | `Confirmed` | `tauri.conf.json`, `storage.rs` |
| `REQ-NFR-003` | 补齐核心盲区自动化测试 | 为 `src-tauri/src/protocols/ftp.rs` 补齐协议解析与安全边界单元测试；为关键前端交互模块（如 `HostKeyModal`、`SiteModal`、`TerminalDrawer` 关键安全路径）建立自动化测试方案。 | `Proposed` | `SITEMAP.md` `GAP-04` / `OQ-003`, `OQ-004` |
| `REQ-NFR-004` | 统一 Windows 与 Unix 本地发布脚本门禁 | 对齐 `scripts/build-release.ps1` 与 `scripts/build-release.sh`，两端统一执行 `cargo fmt -- --check`、`cargo clippy`、`cargo test`、`npm test`、`npm run build` 并输出 SHA-256。 | `Proposed` | `SITEMAP.md` `GAP-01` / `OQ-007` |
| `REQ-NFR-005` | 消除文档漂移（单一事实源） | 收敛 `README.md` 与 `docs/DEVELOPMENT_PLAN.md` 中过时的模块清单、IPC 数量、能力配置与测试数量，确保与实测代码 100% 一致。 | `Proposed` | `SITEMAP.md` `DRIFT-01`, `DRIFT-02` |
| `REQ-NFR-006` | 前端打包体积优化 | 优化 `vite.config.ts` 中 `xterm` chunk（当前 `504.21 kB`）的拆包或按需懒加载，消除 500 kB 构建告警并缩短首屏解析耗时。 | `Proposed` | `SITEMAP.md` `GAP-02` / `OQ-005` |
| `REQ-NFR-007` | macOS 本机监控原生化 | 评估将 `local_metrics.rs` 中 macOS 分支从 `sh -c` 回退脚本升级为纯原生 `libc::sysctl` / `statfs` 实现，达成三平台完全零子进程监控。 | `Proposed` | `local_metrics.rs` / `OQ-006` |
| `REQ-NFR-008` | 应用内安全更新机制（验签） | 评估是否引入带公钥签名校验的 Tauri Updater，支持用户安全升级至新版本。 | `Proposed` | `THREAT_MODEL.md` T9 / `OQ-008` |
