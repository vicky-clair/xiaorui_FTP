# `xiaorui_FTP` — Phase 2 技术调研报告 (`technology-research.md`)

> **治理模式**：EGM Mode B — Phase 2（技术调研与风险分析，只读不改源码）
> **输入基线**：[docs/SITEMAP.md](../SITEMAP.md) · [docs/requirements/requirements-analysis.md](../requirements/requirements-analysis.md) · [docs/requirements/open-questions.md](../requirements/open-questions.md)
> **诚实标注约定**：凡涉及外部云服务资格/定价、未在当前机器实测的第三方工具或跨平台行为，均显式标注 `Unverified`。

---

## 1. 现有核心技术栈健康度与许可证审计

### 1.1 Rust 后端依赖与许可证合规（对照 `src-tauri/deny.toml`）
| 依赖组 | 核心 Crate | 许可证类型 | 审计结论 |
| :--- | :--- | :--- | :--- |
| 桌面框架 | `tauri 2.12.7`, `tauri-plugin-dialog 2.8.4` | MIT / Apache-2.0 | 符合 `deny.toml` 白名单 |
| 异步与网络 | `tokio 1.54`, `reqwest 0.12`, `rustls 0.23`, `webpki-roots 0.26` | MIT / Apache-2.0 / ISC / MPL-2.0 | 纯 Rust TLS，零 OpenSSL 依赖 |
| 远程协议 | `russh 0.49.2`, `russh-sftp 2.4.0`, `suppaftp 6.3.0`, `quick-xml 0.37.5` | MIT / Apache-2.0 | 符合 `deny.toml` 白名单 |
| 系统与凭据 | `keyring 3.6.3`, `zeroize 1.9.2`, `portable-pty 0.9.0`, `arboard 3.7.0`, `windows-sys 0.61.2`, `libc 0.2.191`, `pageant 0.0.1` | MIT / Apache-2.0 | 零 `ntapi` / `sysinfo` 跨进程探针导入；注：`pageant 0.0.1` 已在 `sftp.rs` 中以 `connect_safe_pageant()` 规避上游 `.unwrap()` panic |
| CI 安全门禁 | `cargo-audit` / `cargo-deny` | — | 本次本地 `Not Run`（`Unverified`），由 `.github/workflows/security-scan.yml` 执行 |

### 1.2 前端依赖与许可证合规（对照 `package.json`）
| 依赖 | 版本 | 许可证 | 作用 | 备注 |
| :--- | :---: | :---: | :--- | :--- |
| `react` / `react-dom` | `19.1.0` | MIT | UI 运行时 | `npm audit` 0 漏洞 |
| `@tauri-apps/api` / `plugin-dialog` | `2.5.0` / `2.2.0` | MIT / Apache-2.0 | IPC 与系统文件对话框 | 最小权限 |
| `@xterm/xterm` + 4 addons | `6.0.0` / `0.9–0.19` | MIT | 交互终端渲染引擎 | 当前合并 chunk `504.21 kB`（触发 Vite 500 kB 告警） |
| `lucide-react` | `0.511.0` | ISC | 矢量图标库 | `41.89 kB` 独立 chunk |
| `vite` / `typescript` / `vitest` | `6.4.6` / `5.8.0` / `5.1.2` | MIT / Apache-2.0 | 构建、类型检查与单测 | 均已通过实测 |

---

## 2. 面向 `v1.1` 关键技术课题调研

### 2.1 Windows 代码签名与杀软信誉体系 (`REQ-SEC-007` / `OQ-001`)
- **问题根源**：即使已通过 `local_metrics.rs` 消除隐藏 PowerShell 行为误报，未签名的 `.exe`/`.msi` 仍会触发 Windows Defender SmartScreen 未知发布者拦截，且在卡巴斯基等杀软云信誉系统中处于低信誉分级。
- **技术集成点**：Tauri v2 支持在 `tauri.conf.json` 的 `bundle.windows` 中通过 `certificateThumbprint` + `timestampUrl` 或 `signCommand`（调用 `signtool.exe` / `TrustedSigning` CLI / CI 签名动作）对主程序 `xiaorui_FTP.exe` 及最终 NSIS/MSI 安装包实施双重 Authenticode 签名。
- **外部前提标注 (`Unverified`)**：
  - SignPath.io Foundation 开源免费计划需满足公开仓库、OSI 许可证与审核流程，具体审批周期与规则需在提交申请时核实（`Unverified`）。
  - Microsoft Azure Trusted Signing 对个人开发者/特定地区的当前开放资格与月费标准需在 Azure 控制台核实（`Unverified`）。

