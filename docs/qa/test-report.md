# `xiaorui_FTP` — Phase 9 质量保障测试报告 (`test-report.md`)

> **治理模式**：EGM Mode B — Phase 9（质量保障 QA）
> **测试日期**：2026-12-22
> **测试环境**：Windows x64 (`x86_64-pc-windows-msvc`), Rust 1.91.1, Node.js / Vitest 5.1.2, Vite 6.4.6（全部测试设置 `CI=true`，未触碰真实用户数据）

---

## 1. 实测命令执行结果总表

| 编号 | 检查项 / 命令 | 状态 | 根因分类 | 实测输出摘要 |
| :---: | :--- | :---: | :---: | :--- |
| `QA-01` | `npx tsc --noEmit` | **Passed** | — | 0 errors（含 `src/components/SecurityModals.test.tsx` 等全部测试文件） |
| `QA-02` | `CI=true npm test` (`vitest run`) | **Passed** | — | 3 test files, **18 passed / 0 failed** (3.47s) |
| `QA-03` | `npm run build` (`tsc && vite build`) | **Passed** | — | 1664 modules，`xterm-core` 332.62 kB / `xterm-addons` 171.26 kB，**0 >500 kB 告警** |
| `QA-04` | `dist/index.html` 产物静态核查 | **Passed** | — | 零内联 `<script>`、零外部域名引用，仅加载本地 `/assets/*.js` 与 `.css` |
| `QA-05` | `npm audit --omit=dev --audit-level=high` | **Passed** | — | `found 0 vulnerabilities` |
| `QA-06` | `cargo fmt -- --check` | **Passed** | — | 0 diffs |
| `QA-07` | `cargo clippy --all-targets -- -D warnings` | **Passed** | — | 0 warnings / 0 errors |
| `QA-08` | `cargo test` (`src-tauri`) | **Passed** | — | `xiaorui_ftp_lib` **36 passed / 0 failed** (1.25s) |
| `QA-09` | `scripts/build-release.ps1` AST 语法校验 | **Passed** | — | `PS1 AST errors: 0` |
| `QA-10` | `cargo-audit` / `cargo-deny`（本机） | **Not Run** | Environment | 本机未安装 `cargo-audit` / `cargo-deny` CLI；已由 `.github/workflows/security-scan.yml` 门禁覆盖 |
| `QA-11` | macOS / Linux x64 编译与 `build-release.sh` | **Not Run** | Environment | 当前宿主机为 Windows x64，无 macOS/Linux 目标 SDK；由 `.github/workflows/build-x64.yml` 矩阵覆盖 |
| `QA-12` | 真实外部 OpenSSH / FTPS / S3 / WebDAV 端到端测试 | **Not Run** | Environment | 遵循非破坏性原则未连接真实生产服务器 |

---

## 2. 实际测试覆盖盘点（零虚构百分比）

### 2.1 后端 Rust 覆盖（36 项单元测试，较 Phase 0 基线 +5 项）
- **已测模块（16 个）**：`commands.rs` (5)、`models.rs` (4)、`security.rs` (4)、`local_metrics.rs` (3)、`local_pty.rs` (3)、`protocols/sftp.rs` (3)、`protocols/webdav.rs` (3)、`protocols/ftp.rs` (2，已清零原盲区)、`protocols/s3.rs` (2)、`audit.rs` (1)、`known_hosts.rs` (1)、`local_fs.rs` (1)、`ssh_config.rs` (1)、`ssh_keys.rs` (1)、`storage.rs` (1)、`transfer.rs` (1)
- **零测试模块（4 个）**：`main.rs`、`lib.rs`、`error.rs`、`protocols/mod.rs`（均为入口胶水/错误枚举/Trait 定义）

### 2.2 前端 TypeScript 覆盖（18 项 Vitest 单测，较 Phase 0 基线 +5 项）
- **已测文件（5 个目标模块）**：`src/utils/security.ts`、`src/utils/terminalEnhance.ts`、`src/components/HostKeyModal.tsx`、`src/components/DialogModal.tsx`、`src/components/SiteModal.tsx`
- **零测试文件**：`src/main.tsx`、`src/App.tsx`、`src/api/tauri.ts`、`src/types/index.ts`、`src/utils/clipboard.ts` 及剩余 13 个 UI 组件

---

## 3. QA 结论
当前 Windows x64 宿主机可执行的全量自动化测试、类型检查、格式化、Clippy 零警告、生产构建产物核查与生产依赖安全审计 **100% Passed（0 失败）**，满足进入 Phase 10（独立代码质量审查）的前置条件。
