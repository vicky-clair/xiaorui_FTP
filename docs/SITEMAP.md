# `xiaorui_FTP` — EGM Phase 0 仓库知识地图 (`SITEMAP.md`)

> **治理模式**：Mode B（完整 13 阶段 EGM 生命周期）
> **当前阶段**：Phase 0 — Bootstrap 知识地图盘点（严格只读，未修改任何源码/配置/依赖）
> **盘点日期**：2026-12-22（基线 Commit：`4f854f2`）

---

## 1. 项目概览与技术栈

| 维度 | 实测事实 |
| :--- | :--- |
| **产品定位** | 跨平台原生 x64 文件传输与 SSH/本地终端工作台（支持 SFTP / FTPS / FTP / S3 / WebDAV） |
| **前端技术栈** | React 19.1 + TypeScript 5.8 (`strict: true`) + Vite 6.4 + `@xterm/xterm` 6.0（含 `fit` / `search` / `unicode11` / `webgl` 插件）+ `lucide-react` |
| **后端技术栈** | Rust 2021 + Tauri v2 (`2.12.7`) + Tokio + 纯 Rust 密码学栈（`russh` + `rustls`，零 OpenSSL 依赖） |
| **窗口与权限模型** | 双窗口模型：`main`（主工作台，`capabilities/default.json`）与 `term-*`（独立原生终端窗口，`capabilities/terminal.json`）；后端 IPC 强制校验窗口与会话归属 |
| **目标平台** | `x86_64-pc-windows-msvc`（NSIS `both` + MSI）、`x86_64-apple-darwin`、`x86_64-unknown-linux-gnu` |
| **CI 与安全门禁** | `.github/workflows/build-x64.yml`（三平台构建与测试）、`.github/workflows/security-scan.yml`（RustSec `cargo-audit`、`cargo-deny`、Gitleaks、CodeQL、CycloneDX SBOM）、`.github/dependabot.yml` |

---

## 2. 仓库目录与子契约地图

| 目录 / 文件 | 职责说明 | 目录契约文档 |
| :--- | :--- | :--- |
| `src/` | React 19 + TypeScript 前端应用、IPC 封装、类型定义、安全与终端增强工具 | [src/README.md](../src/README.md) |
| `src/components/` | 16 个前端视图与弹窗组件（双栏浏览、监控面板、终端抽屉/独立窗口、站点与安全弹窗） | [src/components/README.md](../src/components/README.md) |
| `src-tauri/` | Rust 核心后端、Tauri v2 配置、最小权限 Capability、`deny.toml` 供应链规则 | [src-tauri/README.md](../src-tauri/README.md) |
| `src-tauri/src/protocols/` | 统一 `RemoteFs` 异步 Trait 与 SFTP / FTP(S) / S3 / WebDAV 四个协议适配器 | [src-tauri/src/protocols/README.md](../src-tauri/src/protocols/README.md) |
| `scripts/` | Windows（`build-release.ps1`）与 macOS/Linux（`build-release.sh`）本地发布脚本 | [scripts/README.md](../scripts/README.md) |
| `docs/` | 架构设计、安全威胁模型、竞品对照与 EGM 治理文档索引 | [docs/README.md](./README.md) |
| `.github/` | 三平台 x64 CI、供应链安全扫描工作流与 Dependabot 策略 | — |
| 根目录文档 | [README.md](../README.md)、[SECURITY.md](../SECURITY.md)、[CHANGELOG.md](../CHANGELOG.md)、[LICENSE](../LICENSE) | — |

---

## 3. Phase 0 只读验证基线（真实命令结果）

> 严格执行 `one-shot-verify.ps1`（自动注入 `CI=true`，未修改任何源码或依赖）。