### 2.2 前端安全弹窗与交互组件测试 (`REQ-NFR-003` / `OQ-004`)
- **现状**：Vitest 5.1.2 已运行于 Node 环境，仅覆盖 `src/utils/security.test.ts` 与 `src/utils/terminalEnhance.test.ts`（共 13 项）。
- **组件测试所需最小 devDependencies**：
  - `@testing-library/react`（MIT，支持 React 19）
  - `@testing-library/jest-dom`（MIT，DOM 断言扩展）
  - DOM 模拟环境：`jsdom`（MIT）或 `happy-dom`（MIT）
  - Mock 层：通过 `vi.mock("../api/tauri")` 隔离 Tauri IPC，无需启动真实 Rust/WebView2 即可稳定测试 `HostKeyModal`、`SiteModal`、`DialogModal`、`AuditLogModal` 与 `TerminalDrawer` 的安全交互路径。
- **生产包零影响**：全部为 `devDependencies`，不进入 `dist/` 与 Tauri 打包产物。

### 2.3 `protocols/ftp.rs` 单元测试与安全回归 (`REQ-NFR-003` / `OQ-003`)
- **现状**：`src-tauri/src/protocols/ftp.rs` 目前有 `0` 项单元测试，尽管 CRLF 校验已由 `security.rs` 覆盖，但 FTP 协议层自身的路径拼装、LIST 行解析（Unix/DOS 列表格式、符号链接标识、非法穿越条目过滤）与递归目录删除顺序尚无独立测试。
- **技术路径**：在不引入重型外部 mock FTP server crate 的前提下，将 `ftp.rs` 内纯解析、路径拼接与递归计划逻辑抽象为可测纯函数并补充单元测试，确保零新增 `Cargo.lock` 依赖、编译耗时无增长。

### 2.4 Vite `xterm` Chunk 懒加载优化 (`REQ-NFR-006` / `OQ-005`)
- **实测数据**：Phase 0 `npm run build` 产出 `dist/assets/xterm-C2maZbDs.js` 为 `504.21 kB`（gzip `132.35 kB`），触发 Vite 500 kB 体积告警；同时在主窗口启动但用户尚未打开终端时，`TerminalDrawer` 被静态导入导致 `xterm` 提前加载。
- **技术路径**：
  - 主窗口 `src/App.tsx` 通过 `React.lazy(() => import("./components/TerminalDrawer"))` + `<Suspense>` 按需加载 `TerminalDrawer`；
  - 独立终端窗口 `StandaloneTerminalApp.tsx` 仅在 `?mode=terminal` 路由下加载；
  - 可将 `vite.config.ts` 中 `xterm` 拆分为 `xterm-core`（`@xterm/xterm`）与 `xterm-addons`（`fit`/`search`/`unicode11`/`webgl`），单文件均远低于 500 kB。

### 2.5 发布脚本跨平台对齐 (`REQ-NFR-004` / `OQ-007`)
- **现状差异**：
  - `scripts/build-release.ps1` 缺少 `cargo fmt -- --check`；
  - `scripts/build-release.sh` 缺少 `npm test` 与构建后 SHA-256 校验输出。
- **技术路径**：统一两端执行顺序为 `cargo fmt -- --check` → `cargo clippy --all-targets -- -D warnings` → `cargo test` → `npm test` → `npm run build` → `npx tauri build` → 输出产物大小与 SHA-256（macOS 使用 `shasum -a 256`，Linux 使用 `sha256sum`）。

---

## 3. `v1.2+` 演进特性前瞻调研（仅评估，不纳入 `v1.1` 编码）

- **断点续传（`REQ-FUNC-011`）**：SFTP 支持 `seek` 追加写入 `.part`；FTP 支持 `REST <offset>`；S3 大文件需使用 Multipart Upload（分片 ≥5 MB）并持久化 `UploadId` + `ETag` 列表。跨协议差异较大，需在 `v1.2` 单独出 ADR。
- **带宽限速 QoS（`REQ-FUNC-012`）**：在 `TransferManager` 公共流式拷贝层引入异步令牌桶（Token Bucket），即可对全部 4 大协议统一限速而无需重复改造各协议适配器。
- **应用内自动更新（`REQ-NFR-008`）**：Tauri v2 官方 `tauri-plugin-updater` 支持 Ed25519 公钥验签，但会新增联网端点与权限；按 `OQ-008` 决策，`v1.1` 暂不引入，保持零后台联网。
