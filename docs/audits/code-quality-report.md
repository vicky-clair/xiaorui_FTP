# `xiaorui_FTP` — Phase 10 独立代码质量审查报告 (`code-quality-report.md`)

> **治理模式**：EGM Mode B — Phase 10（独立代码质量审查，**零代码修改**）
> **审查方式**：2 个全新上下文、严格只读独立子智能体并行审查（`egm-codebase-details` 负责 Rust 后端、`egm-design` 负责前端/构建/发布脚本），按 15 维度与精确文件/符号级测试覆盖盘点。
> **总体结论**：**`0 Critical` / `0 High`**（所有 `M0` + `M1` 核心安全与稳定性修复均经独立复核通过；识别出 `6 Medium` + `9 Low` 项可进一步打磨的边界改进点）。

---

## 1. 15 维度代码质量评估矩阵

| # | 审查维度 | 评级 | 关键核实结论 |
| :---: | :--- | :---: | :--- |
| 1 | **功能正确性与边界条件** | Good | `M0`/`M1` 全部核心逻辑正确；发现 `sample_adapters` 3 次溢出落空（`CQR-001`）与 FTP 超限中止控制通道残余回复（`CQR-003`） |
| 2 | **安全与窗口/会话信任边界** | Strong | `GF-001`/`GF-002` 修复彻底；发现 `FtpClient::remove` 递归删除未复用 `parse_ftp_list_entries`（`CQR-004`）与 `local_server_metrics` 缺 `"__local__"` 守卫（`CQR-007`） |
| 3 | **Unsafe / FFI 对齐与内存安全** | Good | `Vec<u64>`、`read_unaligned`、`MibIfTableGuard`、`MoveFileExW` 均安全；仅 `CQR-001` 需补 `!ok` 提前返回 |
| 4 | **并发、锁顺序与异步竞态** | Good | `TransferManager` 无死锁，`LocalMetricsCollector` 串行化 + 500ms 缓存干净；发现主窗口关闭异步 `shutdown_all` 竞态（`CQR-002`）、`loadRemoteDir` 切标签竞态（`CQR-005`）与 `App.tsx` 监听器挂载竞态（`CQR-006`） |
| 5 | **资源与子进程生命周期** | Good | `ChildGuard` 与托盘退出回收有效；`CQR-002` 需在非最小化主窗口关闭时同样 `prevent_close()` 后 await `shutdown_all()` |
| 6 | **错误处理与零 Panic 韧性** | Strong | 生产请求与网络路径零 `unwrap()`/`expect()`（仅 `lib.rs` 应用启动宏 `.expect(...)`） |
| 7 | **数据完整性与原子写入** | Strong | Windows `MoveFileExW(MOVEFILE_REPLACE_EXISTING \| MOVEFILE_WRITE_THROUGH)` 与 `.part` 清理验证通过 |
| 8 | **性能与资源配额保护** | Strong | PTY 16 KB 分片 / 1 MB/s 限流 / 单窗 16 全局 32 配额（`CQR-008` 建议写锁内二次复核）、500ms 监控防抖、10 MB 导出上限均就位 |
| 9 | **React 生命周期与前端健壮性** | Good | `fetchRemoteMetricsNow` 切标签防串台生效；`CQR-005`、`CQR-006`、`CQR-010`、`CQR-011`、`CQR-013` 记录为中低优改进项 |
| 10 | **前端安全与输入校验** | Strong | `HostKeyModal` 禁静默覆盖、`DialogModal` 替代原生弹窗、`SiteModal` 前置校验均有效；`CQR-012` 建议 `handleRemoteChmod` 改严格正则 `/^[0-7]{3,4}$/` |
| 11 | **构建产物与 Bundle 卫生** | Strong | `vite.config.ts` 拆分 `xterm-core`（332.62 kB）与 `xterm-addons`（171.26 kB），0 >500 kB 告警；`dist/index.html` 零内联脚本与外链 |
| 12 | **依赖与供应链卫生** | Strong | 新增 `@testing-library/react`、`@testing-library/jest-dom`、`jsdom` 严格位于 `devDependencies`（MIT），生产依赖 `0` 变化、`0` 漏洞，`Cargo.lock` 零新增 crate |
| 13 | **发布脚本一致性与 CI 对齐** | Good | `build-release.ps1` 与 `build-release.sh` 4 阶段门禁已对齐；`CQR-014` 建议 `ps1` 退出前恢复 `$env:CI` |
| 14 | **可维护性与模块边界** | Acceptable | `commands.rs`（2,327 行）与 `App.tsx`（1,678 行）按 `AGENTS.md` §12 在 `v1.1` 保持稳定，自 `v1.2+` 执行 Boy-Scout Rule 拆分子模块 |
| 15 | **测试质量与覆盖诚实性** | Good | 后端 36 项 + 前端 18 项全部通过（零虚构覆盖率 `%`）；`CQR-015` 建议扩展 `SiteModal` 多协议校验用例 |

