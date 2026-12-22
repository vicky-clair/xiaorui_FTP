# ADR-002：`v1.1` 测试盲区补齐与 Vite `xterm` 懒加载拆包

- **状态**：`Accepted`（已落地并经 M1/v1.1.1 复核验证）
- **日期**：2026-12-22
- **关联需求**：`REQ-NFR-003`, `REQ-NFR-006`（`OQ-003`, `OQ-004`, `OQ-005`）

## 1. 背景
Phase 0 盘点显示三个明确质量与构建缺口：
1. `src-tauri/src/protocols/ftp.rs` 存在 `0` 项单元测试；
2. 前端 16 个 React 组件（含 `HostKeyModal`、`SiteModal`、`TerminalDrawer`）无自动化 UI 回归测试；
3. Vite 生产构建中 `xterm` chunk 达 `504.21 kB`，超过默认 500 kB 告警阈值且在主窗口首屏即被静态加载。

## 2. 决策（经 Phase 4 `GF-007` / `GF-009` 审查收敛）
1. **FTP 协议测试**：在 `src-tauri/src/protocols/ftp.rs` 中抽离纯解析与路径边界辅助函数并编写单元测试，**不引入任何外部 mock FTP server crate**（零新增 `Cargo.lock` 依赖）；同步修复 `read_bytes` 流式 `max_bytes` 截断与 socket 超时（`GF-003`）。
2. **前端组件测试（收窄范围，`GF-009`）**：在 `package.json` 的 `devDependencies` 中引入 `@testing-library/react`（MIT）、`@testing-library/jest-dom`（MIT）与 `jsdom`（MIT），通过 `vi.mock("../api/tauri")` 隔离 Tauri IPC，**严格限定覆盖纯 DOM 安全门禁与表单组件**（`HostKeyModal`、`SiteModal`、`DialogModal`）；`TerminalDrawer` 的安全逻辑继续由纯函数单测（`src/utils/terminalEnhance.test.ts`）保障，不在 `jsdom` 中脆弱模拟 `xterm`/WebGL。
3. **Vite `xterm` 拆包（极简方案，`GF-007`）**：仅在 `vite.config.ts` 中将 `xterm` `manualChunks` 拆分为 `xterm-core`（`@xterm/xterm`）与 `xterm-addons`（`@xterm/addon-*`），3 行配置即可消除 >500 kB 构建告警，**不在 `v1.1` 引入 `React.lazy(TerminalDrawer)`**（避免被 `src/main.tsx` 静态导入击穿或引入 `RISK-003` 挂载竞态）。

## 3. 影响与权衡
- **正向收益**：零运行时复杂度、零 `RISK-003` 竞态、构建零告警，高价值安全弹窗与 FTP 解析获得稳定回归保护。
