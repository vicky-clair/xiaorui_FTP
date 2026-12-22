# `xiaorui_FTP` — Phase 4 独立 Goldfish 架构审查报告 (`goldfish-architecture-review.md`)

> **治理模式**：EGM Mode B — Phase 4（独立 Goldfish 架构审查）
> **审查方式**：3 个全新上下文、严格只读独立子智能体并行审查（`egm-design` 架构与安全压力批评家、`egm-codebase-details` 代码-文档一致性审计员、`egm-zoom-out` 简洁性与 YAGNI 架构师），**零既有文档修改、零源码修改**。
> **审查范围**：`docs/architecture/*.md`、`docs/adr/ADR-*.md`、`docs/security/THREAT_MODEL.md`、`docs/requirements/*.md`、`docs/research/*.md` 及对应真实源码。

---

## 1. 审查总览与严重度分布

| 严重度 | 数量 | 发现 ID |
| :---: | :---: | :--- |
| **Critical** | 1 | `GF-001` |
| **High** | 6 | `GF-002`, `GF-003`, `GF-004`, `GF-005`, `GF-006`, `GF-007` |
| **Medium** | 4 | `GF-008`, `GF-009`, `GF-010`, `GF-011` |
| **Low** | 3 | `GF-012`, `GF-013`, `GF-014` |
| **总计** | **14** | 均附真实 `file:line` 源码证据与可执行修复建议 |

### 已核实准确项（`egm-codebase-details` 确认无偏差）
- `src-tauri/src/lib.rs:111-180` 精确注册 **62** 个 IPC 命令，与 `src/api/tauri.ts` 1:1 对齐；
- `capabilities/default.json`（`main`）与 `capabilities/terminal.json`（`term-*`）权限清单与文档一致；
- `RemoteFs` Trait（8 个必选 + 7 个可选方法）、`local_metrics.rs` Windows/Linux 零子进程及无 `ntapi`/`OpenProcess` 导入、`local_pty.rs` 纯交互启动、`ftp.rs` 0 项单测基线均与文档描述一致。

---

## 2. 详细发现清单（按严重度降序）

### `[Critical]` `GF-001`：远端 SSH `term-*` 窗口可越权调用 `local_pty_open` 拉起本机宿主机 Shell
- **发现来源**：`egm-design`、`egm-codebase-details`（双审查者独立命中）
- **证据**：`src-tauri/src/commands.rs:1554-1575`（`local_pty_open`）、`commands.rs:1532`（`local_shell_history`）；与 `docs/architecture/system-architecture.md:39` 及 `docs/security/THREAT_MODEL.md:59` 声明的双窗口隔离边界矛盾。
- **根因**：`local_pty_open` 仅检查 `owner_window != "main" && !owner_window.starts_with("term-")`，未校验 `state.terminal_windows` 中该窗口是否确实绑定到 `"__local__"`；`local_shell_history` 则完全缺少窗口校验。
- **真实影响**：若暴露于不可信远端 PTY 输出的远端 SSH 独立终端窗口（`term-<uuid>`）被攻破，可直接调用 `local_pty_open` + `ssh_pty_write` 在宿主机启动 PowerShell/CMD/Bash 执行任意本地命令，并读取本机 Shell 历史，彻底击穿双窗口安全隔离。
- **建议修复**：在 `local_pty_open` 与 `local_shell_history` 中强制执行 `state.ensure_window_session_access(&window, "__local__", ...).await?;`。

---

