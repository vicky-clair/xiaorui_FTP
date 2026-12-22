# `xiaorui_FTP` — 安装、升级与发布部署指南 (`deployment-guide.md`)

> **治理模式**：EGM Mode B — Phase 11

---

## 1. 终端用户安装与升级指南

### 1.1 Windows x64（推荐方式）
1. **核验安装包 SHA-256**（PowerShell）：
   ```powershell
   Get-FileHash -Algorithm SHA256 .\xiaorui_FTP_1.1.0_x64-setup.exe
   ```
2. **首次安装 / 从旧版 `AppData\Local` 迁移至 `Program Files`**：
   - 如此前通过旧版 `currentUser` 安装在 `C:\Users\<用户>\AppData\Local\xiaorui_FTP\`，建议先彻底退出右下角托盘图标，在 Windows「设置 → 应用 → 已安装的应用」卸载旧版（**不会丢失任何站点、指纹或密码**），再运行新版安装包并选择 **“为所有用户安装（`Program Files`）”**。
   - 如需原地覆盖当前用户安装，退出托盘旧版后直接运行新版并选“仅为当前用户安装”即可。
3. **数据位置说明**：站点配置（`sites.json`）、主机指纹（`known_hosts.json`）、偏好（`settings.json`）与审计日志（`audit.log.jsonl`）均独立保存于 `%APPDATA%\com.xiaorui.ftp`，密码安全托管于 Windows 凭据管理器（服务名 `com.xiaorui.ftp`）。

### 1.2 macOS / Linux x64
- **macOS**：挂载 `.dmg` 并将 `xiaorui_FTP.app` 拖入 `/Applications`；核验 `shasum -a 256`。
- **Linux**：安装 `.deb` 或赋予 `.AppImage` 可执行权限；核验 `sha256sum`。

---

## 2. 维护者本地构建与回滚流程

### 2.1 一键构建 Release 安装包
```powershell
# Windows x64（自动运行 fmt + clippy + cargo test + npm test + vite build + tauri build + SHA-256）
npm run release:win64
```
```bash
# macOS / Linux x64
bash scripts/build-release.sh
```

### 2.2 安全回滚指引
- 若新版在目标环境出现回归问题：
  1. 卸载新版安装包并重新安装上一稳定版安装包；
  2. 因 `com.xiaorui.ftp` 数据格式向后兼容，用户站点与凭据无需迁移即可直接恢复使用；
  3. 源码侧可通过 `git revert <commit>` 精确回滚单个原子提交。

### 2.3 正式公开发布审批门禁
- 执行版本升号（`1.0.0` → `1.1.0`）、`git commit`、`git tag v1.1.0` 与 `git push` 前**必须先获项目负责人明确批准**，并确认 `.github/workflows/build-x64.yml` 与 `security-scan.yml` 全绿。