| 栈 | 验证命令 / 步骤 | 状态 | 实测结果摘要 |
| :--- | :--- | :---: | :--- |
| **Node.js (`.`)** | `Install (npm ci)` | **Passed** | 95 packages，0 vulnerabilities（npm 提示 `esbuild@0.25.12` postinstall 受 `allowScripts` 策略跳过，不影响构建） |
| **Node.js (`.`)** | `npm run test` (`vitest run`) | **Passed** | 3 个测试文件、**19 项测试全部通过**（含 `HostKeyModal`/`DialogModal`/`SiteModal` 纯 DOM 安全单测） |
| **Node.js (`.`)** | `npm run build` (`tsc && vite build`) | **Passed** | TypeScript 严格检查通过；`xterm-core` 332.62 kB / `xterm-addons` 171.26 kB，**0 >500 kB 告警** |
| **Node.js (`.`)** | `Security Audit (npm audit, read-only)` | **Passed** | `found 0 vulnerabilities` |
| **Rust (`src-tauri`)** | `Check (cargo check)` | **Passed** | `dev` profile 编译检查通过 |
| **Rust (`src-tauri`)** | `Lint (cargo clippy)` | **Passed** | 0 warnings / 0 errors |
| **Rust (`src-tauri`)** | `Test (cargo test)` | **Passed** | `xiaorui_ftp_lib` **36 项单元测试全部通过**（`main.rs` 0 项，doc-tests 0 项） |
| **Rust (`src-tauri`)** | `cargo fmt -- --check` | **Not Run** | 本次 `one-shot-verify.ps1` 未自动包含，CI `build-x64.yml` 已配置 |
| **Rust (`src-tauri`)** | `cargo-audit` / `cargo-deny` | **Not Run** | 本地未运行，由 `.github/workflows/security-scan.yml` 执行 |

---

## 4. 已实现能力 vs. 文档漂移 / 未实现能力盘点

### 4.1 经源码核实已真实实现的核心能力
- **多协议文件传输**：SFTP（含 `ProxyJump`、OpenSSH Agent、防 panic `connect_safe_pageant()`、`lstat` 防误删软链接）、FTPS（显式/隐式 TLS 1.2/1.3）/ FTP、S3（AWS SigV4 流式上传/分页列举/分页删除/STS）、WebDAV（RFC 4918 XML/Bearer/中文路径）。
- **纵深安全机制**：SSH Host Key 首次显式核对与变更阻断（`known_hosts.rs` Fail Secure）、OS 原生凭据库托管 + `zeroize` 内存清零（`storage.rs` / `models.rs`）、`.part` 临时文件原子提交与路径穿越/保留设备名/符号链接防御（`security.rs`）、本地脱敏 JSONL 审计日志（`audit.rs`）、Tauri 双窗口 Capability 隔离与后端窗口/会话归属校验（`commands.rs`）。
- **交互式终端与运维套件**：远端 SSH PTY + 本地白名单 PTY（`local_pty.rs`，支持读取 Windows Terminal `settings.json` 与本机/远端脱敏 Shell 历史）、独立终端窗口（`StandaloneTerminalApp.tsx`）、SSH 本地端口转发隧道（`127.0.0.1`）、Command Guard 高危拦截、OSC 7 目录跟随、ANSI 安全关键词高亮、Windows 原生 `arboard` 剪贴板。
- **零子进程本机系统监控**：`local_metrics.rs` 在 Windows 端纯 Win32 API（`kernel32` / `iphlpapi` / `advapi32`）、Linux 端纯 `/proc` + `libc::statvfs` 采集，彻底消除后台拉起 `powershell.exe` / `sh` 导致的杀软行为误报。
- **SSH 密钥与配置工具**：扫描 `~/.ssh`、原生生成 Ed25519 密钥对、纯 SFTP 幂等部署公钥至 `authorized_keys`（`ssh_keys.rs`）、导入 `~/.ssh/config`（`ssh_config.rs`）。

