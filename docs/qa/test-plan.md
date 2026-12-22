# `xiaorui_FTP` — Phase 9 质量保障测试计划 (`test-plan.md`)

> **治理模式**：EGM Mode B — Phase 9（质量保障 QA）
> **安全与数据隔离原则**：全部自动化测试均采用**非破坏性策略**，后端文件系统/凭据/审计/已知主机测试均在 `std::env::temp_dir()` 唯一 UUID 临时目录中执行并自动清理，**严禁触碰用户真实 `sites.json`、`known_hosts.json`、系统凭据库或线上生产服务器**。

---

## 1. 测试范围与分层策略

| 测试层级 | 目标域 | 覆盖重点 | 执行方式 |
| :--- | :--- | :--- | :--- |
| **Rust 后端单元测试** | `src-tauri/src/*.rs`、`protocols/*.rs` | 窗口/会话越权隔离（含防远端 `term-*` 拉起本机 Shell）、PTY 配额上限与全量回收、FTP 流式 `max_bytes` 截断防 OOM 与 LIST 恶意名过滤、Win32/procfs 零子进程本机监控并发防竞态、Host Key Fail Secure、`.part` 原子提交（`MoveFileExW`）、路径穿越与保留设备名拦截、审计日志脱敏、旧版 `sites.json` 兼容、SSH 密钥/配置解析 | `cargo test`（36 项） |
| **前端纯函数单元测试** | `src/utils/security.ts`, `terminalEnhance.ts` | Host Key 结构化报错解析、终端 `cd`/路径插入注入拦截、多行粘贴检测、Command Guard 高危指令拦截、OSC 7 目录解析、敏感历史脱敏、ANSI 安全关键词高亮 | `CI=true npm test`（13 项） |
| **前端纯 DOM 安全弹窗测试** | `HostKeyModal`, `DialogModal`, `SiteModal` | 首次未知指纹显式确认、指纹变更阻断且无一键覆盖按钮、Confirm/Prompt/Escape 交互、空主机前置表单拦截（`@testing-library/react` + `jsdom`，不模拟 `xterm`/WebGL） | `CI=true npm test`（5 项） |
| **静态分析与构建产物检查** | 全栈源码与 `dist/` | `tsc --noEmit`、`vite build` chunk 体积与 `dist/index.html` 无内联/外链脚本、`cargo fmt -- --check`、`cargo clippy --all-targets -- -D warnings`、`npm audit --omit=dev --audit-level=high`、发布脚本语法校验 | 本地命令 + CI |
| **三平台真实集成与人工验收** | Windows / macOS / Linux x64 | 真机安装测试（NSIS `Program Files` 安装）、卡巴斯基/Defender 无行为误报复测、真实 OpenSSH/FTPS/S3/WebDAV 端到端回归 | GitHub Actions 矩阵 + 人工验收 |

---

## 2. 准出标准（QA Exit Criteria）
1. 所有已执行自动化测试与静态检查 `0` 失败、`0` 警告；
2. 生产依赖安全审计 `0` 高危/严重漏洞；
3. 所有未在本地执行的跨平台或工具受限项（如 `cargo-audit`、`cargo-deny`、macOS/Linux 构建）均如实标注 `Not Run` 或 `Blocked`，并在 `known-issues.md` 中透明披露。
