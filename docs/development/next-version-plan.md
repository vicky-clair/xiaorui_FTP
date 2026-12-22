# `xiaorui_FTP` — Phase 13 下一版本研发计划 (`next-version-plan.md`)

> **治理模式**：EGM Mode B — Phase 13
> **关联需求**：[next-version-requirements.md](../requirements/next-version-requirements.md)

---

## 1. 版本迭代节奏规划

```mermaid
flowchart LR
    V110["v1.1.0 发布收口\n审批提交 + CI 矩阵 + 正式打 Tag"] --> V111["v1.1.1 补丁版 (1-2 天)\nNV-BUG-001~007 + 6 处文档漂移清零"]
    V111 --> V120["v1.2.0 功能增强版\nNV-ENH-001~004 (断点续传/QoS/macOS原生)\n+ RFC-001 代码签名 + RFC-002 子模块拆分"]
    V120 --> V130["v1.3.0 生态演进版\nRFC-003 目录增量同步 + 可选手动验签更新"]
```

---

## 2. 分版本里程碑与门禁

### 2.1 近期立即项：`v1.1.0` 正式收口（需用户审批）
- 审阅并提交当前 EGM Phase 0–13 + `M0` + `M1` 全部变更（`git commit`）；
- 可选同步升版本号（`1.0.0` → `1.1.0`）并推送至 GitHub，验证 `.github/workflows/build-x64.yml`（Win/macOS/Linux）与 `security-scan.yml`（`cargo-audit`/`cargo-deny`/CodeQL/Gitleaks/SBOM）全绿；
- 本地运行 `npm run release:win64` 生成新版 `xiaorui_FTP_x64-setup.exe` 进行卡巴斯基无排除项真机复测。

### 2.2 补丁迭代：`v1.1.1`（质量零瑕疵收敛）
- **范围**：`NV-BUG-001` ~ `NV-BUG-007`（Phase 10 全部 6 Medium + 9 Low + Phase 12 6 处文档漂移）；
- **退出标准**：新增对应失败路径单测，Rust + 前端 + CI 三平台全绿，零文档漂移。

### 2.3 核心演进：`v1.2.0`（传输能力与企业级信任跃升）
- **前置门禁**：先完成 `RFC-001`（单一代码签名选型与账号就绪）与断点续传/QoS 专项 ADR 审批；
- **执行策略**：严格遵循 `RFC-002` Boy-Scout Rule，新 IPC 域落入 `src-tauri/src/commands/<domain>.rs`，前端新面板状态落入独立 Custom Hook；
- **验证标准**：大文件中断恢复、令牌桶限速精度、三平台原生零子进程监控与签名包 SmartScreen/杀软复测全部通过。

### 2.4 远期规划：`v1.3.0`
- 在 `v1.2.0` 稳定后，按 `RFC-003` 启动目录差异对比/增量同步与（可选）手动触发 Ed25519 验签更新器设计。
