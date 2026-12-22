# `xiaorui_FTP` — Phase 6 里程碑规划 (`milestones.md`)

> **治理模式**：EGM Mode B — Phase 6（研发路线图与任务拆解，未修改任何源码）
> **输入依据**：[review-resolution.md](../audits/review-resolution.md) · `ADR-001..003`

---

## 里程碑总览 (`M0` ~ `M2`)

| 里程碑 | 名称 | 目标版本 | 包含任务 | 门禁验收标准 |
| :---: | :--- | :---: | :--- | :--- |
| **M0** | **安全红线、内存安全与资源生命周期修复** | `v1.1`（核心） | `TASK-001` ~ `TASK-006` | 全部 `Critical`/`High` 安全与 UB 发现清零；新增针对性 Rust 单元测试全部通过；`cargo fmt --check` + `cargo clippy --all-targets -- -D warnings` + `cargo test` + `npm test` + `npm run build` 全绿；**完成后硬暂停等待审批再进 M1** |
| **M1** | **测试盲区补齐、Vite 拆包、脚本对齐与文档收敛** | `v1.1`（收口） | `TASK-007` ~ `TASK-012` | `ftp.rs` 单元测试通过；前端纯 DOM 安全弹窗单测通过（零生产包增长）；Vite 构建零 >500 kB 告警；Windows/Unix 发布脚本门禁一致；历史文档与代码 100% 同步 |
| **M2** | **可选演进特性与外部依赖项（独立隔离）** | `v1.2+`（未批准） | `TASK-OPT-001` ~ `TASK-OPT-004` | 仅在用户另行明确审批后方可启动，不阻塞 `v1.1` 发布 |
