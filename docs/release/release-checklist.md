# `xiaorui_FTP` — Phase 11 发布就绪检查表 (`release-checklist.md`)

> **治理模式**：EGM Mode B — Phase 11（发布准备与交付）
> **目标版本**：`v1.1.0`（质量、安全与杀软友好加固版）
> **检查日期**：2026-12-22
> **重要红线**：本阶段仅完成发布就绪评估与交付文档，**绝不擅自执行 `git commit`、`git tag`、`git push` 或公开 Release 发布**。

---

## 1. 13 项发布就绪检查表

| # | 检查维度 | 状态 | 核实证据与说明 |
| :---: | :--- | :---: | :--- |
| 1 | **里程碑与任务完成度** | **Pass** | `M0`（`TASK-001`~`006`）与 `M1`（`TASK-007`~`012`）全部 12 项已完成；未批准 `TASK-OPT-001`~`004` 严格隔离未触碰 |
| 2 | **Rust 格式与 Clippy 门禁** | **Pass** | `cargo fmt -- --check` 0 diffs；`cargo clippy --all-targets -- -D warnings` 0 warnings / 0 errors |
| 3 | **Rust 自动化单元测试** | **Pass** | `cargo test` **36 passed / 0 failed**（含窗口越权、PTY 回收与配额、FTP 截断与解析、并发原生监控、`MoveFileExW` 原子提交） |
| 4 | **前端类型检查与 Vitest 单测** | **Pass** | `npx tsc --noEmit` 0 errors；`CI=true npm test` 3 files / **18 passed / 0 failed** |
| 5 | **前端生产构建与产物卫生** | **Pass** | `npm run build` 0 告警（`xterm-core` 332.62 kB / `xterm-addons` 171.26 kB）；`dist/index.html` 零内联脚本与外链 |
| 6 | **依赖与供应链安全审计** | **Conditional** | `npm audit --omit=dev --audit-level=high` **0 vulnerabilities**；`cargo-audit` / `cargo-deny` 本机未安装（`Not Run`），须在推送后由 CI `security-scan.yml` 放行 |
| 7 | **独立代码质量审查（Phase 10）** | **Pass** | [code-quality-report.md](../audits/code-quality-report.md)：**`0 Critical` / `0 High`**；6 项 Medium 与 9 项 Low 已透明披露并计划纳入 `v1.1.1`/`v1.2` |
| 8 | **数据兼容与无损升级保障** | **Pass** | `com.xiaorui.ftp` 标识与 Keyring 服务名未变；Windows 原子写升级为 `MoveFileExW`；旧版 `sites.json` 兼容单测通过 |
| 9 | **杀软友好性与 PE 元信息** | **Pass** | Windows/Linux 本机监控零子进程且无 `ntapi`/`OpenProcess`；本地终端纯交互启动；PE 元信息完整；NSIS 支持 `both`（`Program Files`） |
| 10 | **发布脚本与校验和输出** | **Pass** | `scripts/build-release.ps1`（AST 0 错）与 `scripts/build-release.sh` 统一 4 阶段门禁与 SHA-256 输出 |
| 11 | **文档与安全基线同步** | **Pass** | `README.md`、`SECURITY.md`、`DEVELOPMENT_PLAN.md`、`THREAT_MODEL.md`、`AGENTS.md` 与 `docs/qa/*` 均已更新对齐 |
| 12 | **三平台 CI 矩阵与 Release 产物构建** | **Conditional** | 当前仅完成 Windows x64 本地开发测试；`v1.1.0` 正式 Release 安装包尚未重新打 tag 构建，Linux/macOS 条件编译分支须经 `.github/workflows/build-x64.yml` 矩阵验证 |
| 13 | **代码签名与发布审批门禁** | **Conditional** | 开源自构建包暂未接入商业/SignPath Authenticode 证书（`KI-001`），分发须附 SHA-256 校验值；等待用户明确审批后再执行提交、打标签与构建发布 |

---

## 2. 发布决策结论（Honest GO / NO-GO）

- **结论**：**`CONDITIONAL GO`（有条件放行）**
- **本地 Windows 测试构建**：**GO**（可直接运行 `npm run release:win64` 生成新版 `v1.1` 安装包进行本机实测）。
- **面向公网正式发布（Tag `v1.1.0`）前置条件**：
  1. 同步将 `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` 版本号从 `1.0.0` 升至 `1.1.0`（需用户批准）；
  2. 推送至 GitHub 并确认 `build-x64.yml`（Windows / macOS / Linux 三端）与 `security-scan.yml`（`cargo-audit` / `cargo-deny` / CodeQL / Gitleaks / SBOM）全绿；
  3. 明确披露 [known-issues.md](../qa/known-issues.md)（特别是未签名 SmartScreen 提示与 6 项 Medium 边界项）。