### `[High]` `GF-002`：10 个 IPC 命令缺少窗口/会话归属校验且 `transfer://update` 全局广播
- **发现来源**：`egm-design`、`egm-codebase-details`（双审查者独立命中）
- **证据**：`src-tauri/src/commands.rs:235`（`list_sites`）、`:328`（`list_known_hosts`）、`:907`（`list_sessions`）、`:918`（`remote_list_dir`）、`:933`（`remote_mkdir`，同时缺少审计日志）、`:1333`（`list_transfers`）、`:1339`（`cancel_transfer`）、`:1352`（`clear_finished_transfers`）、`:1364`（`remote_server_metrics`）、`:1946`（`save_text_file`）；`src-tauri/src/transfer.rs:133, 179, 206, 245`（`app.emit` 全局广播）。
- **根因**：安全加固时遗漏了上述 10 个读写/控制命令的 `ensure_main_window` 或 `ensure_window_session_access` 守卫，`transfer://update` 未限定目标窗口。
- **真实影响**：任一 `term-*` 窗口可枚举全部站点与所有活跃 `session_id`、浏览/新建其他会话的远程目录、触发其他会话的远端指标采集、取消/清空全局传输队列，甚至借 `save_text_file` 覆写磁盘任意 `.txt`/`.log`/`.cast` 文件。
- **建议修复**：为 `list_sites`、`list_known_hosts`、`list_sessions`、`list_transfers`、`cancel_transfer`、`clear_finished_transfers` 添加 `ensure_main_window`；为 `remote_list_dir`、`remote_mkdir`（补审计日志）、`remote_server_metrics` 添加 `ensure_window_session_access`；收紧 `save_text_file` 路径授权；将 `transfer://update` 收窄为 `app.emit_to("main", ...)`。

---

### `[High]` `GF-003`：`FtpClient::read_bytes` 无上限全量缓冲导致 OOM DoS，且单 Mutex 无超时阻塞
- **发现来源**：`egm-design`、`egm-codebase-details`
- **证据**：`src-tauri/src/protocols/ftp.rs:106`、`:344-362`（`read_bytes`）、`:384-480`（`download_file`/`upload_file`）。
- **根因**：`read_bytes` 先调用 `ftp.retr_as_buffer(&norm)` 将整个远端文件加载进内存，事后才校验 `data.len() > max_bytes`；同时所有 FTP 操作共用单把 `Arc<Mutex<RustlsFtpStream>>` 且未设置底层 TCP 读写超时。
- **真实影响**：在线查看/编辑超大或恶意 FTP 文件可在触发 2 MB 上限前直接耗尽内存崩溃；长传输或卡死连接将无限期锁死同会话目录浏览并使取消操作失效。
- **建议修复**：改用 `ftp.retr` 流式 `take((max_bytes as u64) + 1)` 边读边截断；为 `RustlsFtpStream` 底层 socket 配置明确读写超时。

---

### `[High]` `GF-004`：`local_metrics.rs` 存在 Win32 未对齐指针解引用（Rust UB）与并发采样竞态
- **发现来源**：`egm-design`
- **证据**：`src-tauri/src/local_metrics.rs:344-354`（`extract_ipv4`）、`:365-395`（`sample_adapters`）、`:475-496`（`collect_windows`）、`:843-863`（`collect_linux`）。
- **根因**：
  1. `sample_adapters` 分配 1 字节对齐的 `Vec<u8>` 后强转为 `&*IP_ADAPTER_ADDRESSES_LH`（x64 需 8 字节对齐），`extract_ipv4` 将 2 字节对齐的 `*const SOCKADDR` 强转为 `&*SOCKADDR_IN`（需 4 字节对齐），均构成 Rust 未定义行为（UB）；
  2. `collect_windows` / `collect_linux` 在冷启动 120ms sleep 及 CPU/网卡采样间释放 `self.state` 锁，手动刷新与 6 秒定时轮询并发时可能竞态导致 `elapsed <= 0.01` 出现虚假 `0 B/s` 跌落。
- **真实影响**：在 LLVM 优化或严格对齐检查下触发 UB/崩溃风险；并发刷新时网速瞬间归零抖动。
- **建议修复**：`sample_adapters` 改用 `Vec<u64>`（保证 8 字节对齐），`extract_ipv4` 使用 `std::ptr::read_unaligned`；在 `LocalMetricsCollector` 中串行化采集或增加短 TTL（如 500ms）缓存。

---