### 4.2 发现的文档漂移与未实现 / 待治理项（供 Phase 1–5 承接）
| 编号 | 类别 | 位置 | 核实事实 |
| :---: | :--- | :--- | :--- |
| `DRIFT-01` | 文档滞后 | `docs/DEVELOPMENT_PLAN.md` | 目录树与 IPC 列表严重滞后：缺失 `MonitorPanel.tsx`、`SshKeyManagerModal.tsx`、`SshConfigImportModal.tsx`、`local_metrics.rs`、`local_pty.rs`、`ssh_config.rs`、`ssh_keys.rs` 及 17 个新增 IPC 命令；测试数量仍写 `22 Rust + 6 Vitest`（实际为 `31 Rust + 13 Vitest`）；第 4.3 节仍写 `capabilities/default.json` 授权 `["main", "term-*"]`（实际已拆分为 `default.json` 与 `terminal.json`） |
| `DRIFT-02` | 文档滞后 | `README.md` | 仍标注 Rust 单测为 `22 项`（实际 `31 项`）、安装包体积约 `3.7 MB`（实测 NSIS `3.95 MB` / MSI `5.46 MB`） |
| `DRIFT-03` | 文档滞后 | `docs/security/THREAT_MODEL.md` | 尚未同步记录 `local_metrics.rs` 零子进程原生监控与 `local_pty.rs` 纯交互启动加固 |
| `GAP-01` | 发布脚本不一致 | `scripts/build-release.ps1` vs `scripts/build-release.sh` | `build-release.ps1` 未运行 `cargo fmt -- --check`；`build-release.sh` 未运行 `npm test` 且不输出 SHA-256 |
| `GAP-02` | 打包体积告警 | `vite.config.ts` / `dist/assets/xterm-*.js` | Vite 生产构建中 `xterm` chunk 为 `504.21 kB`（略超默认 `500 kB` 阈值触发告警） |
| `GAP-03` | 代码签名未配置 | `src-tauri/tauri.conf.json` | 尚未配置商业/开源 Authenticode 代码签名（`certificateThumbprint` / `signCommand`），分发期仍依赖 SHA-256 校验与 SmartScreen 手动放行 |
| `GAP-04` | 前端与 FTP 测试缺口 | `src/components/*`、`src-tauri/src/protocols/ftp.rs` | 前端 16 个 React 组件与 `src/api/tauri.ts` 均无自动化组件/集成测试；Rust 侧 `protocols/ftp.rs` 有 `0` 项单元测试 |

---

## 5. 实际测试覆盖清单（零虚构百分比）

### 5.1 前端测试覆盖（Vitest：`3` 个测试文件 / `19` 项用例）
- **已测模块**：
  - `src/utils/security.ts` → `src/utils/security.test.ts` (6)
  - `src/utils/terminalEnhance.ts` → `src/utils/terminalEnhance.test.ts` (7)
  - `src/components/{HostKeyModal,DialogModal,SiteModal}.tsx` → `src/components/SecurityModals.test.tsx` (6)
- **零测试模块**：
  - `src/main.tsx`、`src/App.tsx`、`src/api/tauri.ts`、`src/types/index.ts`、`src/utils/clipboard.ts` 及剩余 13 个 UI 组件
- **类型检查盲区检查**：`tsconfig.json` 包含 `["src"]` 且开启 `strict: true`，所有 `.test.ts`/`.test.tsx` 均已纳入 `tsc` 校验。

### 5.2 后端测试覆盖（`cargo test`：`36` 项用例）
- **已测模块**：
  - `commands.rs` (5)、`models.rs` (4)、`security.rs` (4)、`local_metrics.rs` (3)、`local_pty.rs` (3)、`protocols/sftp.rs` (3)、`protocols/webdav.rs` (3)、`protocols/ftp.rs` (2)、`protocols/s3.rs` (2)、`audit.rs` (1)、`known_hosts.rs` (1)、`local_fs.rs` (1)、`ssh_config.rs` (1)、`ssh_keys.rs` (1)、`storage.rs` (1)、`transfer.rs` (1)
- **零测试模块**：
  - `main.rs`、`lib.rs`、`error.rs`、`protocols/mod.rs`

---

## 6. 下一阶段门禁（Phase 0 → Phase 1）

Phase 0 知识地图与目录契约盘点已完成，且**未修改任何源码、配置文件或依赖**。
等待用户确认后，可按 Mode B 进入 **Phase 1（需求分析）**，产出：
- `docs/requirements/requirements-analysis.md`
- `docs/requirements/feature-list.md`
- `docs/requirements/open-questions.md`
