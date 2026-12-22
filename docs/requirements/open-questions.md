# `xiaorui_FTP` — Phase 1 待决问题清单 (`open-questions.md`)

> **治理模式**：EGM Mode B — Phase 1（已于 2026-12-22 经用户按推荐方案确认）
> **说明**：以下 8 项问题均已按用户确认的推荐方案定稿，作为 Phase 2 技术调研与 Phase 3 架构设计的输入依据。

---

| 问题 ID | 关联需求 | 待决问题 | 可选方案 | 已确认决策 | 决策状态 |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `OQ-001` | `REQ-SEC-007` | **Windows 正式分发是否引入代码签名？采用何种方案？** | A. 开源免费签名（SignPath.io + GitHub Actions）<br>B. 云签名（Azure Trusted Signing / OV 证书）<br>C. 暂不签名，仅提供 SHA-256 + OpenTIP | **纳入方案 A/B 对比调研**（视开源资格与账号条件在 Phase 3/ADR 最终落定） | `Confirmed` |
| `OQ-002` | `REQ-FUNC-011`~`013` | **下一版本（`v1.1`）的产品定位？** | A. `v1.1` 聚焦质量、测试盲区补齐、文档收敛与签名分发；断点续传/限速/目录同步留到 `v1.2`<br>B. 在 `v1.1` 直接纳入断点续传与 QoS<br>C. 仅做治理与文档收敛 | **选 A**（`v1.1` 质量与安全加固，`v1.2` 演进大特性） | `Confirmed` |
| `OQ-003` | `REQ-NFR-003` | **`protocols/ftp.rs` 零单元测试缺口如何补齐？** | A. 补充纯单元解析与边界测试（零新增 crate）<br>B. 引入本地 mock FTP server<br>C. 暂不扩展 | **选 A**（纯单元测试，零新增重依赖） | `Confirmed` |
| `OQ-004` | `REQ-NFR-003` | **前端组件测试是否引入 `@testing-library/react`？** | A. 引入 devDependencies（仅测试期），优先覆盖核心安全弹窗与表单<br>B. 仅维持纯函数测试 | **选 A**（devDependencies 测试框架，零生产体积影响） | `Confirmed` |
| `OQ-005` | `REQ-NFR-006` | **Vite `xterm` chunk（504.21 kB）构建告警如何处理？** | A. `TerminalDrawer` / `@xterm/*` 动态 `import()` 懒加载<br>B. 拆细 `manualChunks`<br>C. 仅调高阈值 | **选 A**（动态懒加载，兼顾首屏性能与消除告警） | `Confirmed` |
| `OQ-006` | `REQ-NFR-007` | **macOS 本机监控是否需要同步改为纯原生 API？** | A. 保持当前 macOS `sh` 回退（`v1.1` 优先稳定）<br>B. 改用原生 `libc::sysctl` / `statfs` | **选 A**（`v1.1` 保持现状，后续有 macOS 验证机时再推进 B） | `Confirmed` |
| `OQ-007` | `REQ-NFR-004` | **是否统一 `build-release.ps1` 与 `build-release.sh`？** | A. 统一 `cargo fmt` + `clippy` + `cargo test` + `npm test` + `npm run build` + SHA-256<br>B. 保持现状 | **选 A**（两端门禁完全对齐） | `Confirmed` |
| `OQ-008` | `REQ-NFR-008` | **是否规划应用内自动更新（Tauri Updater）？** | A. `v1.1` 暂不引入（保持零后台联网与最小攻击面）<br>B. `v1.2+` 规划手动触发 + Ed25519 验签更新 | **选 A（`v1.1` 不引入），B 留作 `v1.2+` 候选** | `Confirmed` |
