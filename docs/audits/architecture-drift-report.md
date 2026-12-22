# `xiaorui_FTP` — Phase 12 架构与文档漂移检查报告 (`architecture-drift-report.md`)

> **治理模式**：EGM Mode B — Phase 12（架构与文档漂移检查，**严格只读，零代码修改、零既有文档修改**）
> **检查日期**：2026-12-22
> **检查基线**：当前工作区代码（`M0` + `M1` 完成态）vs. Phase 0–7 架构/ADR/目录契约文档

---

## 1. 漂移分类总览

| 分类 | 数量 | 说明 |
| :--- | :---: | :--- |
| **`Unapproved Drift`（未批准架构漂移）** | **0** | 零越权依赖、零未批准 `TASK-OPT-*` 执行、零未经审批的架构改动 |
| **`Approved Change`（已批准合规变更）** | **12** | `TASK-001`~`TASK-012` 全部严格符合 `ADR-001..003` 与 Phase 5 决议 |
| **`Documentation Drift`（文档滞后漂移）** | **6** | Phase 0/3 阶段文档仍保留 M0/M1 执行前的测试数或状态注记 |
| **`Implementation Gap`（轻微实现缺口）** | **2** | 源自 Phase 10 审查发现的 2 处安全对称性边界项（`CQR-004`、`CQR-007`） |
| **`Unverified`（待跨平台/CI 实测项）** | **3** | Linux/macOS 编译、CI `cargo-audit`/`cargo-deny`、新版 `.exe` 真机杀软复测 |

---

## 2. 逐项核实清单

### 2.1 `Unapproved Drift`（0 项）
- 核实 `src-tauri/Cargo.toml`、`src-tauri/Cargo.lock`、`src-tauri/capabilities/default.json`、`src-tauri/capabilities/terminal.json`：**零改动**。
- 核实 `package.json`：仅在 `devDependencies` 新增已批准的 `@testing-library/react`、`@testing-library/jest-dom`、`jsdom`（全 MIT，零生产依赖变化）。
- 核实 `TASK-OPT-001`~`004`：全部保持未触碰状态。

### 2.2 `Approved Change`（12 项）
- `M0`（`TASK-001`~`006`）：IPC 窗口/会话隔离、`transfer://update` 定向推送、FTP 流式截断与 30s 超时、Win32 `Vec<u64>`/`read_unaligned` 与 500ms 串行缓存、PTY `ChildGuard` 与 `shutdown_all()`、Windows `MoveFileExW` 原子替换 — 均与 `ADR-001..002` 及 `review-resolution.md` 一致。
- `M1`（`TASK-007`~`012`）：`ftp.rs` `parse_ftp_list_entries` 单测、`SecurityModals.test.tsx` 纯 DOM 单测、`vite.config.ts` `xterm-core`/`xterm-addons` 拆包、PTY 配额与 `fetchRemoteMetricsNow` 防串台、`build-release.ps1`/`.sh` 对齐、`README.md`/`DEVELOPMENT_PLAN.md`/`THREAT_MODEL.md` 同步 — 均与已批准任务拆解一致。

### 2.3 `Documentation Drift`（6 项 — 仅记录，本次 Phase 12 零编辑）
| 编号 | 文件 | 实际漂移内容 |
| :---: | :--- | :--- |
| `DD-01` | `docs/SITEMAP.md` | 仍记录 Phase 0 盘点基线（`31 项 Rust / 13 项 Vitest`、`xterm` >500 kB 告警及未修复的 `GAP-01`/`02`/`04`），实际已升级为 `36 Rust / 18 Vitest` 且 `GAP-01`/`02`/`04` 已收敛 |
| `DD-02` | `src/components/README.md` | 第 3 节仍写 `0 / 16` 组件测试；实际已新增 `SecurityModals.test.tsx` 覆盖 3 个纯 DOM 安全组件 |
| `DD-03` | `src-tauri/src/protocols/README.md` | 仍写 `ftp.rs` 有 `0` 项单元测试；实际已有 `2` 项单元测试 |
| `DD-04` | `src-tauri/README.md` | 模块单测数仍为旧基线（`commands.rs: 2` → 实测 `5`；`protocols/: 8` → 实测 `10`） |
| `DD-05` | `scripts/README.md` | 仍标注 `build-release.ps1` 缺 `cargo fmt`、`build-release.sh` 缺 `npm test` 与 SHA-256；两端现已完全对齐 |
| `DD-06` | `docs/architecture/ipc-and-protocol-contract.md` | 第 1 节括号注记仍写 `remote_list_dir / remote_mkdir 窗口守卫补齐已纳入 GF-002 待执行`（实际已在 `M0` 落地）；另 `ADR-001..003` 头部状态仍为 `Proposed` |

### 2.4 `Implementation Gap`（2 项 — 归入 `v1.1.1` 迭代计划）
| 编号 | 位置 | 缺口说明 |
| :---: | :--- | :--- |
| `IG-01` | `src-tauri/src/commands.rs:1503` | `local_server_metrics` 尚未与 `local_pty_open` 对称补充 `ensure_window_session_access("__local__")`（Phase 10 `CQR-007`） |
| `IG-02` | `src-tauri/src/protocols/ftp.rs:270` | `FtpClient::remove` 递归删除尚未复用 `parse_ftp_list_entries` 过滤恶意文件名（Phase 10 `CQR-004`） |

### 2.5 `Unverified`（3 项）
1. `ubuntu-22.04` / `macos-13` 条件编译分支与 `scripts/build-release.sh` 实机运行（待 CI `build-x64.yml` 验证）；
2. `cargo-audit` / `cargo-deny` 本地未安装（待 CI `security-scan.yml` 验证）；
3. 基于 `M0` + `M1` 代码重新构建的 `v1.1` `.exe` 安装包在卡巴斯基无排除项环境下的真机运行复测。
