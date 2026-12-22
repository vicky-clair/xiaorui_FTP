# ADR-001：本机监控零子进程原生化与本地终端纯交互启动

- **状态**：`Accepted`（已落地并经 M0/v1.1.1 复核验证）
- **日期**：2026-12-22
- **关联需求**：`REQ-FUNC-006`, `REQ-FUNC-009`, `REQ-SEC-006`

## 1. 背景
旧版本在 Windows 本机监控（`local_server_metrics`）中每 6 秒使用 `CREATE_NO_WINDOW` 隐藏拉起 `powershell.exe -NoProfile -Command ...` 执行系统信息采集脚本，同时在 `local_pty.rs` 启动 Windows PowerShell 时传递 `-Command` 内联脚本。该行为导致无签名安装包在 `%LOCALAPPDATA%` 运行时触发卡巴斯基主动防御 `PDM:Trojan.Win32.Generic` 误报。

## 2. 决策
1. **Windows 本机监控**：直接复用 `Cargo.lock` 既有官方 `windows-sys 0.61`，仅调用只读标准 Win32 API（`kernel32.dll` / `iphlpapi.dll` / `advapi32.dll`），**严禁引入 `sysinfo` 的 `system` 特性**（避免向 PE 导入表引入 `ntapi` / `OpenProcess` / `ReadProcessMemory`），零子进程、零 WMI。
2. **Linux 本机监控**：直接读取 `/proc/*` 与 `libc::statvfs`，零 `sh` 子进程。
3. **macOS 本机监控**：`v1.1` 暂保持兼容回退实现（`OQ-006` 选 A），待具备 macOS 真机验证环境后再评估原生 `sysctl`/`statfs`。
4. **本地终端启动**：`local_pty.rs` 以纯交互模式启动 `powershell.exe -NoLogo` 与 `cmd.exe`，移除 `-Command` 与 `/K` 内联参数，依赖 ConPTY 原生 Unicode 管道。

## 3. 影响与权衡
- **正向收益**：彻底消除最主要的杀软行为启发式诱因；后续监控轮询耗时由 ~1.2s + ~80 MB 进程抖动降至 `<2 ms`（首次冷启动采样 120 ms 建立 CPU 基线）；`Cargo.lock` 零新增外部 crate。
- **待修复项（Phase 4 `GF-004`）**：需将 `sample_adapters` 缓冲区改为 8 字节对齐（`Vec<u64>`）、`extract_ipv4` 改用 `read_unaligned`，并串行化并发采样消除竞态。
- **权衡**：Windows 本机监控暂不采集需要 WMI/特权驱动的 ACPI 温度与独立 GPU 利用率（远端 SSH 监控不受影响）。
