# `AGENTS.md` — `xiaorui_FTP` Agent 工程规范（20 节标准）

> **治理模式**：EGM Mode B — Phase 7 产物
> **适用对象**：所有在本仓库执行检索、审查、编码、测试与发布的 AI Agent 与人类工程师。

---

## 1. 项目身份与使命
`xiaorui_FTP` 是基于 **Rust + Tauri v2 + React 19 + TypeScript** 构建的原生 x64 跨平台（Windows / macOS / Linux）文件传输与 SSH/本地终端桌面工作台，核心承诺为「极简界面、纯 Rust 现代加密栈（零 OpenSSL）、零信任安全边界、零杀软行为误报」。

## 2. 仓库知识地图（单一事实源）
执行任何变更前，先查阅以下权威索引，严禁仅凭猜测修改代码：
- 全局地图与实测基线：[docs/SITEMAP.md](docs/SITEMAP.md)
- 系统架构与 62 个 IPC 契约：[docs/architecture/system-architecture.md](docs/architecture/system-architecture.md)、[docs/architecture/ipc-and-protocol-contract.md](docs/architecture/ipc-and-protocol-contract.md)
- 威胁模型与安全边界：[docs/security/THREAT_MODEL.md](docs/security/THREAT_MODEL.md)、[SECURITY.md](SECURITY.md)
- 决策记录与当前路线图：`docs/adr/ADR-*.md`、[docs/development/task-breakdown.md](docs/development/task-breakdown.md)、[PROJECT-STATUS.md](PROJECT-STATUS.md)

## 3. 技术栈与运行时不变量
- **前端**：React 19 + TypeScript 5.8 (`strict: true`) + Vite 6 + `@xterm/xterm` 6 + Vitest 5。
- **后端**：Rust 2021 + Tauri v2 + Tokio + `russh` + `rustls` + `suppaftp` + `reqwest` + `keyring` + `portable-pty` + `arboard` + `windows-sys` / `libc`。
- **永久不变量**：应用标识与 OS Keyring 服务名永久保持 `com.xiaorui.ftp`，确保升级覆盖安装绝不丢失用户站点、指纹与密码。

## 4. Agent 分工体系（主编码与辅助 Agent）
| 角色 | 职责边界 | 权限 |
| :--- | :--- | :--- |
| **主编码 Agent（Primary）** | 负责理解需求、制定计划、按已批准 `TASK-ID` 实施代码与单测变更、运行全量验证与交付汇报 | 读写（受里程碑与审批门禁约束） |
| **独立架构/代码审查 Agent（Goldfish：`egm-design` / `egm-codebase-details` / `egm-zoom-out`）** | 在 Phase 4 与 Phase 10 中以**全新隔离上下文**执行客观审查，交叉核对文档与源码 | **严格只读** |
| **调研 Agent（`research`）** | 大范围只读源码/依赖调研，避免污染主上下文 | **严格只读** |

## 5. EGM 13 阶段治理与里程碑边界
- 遵循 `egm-13-phase-cheatsheet.md`（Phase 0 → Phase 13），**每个里程碑边界必须硬暂停**（例如 Phase 8 仅执行已批准的 `M0` → 全量验证 → 汇报 `git diff --stat` → 等待用户审批后再进入 `M1`）。
- 未经明确审批的可选任务（`TASK-OPT-*`）严禁顺手执行。

## 6. 硬红线（不可逾越）
1. **绝不伪造结果**：所有命令状态如实标注 `Passed` / `Failed` / `Blocked` / `Not Run`，严禁编造测试覆盖率百分比。
2. **绝不把待写代码项标为 `Resolved`**：计划中的代码修复在未落地并验证前只能标 `Accepted`。
3. **绝不触碰真实用户数据或宿主机安全配置**：不修改杀毒软件白名单，不对真实 `sites.json`/`known_hosts.json` 或生产服务器执行破坏性测试（单测必须使用 `std::env::temp_dir()` 隔离目录）。
4. **绝不静默降级安全边界**：凭据库不可用时报错不降级明文；SSH 指纹变化阻断不静默覆盖；`known_hosts.json` 损坏时 Fail Secure 拒绝连接。
5. **绝不恢复后台隐藏 Shell 探测**：Windows/Linux 本机监控禁止拉起 `powershell.exe` / `cmd.exe` / `sh` 或引入 `ntapi` / `OpenProcess` / `ReadProcessMemory`。

## 7. 强制审批门禁
以下操作必须事先获得用户明确批准：
- 主版本依赖升级（`isSemVerMajor: true`）或新增生产期重型依赖；
- 架构/ADR 变更与启动新里程碑（`M0` → `M1` → `M2`）；
- `git commit`、`git push`、打 `v*` Tag 或发布 Release 制品；
- 任何需要接入外部云账号/密钥的操作（如代码签名）。

## 8. 安全与信任边界规范
- **双窗口隔离**：`main`（`capabilities/default.json`）与 `term-*`（`capabilities/terminal.json`）严格隔离；所有涉及全局状态、站点、本地删改、传输队列管理的 IPC 必须调用 `ensure_main_window`；所有绑定会话或本地终端的 IPC 必须调用 `ensure_window_session_access`（本地终端固定绑定 `"__local__"`）。
- **路径与原子写**：所有远端路径必须经 `validate_remote_path_no_control` 校验；所有下载采用 `.part` 同目录暂存并原子提交（Windows 使用 `MoveFileExW(MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`）。
- **敏感内存**：所有承载密码/密钥/Token 的结构体必须手写脱敏 `Debug` 并在 `Drop` 中执行 `zeroize::Zeroize`。