### `[High]` `GF-005`：`open_local_pty` 部分失败泄漏子进程，且托盘退出/关闭主窗口未回收活跃 PTY 与隧道
- **发现来源**：`egm-design`
- **证据**：`src-tauri/src/local_pty.rs:985-1002`、`src-tauri/src/lib.rs:62, 88-107`。
- **根因**：`open_local_pty` 在 `spawn_command` 后若 `try_clone_reader()` / `take_writer()` 失败直接返回 `Err`，未对 `child` 调用 `kill()`/`wait()`；托盘 `"quit" => app.exit(0)` 及 `minimizeToTray == false` 关闭 `main` 时未向 `AppState` 下全部活跃 PTY/隧道发送关闭信号。
- **真实影响**：可能遗留孤儿 Shell 子进程或残留监听句柄。
- **建议修复**：在 `open_local_pty` 中用 RAII Drop Guard 托管 `child` 直到移交控制线程；在 `AppState` 新增 `shutdown_all()` 并接入托盘退出与主窗口销毁钩子。

---

### `[High]` `GF-006`：ADR-003 在 CI 预埋双路径代码签名属 YAGNI 死代码且引入供应链风险
- **发现来源**：`egm-zoom-out`、`egm-design`
- **证据**：`docs/adr/ADR-003-windows-code-signing-and-release-parity.md:13-22`、`.github/workflows/build-x64.yml:1-75`。
- **根因**：SignPath.io 与 Azure Trusted Signing 均为 `Unverified` 且 CI 拓扑完全不同，在未确认账号前同时预埋两条分支会产生无法测试的死代码；此外 `build-x64.yml` 在 `pull_request` 触发且 Action 使用可变 tag（`@v4`/`@v0`），若直接接入 OIDC 签名并在 tag 发布时“无感降级”，存在凭证暴露或静默发布未签名包的风险。
- **真实影响**：CI 维护复杂度翻倍且引入发布供应链隐患。
- **建议修复**：`v1.1` 先仅在 CI 增加确定性 SHA-256 输出；待实际选定并开通**单一**签名服务后，在独立 `refs/tags/v*` 受保护 Environment Job 中接入、将所有 Action 锁定到完整 Commit SHA，并对正式 tag 缺失签名凭证采用 Fail-Hard（绝不静默降级）。

---

### `[High]` `GF-007`：ADR-002 仅在 `App.tsx` 懒加载 `TerminalDrawer` 会被 `src/main.tsx` 静态导入击穿
- **发现来源**：`egm-zoom-out`、`egm-design`（双审查者独立命中）
- **证据**：`docs/adr/ADR-002-testing-and-chunk-optimization.md:16-17`、`src/main.tsx:9-12`、`src/components/StandaloneTerminalApp.tsx:12`、`vite.config.ts:19-28`。
- **根因**：`src/main.tsx:11` 静态导入 `StandaloneTerminalApp`，后者静态导入 `TerminalDrawer` 及全部 `@xterm/*`。因此仅在 `App.tsx` 中写 `React.lazy(() => import("./components/TerminalDrawer"))` 无法将 `xterm` 移出首屏静态依赖图，反而引入 `RISK-003`（`pendingCommand` 挂载竞态）。
- **真实影响**：首屏加载无任何实际收益，却增加异步挂载竞态复杂度。
- **建议修复**：两种清晰收敛方案二选一（Phase 5 拍板）：
  - **极简方案（推荐）**：仅在 `vite.config.ts` 将 `xterm` 拆分为 `xterm-core` 与 `xterm-addons`（3 行配置即可消除 504.21 kB > 500 kB 告警，零运行时复杂度、零 `RISK-003`）；
  - **彻底懒加载方案**：若确需优化首屏解析，必须在 `src/main.tsx` 入口层同时对 `App` 与 `StandaloneTerminalApp` 做 `React.lazy` 路由分包，并校验 `dist/index.html` 不预加载 `xterm-*`。

---

### `[Medium]` `GF-008`：Windows 原子文件替换退化为 `remove_file + rename`，存在配置丢失与 TOCTOU 风险
- **发现来源**：`egm-design`
- **证据**：`src-tauri/src/security.rs:124-142`（`commit_staging_file`）、`:241-277`（`write_private_file`）。
- **根因**：Windows 下目标文件已存在时回退为先 `remove_file(target)` 再 `rename(tmp, target)`。
- **真实影响**：两步之间若发生崩溃、断电或杀软瞬时锁文件，可能导致 `sites.json` 或 `known_hosts.json` 永久丢失，并产生符号链接 TOCTOU 窗口。
- **建议修复**：Windows 分支改用 `windows_sys::Win32::Storage::FileSystem::MoveFileExW`（`MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH`）实现单次原子替换。

