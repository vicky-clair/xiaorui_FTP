# `xiaorui_FTP` — Phase 9 已知问题与限制清单 (`known-issues.md`)

> **治理模式**：EGM Mode B — Phase 9（如实披露，绝不隐瞒未验证项或架构权衡）

| 编号 | 严重度 | 类别 | 描述与影响 | 缓解措施 / 后续计划 |
| :---: | :---: | :--- | :--- | :--- |
| `KI-001` | **Medium** | 分发与签名 | Windows 正式发布包尚未接入商业/开源 Authenticode 代码签名证书，首次下载安装仍可能触发 Windows Defender SmartScreen 未知发布者提示 | 提供完整 SHA-256 校验值、NSIS 支持 `Program Files` 安装；后续按 `TASK-OPT-001`（受保护 Tag Job + Fail-Hard）接入 SignPath.io 或 Azure Trusted Signing |
| `KI-002` | **Medium** | 跨平台验证 | 本次 `M0`/`M1` 修改中涉及的 Linux/macOS 条件编译分支（`local_metrics.rs`、`security.rs`、`scripts/build-release.sh`）尚未在 Linux/macOS 真机本地编译验证 | 推送至 GitHub 后由 `.github/workflows/build-x64.yml`（`ubuntu-22.04`、`macos-13`）全量验证 |
| `KI-003` | **Low** | 协议并发权衡 | `FtpClient` 单会话内共享一把 `Mutex<RustlsFtpStream>`，长文件传输期间同会话的目录列举会排队等待（已通过 `TASK-003` 30s TCP 读写超时避免永久死锁） | 大文件并发传输场景推荐使用 SFTP / S3 / WebDAV；`v1.2+` 可评估 FTP 独立数据连接池 |
| `KI-004` | **Low** | 平台监控差异 | macOS 本机监控（`local_metrics.rs::unix_fallback`）暂保留 `sh -c` 回退且仅提供基础 OS/核心数/总内存/磁盘信息 | 按 `OQ-006` 已确认 `v1.1` 保持现状，待有 macOS 验证机时重构为原生 `libc::sysctl` / `statfs` |
| `KI-005` | **Low** | 依赖特性与本地扫描工具 | `Cargo.toml` 中 `tokio/full` 与 `suppaftp/deprecated` 尚未收窄（已按 `GF-013` 延后至 `TASK-OPT-002`）；本机未安装 `cargo-audit` / `cargo-deny` CLI | CI `.github/workflows/security-scan.yml` 持续执行 RustSec 与 `cargo-deny` 门禁 |
