# `xiaorui_FTP` — Phase 2 技术风险清单与缓解策略 (`technical-risks.md`)

> **治理模式**：EGM Mode B — Phase 2
> **范围**：聚焦 `v1.1` 质量/安全加固与跨平台发布过程中的核心技术与供应链风险。

---

| 风险 ID | 风险描述 | 严重度 | 发生概率 | 触发条件 / 影响面 | 缓解措施 | 验证状态 |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| `RISK-001` | **未签名安装包持续触发 SmartScreen 或杀软云信誉误报** | High | High | 未配置 Authenticode 签名前，新编译的 `.exe` 每次哈希变化均在安全软件云端处于“未知低信誉”状态 | 1. 已通过 `local_metrics.rs` 消除隐藏 PowerShell 行为误报；<br>2. NSIS 默认支持 `Program Files` 安装；<br>3. 推进 `OQ-001` 接入 SignPath.io 或 Azure Trusted Signing，并对正式版提交 Kaspersky OpenTIP 复核 | `Partially Mitigated`（代码签名 `Unverified`） |
| `RISK-002` | **前端组件测试中 WebView2 / Tauri 全局 API 与 `jsdom` 行为差异** | Medium | Medium | 组件直接访问 `window.__TAURI_INTERNALS__` 或 `ResizeObserver` / `matchMedia` 时在 `jsdom` 中抛错 | 强制所有组件通过 `src/api/tauri.ts` 调用 IPC 并在测试中 mock `../api/tauri`；在 Vitest setup 中统一补齐轻量 `ResizeObserver`/`matchMedia` polyfill | `Unverified`（待 M1 实测） |
| `RISK-003` | **`TerminalDrawer` 懒加载导致首开终端短暂闪烁或焦点丢失** | Low | Medium | `React.lazy` 异步加载 chunk 期间，外部触发「在此目录打开终端」可能早于组件挂载完成 | 保留外层轻量占位骨架与 `Suspense` fallback；确保 `pendingCommand` / 目录同步状态在 `TerminalDrawer` 挂载后可靠消费 | `Unverified`（待 M1 实测） |
| `RISK-004` | **npm `allowScripts` 策略跳过 `esbuild` postinstall 在异常平台失效** | Medium | Low | Phase 0 `npm ci` 日志提示 `esbuild@0.25.12` postinstall 被跳过；当前因 `@esbuild/win32-x64` 可选包就位而正常构建，但在特殊 CPU 架构或离线镜像下可能失效 | 保持 `package-lock.json` 完整锁定多平台 `@esbuild/*` optionalDependencies；CI 三平台构建持续验证 | `Observed`（Windows 实测通过，其余架构 CI 验证） |
| `RISK-005` | **Rust 依赖链（`russh 0.49` / `pageant 0.0.1` / `suppaftp 6.3`）上游安全或维护风险** | Medium | Medium | `pageant 0.0.1` 长期未更新且含 `.unwrap()`；`russh` 主版本迭代较快 | `sftp.rs` 已封装 `connect_safe_pageant()` 隔离 panic；CI 每周通过 Dependabot + `cargo-audit` + `cargo-deny` 监控 CVE；任何主版本升级严格走审批门禁 | `Mitigated (Ongoing)` |
| `RISK-006` | **Windows / Linux / macOS 条件编译分支失配导致跨平台 CI 失败** | Medium | Medium | `local_metrics.rs` 包含三套 `#[cfg(target_os = ...)]` 分支，本地 Windows 无法直接编译验证 Linux/macOS 分支 | 在改动 `local_metrics.rs` 或 `local_pty.rs` 时保持条件编译边界清晰、避免平台特有隐式类型假设，并依赖 `.github/workflows/build-x64.yml` 三平台矩阵全量验证 | `Unverified`（macOS/Linux 分支待 CI 实测） |
| `RISK-007` | **文档与代码再次发生漂移** | Low | High | 新增 IPC 命令、组件或测试后未同步更新架构文档与 README | Phase 7 在 `AGENTS.md` 中固化“变更 IPC/模块/测试数必须同步更新文档”的强制验收项，并在 Phase 12 执行漂移检查 | `Planned` |