---

### `[Medium]` `GF-009`：ADR-002 将 `TerminalDrawer` 纳入 `jsdom` 测试范围将导致高昂脆弱 Mock 成本
- **发现来源**：`egm-zoom-out`
- **证据**：`docs/adr/ADR-002-testing-and-chunk-optimization.md:11, 16`、`docs/requirements/requirements-analysis.md:77`。
- **根因**：`xterm.js` + WebGL + `ResizeObserver` 无法在 `jsdom` 中真实运行，强行测试 `TerminalDrawer` 需要大量脆弱 polyfill。
- **真实影响**：测试维护成本高且易产生虚假覆盖感。
- **建议修复**：明确将 `jsdom` + `@testing-library/react` 范围限定在纯 DOM 安全门禁与表单组件（`HostKeyModal`、`SiteModal`、`DialogModal`），终端安全逻辑继续由 `src/utils/terminalEnhance.test.ts` 纯函数测试保障。

---

### `[Medium]` `GF-010`：发布验证流水线在 CI、`build-release.ps1`、`build-release.sh` 三处重复易再次漂移
- **发现来源**：`egm-zoom-out`
- **证据**：`.github/workflows/build-x64.yml:45-75`、`scripts/build-release.ps1`、`scripts/build-release.sh`。
- **根因**：相同的 `fmt`/`clippy`/`cargo test`/`npm test`/`npm run build` 门禁分散在三个独立文件中。
- **建议修复**：至少在 `v1.1` 对齐两端脚本门禁并输出 SHA-256，或进一步抽取单一跨平台 `npm run verify`（Node `.mjs`）作为单一事实源。

---

### `[Medium]` `GF-011`：`commands.rs`（2,049 行）与 `App.tsx`（1,674 行）单体文件膨胀未立演进边界
- **发现来源**：`egm-zoom-out`
- **证据**：`src-tauri/src/commands.rs:1-2049`、`src/App.tsx:1-1674`。
- **建议修复**：`v1.1` 不做大爆炸重构（YAGNI），但在 `system-architecture.md` 约定 `v1.2+` 新增 IPC 域或大型面板必须落入独立子模块/Hook。

---

### `[Low]` `GF-012`：`AppState::ptys` 缺少数量上限，且切换 SSH 标签时慢监控回调可能串台覆盖
- **发现来源**：`egm-design`
- **证据**：`src-tauri/src/commands.rs:1554-1695`、`src/App.tsx:221-251`。
- **建议修复**：为活跃 PTY 增加每窗口/全局上限（如 16/32）；`fetchRemoteMetricsNow` 回调写入前复核 `activeSessionIdRef.current === sid`。

---

### `[Low]` `GF-013`：`Cargo.toml` 启用宽泛特性 `tokio/full` 与未说明用途的 `suppaftp/deprecated`
- **发现来源**：`egm-zoom-out`
- **证据**：`src-tauri/Cargo.toml:22, 41`。
- **建议修复**：将 `tokio` 收敛为实际使用的特性子集，并核实 `suppaftp/deprecated` 是否可移除。

---

### `[Low]` `GF-014`：Phase 3 文档 4 处措辞精度不足
- **发现来源**：`egm-codebase-details`、`egm-zoom-out`
- **证据**：
  1. `docs/architecture/ipc-and-protocol-contract.md:20` 写“本机监控零子进程”未限定 `(Windows/Linux)`（macOS 仍用 `sh -c`）；
  2. `docs/architecture/system-architecture.md:44` 引用的 CSP 被截断，遗漏了 `style-src 'unsafe-inline'`、`img-src 'self' data: blob:` 等生效指令（`tauri.conf.json:25`）；
  3. `docs/adr/ADR-001-zero-subprocess-native-local-metrics.md:17` 未说明首次冷启动 120ms sleep；
  4. `docs/architecture/ipc-and-protocol-contract.md:16` 遗漏 `disconnect_session` 的 `ensure_main_window` 与隧道清理说明。
- **建议修复**：在 Phase 5 统一修正上述 4 处文档措辞。
