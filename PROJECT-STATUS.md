# `xiaorui_FTP` — 项目治理状态总览 (`PROJECT-STATUS.md`)

> **治理框架**：EGM Mode B（13 阶段完整工程治理）
> **最后更新**：2026-12-22
> **当前代码基线**：`main` @ `4f854f2`（尚未修改源码）

---

## 1. EGM 13 阶段进度看板

| 阶段 | 名称 | 状态 | 核心产物 |
| :---: | :--- | :---: | :--- |
| **Phase 0** | 知识地图盘点（只读） | **Completed** | [docs/SITEMAP.md](docs/SITEMAP.md) + 6 份目录 `README.md` |
| **Phase 1** | 需求分析 | **Completed** | [requirements-analysis.md](docs/requirements/requirements-analysis.md), [feature-list.md](docs/requirements/feature-list.md), [open-questions.md](docs/requirements/open-questions.md) |
| **Phase 2** | 技术调研与风险分析 | **Completed** | [technology-research.md](docs/research/technology-research.md), [technology-comparison.md](docs/research/technology-comparison.md), [technical-risks.md](docs/research/technical-risks.md) |
| **Phase 3** | 正式技术架构与 ADR | **Completed** | [system-architecture.md](docs/architecture/system-architecture.md), [ipc-and-protocol-contract.md](docs/architecture/ipc-and-protocol-contract.md), `ADR-001..003` |
| **Phase 4** | 独立 Goldfish 架构审查 | **Completed** | [goldfish-architecture-review.md](docs/audits/goldfish-architecture-review.md)（3 独立审查者，14 项实证发现） |
| **Phase 5** | 审查决议与基线收敛 | **Completed** | [review-resolution.md](docs/audits/review-resolution.md), 本文件 |
| **Phase 6** | 研发路线图与任务拆解 | **Completed** | [milestones.md](docs/development/milestones.md), [development-roadmap.md](docs/development/development-roadmap.md), [task-breakdown.md](docs/development/task-breakdown.md) |
| **Phase 7** | Agent 工程规范 | **Completed** | [AGENTS.md](AGENTS.md)（20 节完整工程规范） |
| **Phase 8** | 受控里程碑执行 | **Completed (`M0` + `M1`)** | `M0`（`TASK-001`~`006`）与 `M1`（`TASK-007`~`012`）全部落地并全量验证通过（36 Rust + 18 Vitest，Vite 0 告警） |
| **Phase 9** | 质量保障 QA | **Completed** | [test-plan.md](docs/qa/test-plan.md), [test-report.md](docs/qa/test-report.md), [known-issues.md](docs/qa/known-issues.md) |
| **Phase 10** | 独立代码质量审查 | **Completed** | [code-quality-report.md](docs/audits/code-quality-report.md)（15 维度，**0 Critical / 0 High**，6 Medium / 9 Low） |
| **Phase 11** | 发布准备与交付 | **Completed** | [release-checklist.md](docs/release/release-checklist.md)（`CONDITIONAL GO`）, [release-notes.md](docs/release/release-notes.md), [deployment-guide.md](docs/release/deployment-guide.md) |
| **Phase 12** | 架构与文档漂移检查 | **Completed** | [architecture-drift-report.md](docs/audits/architecture-drift-report.md)（**0 Unapproved Drift**） |
| **Phase 13** | 下一版本迭代规划 | **Completed** | [next-version-requirements.md](docs/requirements/next-version-requirements.md), [next-version-plan.md](docs/development/next-version-plan.md) |

---

## 2. 当前实测构建与测试基线（Phase 0 实测）

- **前端（Node.js）**：`npm ci` Passed · `vitest run` **13/13 Passed** · `tsc && vite build` Passed · `npm audit` **0 vulnerabilities**
- **后端（Rust）**：`cargo check` Passed · `cargo clippy` Passed（0 warnings）· `cargo test` **31/31 Passed**

---

## 3. 待执行高优安全与稳定性项（`Accepted`，Phase 8 M0 优先修复）

1. **`GF-001` [Critical]**：`local_pty_open` / `local_shell_history` 补齐 `"__local__"` 窗口绑定校验
2. **`GF-002` [High]**：补齐 10 个遗漏 IPC 的窗口/会话归属校验、`remote_mkdir` 审计日志与 `transfer://update` 目标窗口收窄
3. **`GF-003` [High]**：`FtpClient::read_bytes` 流式 `max_bytes` 截断防 OOM + TCP 读写超时
4. **`GF-004` [High]**：`local_metrics.rs` 消除 Win32 未对齐指针 UB（`Vec<u64>` + `read_unaligned`）与并发采样竞态
5. **`GF-005` [High]**：`open_local_pty` RAII 防子进程泄漏 + 退出时回收全部活跃 PTY 与隧道
6. **`GF-008` [Medium]**：Windows 原子文件替换改用 `MoveFileExW`