---

## 2. 审查发现清单（`0 Critical` / `0 High` / `6 Medium` / `9 Low`）

### Medium（6 项）

| ID | 位置 | 根因与真实影响 | 建议修复 |
| :---: | :--- | :--- | :--- |
| `CQR-001` | `src-tauri/src/local_metrics.rs:350-380` | `sample_adapters` 3 次重试均遇 `ERROR_BUFFER_OVERFLOW` 时循环正常退出并落入 `unsafe` 解引用未填充缓冲区 | 新增 `let mut ok = false;`，仅 `ret == NO_ERROR` 时置 `true` 并 `break`，循环后 `!ok` 立即返回 `(Vec::new(), None)` |
| `CQR-002` | `src-tauri/src/lib.rs:106-113` | `minimize_to_tray == false` 关闭 `main` 时未调用 `api.prevent_close()` 而 fire-and-forget `spawn(shutdown_all())`，可能进程先退出泄漏 PTY 或留下僵尸 `term-*` 窗口 | 与托盘 `"quit"` 一致：调用 `api.prevent_close()`，在 `spawn` 中 `await state.shutdown_all().await` 后调用 `app_handle.exit(0)` |
| `CQR-003` | `src-tauri/src/protocols/ftp.rs:332-371` | `read_bytes` 在 `ftp.retr` 回调中因 `TooLarge` 提前返回 `Err` 会跳过 `finalize_retr_stream`/`ABOR`，可能导致同会话控制通道后续指令回复错位 | 优先 `ftp.size(&norm)` 预检超限即拒；超限时改用 `retr_as_stream` + `ftp.abort(stream)` 保持控制通道同步 |
| `CQR-004` | `src-tauri/src/protocols/ftp.rs:270-288` | `FtpClient::remove` 递归删除未复用 `parse_ftp_list_entries`，未过滤含 `/`、`\` 或控制字符的恶意 LIST 条目名 | 在 `FtpClient::remove` 中直接复用 `parse_ftp_list_entries(&dir, &lines)` |
| `CQR-005` | `src/App.tsx:365-380` | `loadRemoteDir` 未在 `await` 后校验 `activeSessionIdRef.current === sessionId` 与递增请求序号，慢会话响应可能覆盖新标签目录列表 | 增加 `remoteListSeqRef` 递增序号与 `activeSessionIdRef.current === sessionId` 复核 |
| `CQR-006` | `src/App.tsx:383-468` | `onTransferUpdate` 与 `onDragDropEvent` 异步注册监听器缺少 `disposed` 标志，StrictMode 双挂载或早卸载可能残留重复监听器 | 在两个 `useEffect` 中增加 `let disposed = false;`，卸载后若 Promise 才返回立即调用返回的 `unlisten()` |

### Low（9 项）

| ID | 位置 | 简述 |
| :---: | :--- | :--- |
| `CQR-007` | `src-tauri/src/commands.rs:1503-1509` | `local_server_metrics` 补齐 `ensure_window_session_access(&window, "__local__", ...)` 与 `local_pty_open` 保持对称 |
| `CQR-008` | `src-tauri/src/commands.rs:1661-1765` | `local_pty_open`/`ssh_pty_open` 在 `ptys.write().await` 插入前二次复核配额，消除高并发 TOCTOU |
| `CQR-009` | `src-tauri/src/protocols/ftp.rs:133-166` | `FtpClient::connect` 将 `pass` 改为 `zeroize::Zeroizing::new(...)` 确保握手提前失败时也清零内存 |
| `CQR-010` | `src/App.tsx:547-568` | `handleDisconnect` 将副作用移出 `setSessions` updater 回调 |
| `CQR-011` | `src/App.tsx:220-262, 337-339` | 调整 `activeSessionIdRef` 同步时机并隔离 `metricsLoading` 跨模式重置 |
| `CQR-012` | `src/App.tsx:849-853` | `handleRemoteChmod` 用 `/^[0-7]{3,4}$/` 严格校验八进制权限输入 |
| `CQR-013` | `src/components/DialogModal.tsx:68-75` | `Escape` `useEffect` 增加依赖数组避免每次按键重绑监听器 |
| `CQR-014` | `scripts/build-release.ps1:37` | `npm test` 结束后在 `finally` 中恢复 `$env:CI` 环境变量 |
| `CQR-015` | `src/components/SecurityModals.test.tsx:182-193` | 补充 `SiteModal` 端口范围、S3/WebDAV/ProxyJump 校验与正向提交测试，并在 `afterEach` 调用 `vi.clearAllMocks()` |

---

## 3. 精确文件与符号级测试覆盖清单（零虚构 `%`）

### 3.1 Rust 后端（36 项单元测试）
- **已测符号**：
  - `commands.rs` (5)：`collect_local_upload_plan`, `unregister_terminal_window`, `check_window_session_access`, `shutdown_all`, `ensure_pty_quota`
  - `models.rs` (4)：`normalize_remote_path`, `parse_quick_connect_uri` (SFTP/ProxyJump/S3)
  - `security.rs` (4)：`validate_remote_path_no_control`, `sanitize_local_filename`, `resolve_safe_download_path`, `commit_staging_file`, `ensure_safe_local_delete_target`
  - `local_metrics.rs` (3)：`compute_cpu_percentages`, `compute_rate_bps`, `format_windows_os_name`, `LocalMetricsCollector::collect`（含 4 线程并发缓存测试）
  - `local_pty.rs` (3)：`list_local_shells`, `build_shell_command`, `parse_windows_terminal_settings_json`, `parse_shell_history_bytes`
  - `protocols/sftp.rs` (3)、`protocols/webdav.rs` (3)、`protocols/ftp.rs` (2：`read_bounded_stream`, `parse_ftp_list_entries`)、`protocols/s3.rs` (2)
  - `audit.rs` (1)、`known_hosts.rs` (1)、`local_fs.rs` (1)、`ssh_config.rs` (1)、`ssh_keys.rs` (1)、`storage.rs` (1)、`transfer.rs` (1)
- **零单测符号**：`main.rs`、`lib.rs`、`error.rs`、`protocols/mod.rs`，以及依赖真实 `WebviewWindow`/`AppHandle`/网络 Socket 的 IPC 与协议连接入口。

### 3.2 前端 TypeScript（18 项 Vitest 单测）
- **已测符号**：
  - `src/utils/security.ts` (6)：`parseHostKeyError`, `containsControlChars`, `buildSafeCdCommand`, `buildSafeInsertPath`, `isDangerousMultilinePaste`
  - `src/utils/terminalEnhance.ts` (7)：`matchDangerousCommand`, `isSensitiveCommand`, `isPasswordPromptLine`, `encodeTerminalPaste`, `parseOsc7Path`, `highlightTerminalText`, `hasIncompleteAnsiTail`, `parseOsc52Write`, `detectTerminalOs`, `buildOsCdCommand`, `formatBatchScriptForOs`, `buildAsciinemaV2`
  - `src/components/{HostKeyModal,DialogModal,SiteModal}.tsx` (5)：未知/变更指纹、Confirm/Prompt/Escape、SFTP 空主机拦截
- **零单测文件**：`src/App.tsx`、`src/main.tsx`、`src/api/tauri.ts`、`src/types/index.ts`、`src/utils/clipboard.ts` 及剩余 13 个 UI 组件。