## 9. Rust 后端编码规范 (`src-tauri/`)
- 零 `unwrap()` / `expect()` 于生产请求与网络路径（第三方存在 panic 风险的库须封装隔离，如 `connect_safe_pageant`）。
- 所有 `unsafe` 块必须附 `// SAFETY:` 注释，严格保证 FFI 结构体指针满足类型对齐要求（如 Win32 API 缓冲区使用 `Vec<u64>` 或 `read_unaligned`）并使用 RAII Guard 释放系统内存与子进程句柄。
- 必须通过 `cargo fmt -- --check` 与 `cargo clippy --all-targets -- -D warnings`。

## 10. 前端编码规范 (`src/`)
- 所有后端调用必须统一经由 [src/api/tauri.ts](src/api/tauri.ts)，禁止在组件内散落裸 `invoke("...")`。
- 禁止使用浏览器原生 `window.alert` / `window.confirm` / `window.prompt`，统一使用 `DialogModal`。
- 异步轮询与请求（如监控指标）在 `await` 返回后必须复核当前活跃会话 ID，防止切标签竞态串台。

## 11. IPC 与协议契约纪律
- 新增、删除或修改任何 `#[tauri::command]` 时，必须同步更新：`src-tauri/src/lib.rs` 注册表、`src/api/tauri.ts` 封装、`src/types/index.ts` 类型及 [docs/architecture/ipc-and-protocol-contract.md](docs/architecture/ipc-and-protocol-contract.md)。
- `RemoteFs` 协议适配器对不支持的能力必须返回 `AppError::Unsupported`，且下载/读取必须流式受 `max_bytes` 与超时约束。

## 12. 模块演进规范（Boy-Scout Rule）
- `v1.1` 不对现有 `commands.rs` 与 `App.tsx` 做无收益大爆炸重构；
- 自 `v1.2+` 起，新增独立业务 IPC 域或大型面板必须落入独立子模块（`src-tauri/src/commands/<domain>.rs` 或独立 React Hook），不再向单体文件无限追加。

## 13. 依赖与供应链策略
- Rust 依赖必须满足 [src-tauri/deny.toml](src-tauri/deny.toml)（仅限 crates.io、禁止通配符版本、允许列表内 OSI 许可证）。
- 前端优先零新增生产依赖；测试框架仅限 `devDependencies`（MIT/Apache-2.0/ISC）。
- 每次提交前核对 `git diff --stat`，确认无意外改动 `package.json`、`package-lock.json`、`Cargo.toml`、`Cargo.lock` 或 `capabilities/*.json`。

## 14. 测试与覆盖率规范
- 每个 `Critical` / `High` 修复必须附带覆盖**失败路径与边界条件**的自动化测试。
- 前端纯 DOM 安全弹窗（`HostKeyModal`、`SiteModal`、`DialogModal`）使用 `@testing-library/react` + `jsdom`；终端纯逻辑由 `src/utils/terminalEnhance.test.ts` 保障，不在 `jsdom` 中脆弱模拟 `xterm`/WebGL。
- 汇报测试覆盖率时仅列举“已测文件/符号 vs. 零测试文件/符号”，严禁编造百分比。

## 15. 验证命令与 CI 门禁对齐
执行自动化测试时**必须设置 `CI=true`**（防止 Vitest 进入交互监听挂起）：
```powershell
# 前端验证
$env:CI="true"; npx tsc --noEmit && npm test && npm run build && npm audit --omit=dev --audit-level=high
# 后端验证（在 src-tauri 目录）
cargo fmt -- --check && cargo clippy --all-targets -- -D warnings && cargo test
```

## 16. 杀软友好性与发布打包规范
- 保持 `tauri.conf.json` 中完整 PE 版本元信息（`publisher`/`copyright`/`shortDescription`）与 NSIS `installMode: "both"`。
- `local_pty.rs` 仅以纯交互模式启动白名单 Shell（不注入 `-Command` / `/K`）。
- 正式发布若引入代码签名，必须在独立的 `refs/tags/v*` 受保护 Environment Job 中运行、Action 锁定至完整 Commit SHA，且缺失凭证时 Fail-Hard（绝不静默降级）。

## 17. 文档同步与防漂移
- 变更目录结构、IPC 数量、安全边界或自动化测试数量后，须同步更新对应目录 `README.md`、`docs/SITEMAP.md`、`docs/security/THREAT_MODEL.md` 与 `PROJECT-STATUS.md`。

## 18. Git 与分支规范
- 遵循 Conventional Commits 风格（如 `fix(security): ...`、`test(ftp): ...`、`docs(egm): ...`）。
- 每次改动保持小步、原子、可回滚；未经用户明确要求不执行 `git commit` 或 `git push`。

## 19. 异常处理与升级机制
- 遇到环境阻塞（如缺少目标平台 SDK、外部账号权限未就绪、CI 密钥缺失），如实标记 `Blocked` 并向用户说明根因，**严禁绕过安全门禁或跳过测试**。

## 20. 强制任务交付报告模板
每次里程碑或任务包完成后，必须按以下结构汇报：
```markdown
### 交付摘要
- **已完成任务**：`TASK-xxx`, `TASK-yyy`
- **修改文件清单**：（`git diff --stat` 真实结果）

### 实测验证结果
| 检查项 | 状态 | 实测输出摘要 |
| :--- | :---: | :--- |
| `npx tsc --noEmit` | Passed / Failed / Not Run | ... |
| `npm test` (`CI=true`) | Passed / Failed / Not Run | ... |
| `npm run build` | Passed / Failed / Not Run | ... |
| `cargo fmt -- --check` | Passed / Failed / Not Run | ... |
| `cargo clippy --all-targets -- -D warnings` | Passed / Failed / Not Run | ... |
| `cargo test` | Passed / Failed / Not Run | ... |

### 未决项、残余风险与下一步建议
- ...
```
