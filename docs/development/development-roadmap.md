# `xiaorui_FTP` — Phase 6 研发路线图 (`development-roadmap.md`)

> **治理模式**：EGM Mode B — Phase 6

## 1. 阶段执行依赖图

```mermaid
flowchart LR
    M0A["M0: TASK-001~002\nIPC 窗口/会话隔离修复"] --> M0Gate["M0 全量回归 + 审批门禁"]
    M0B["M0: TASK-003\nFTP 流式限流与超时"] --> M0Gate
    M0C["M0: TASK-004\nWin32 对齐 UB 与采样竞态"] --> M0Gate
    M0D["M0: TASK-005~006\nPTY 回收与 MoveFileExW"] --> M0Gate

    M0Gate -->|"用户审批通过"| M1A["M1: TASK-007~008\nFTP 单测 + 前端安全弹窗单测"]
    M0Gate -->|"用户审批通过"| M1B["M1: TASK-009~010\nVite xterm 拆包 + 切标签防串台/PTY 上限"]
    M0Gate -->|"用户审批通过"| M1C["M1: TASK-011~012\n发布脚本对齐 + 文档基线同步"]

    M1A --> M1Gate["M1 全量回归 → Phase 9 QA"]
    M1B --> M1Gate
    M1C --> M1Gate

    M1Gate -.->|"另行审批"| M2["M2 (v1.2+ 可选)\nTASK-OPT-001~004"]
```

## 2. 执行与回滚原则
1. **里程碑硬隔离**：Phase 8 仅允许先执行 `M0`，全部验证通过并汇报 `git diff --stat` 后暂停，待用户批准后再执行 `M1`。
2. **每任务限 1–3 模块**：单任务改动严格收口在 1–3 个关联文件内，禁止顺手重构无关代码。
3. **测试先/伴随落地**：每个 `Critical`/`High` 修复任务必须包含覆盖失败路径（越权拒绝、超限截断、并发竞态、子进程回收）的自动化测试。
4. **未批准项严格隔离**：`TASK-OPT-*`（代码签名 CI 接入、`Cargo.toml` 特性瘦身、断点续传/QoS、目录同步）不进入 `M0`/`M1`。
