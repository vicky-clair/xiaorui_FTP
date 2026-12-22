# `xiaorui_FTP` — Phase 2 技术方案对比表 (`technology-comparison.md`)

> **治理模式**：EGM Mode B — Phase 2（每个关键技术决策均提供 ≥2 个候选方案、含许可证与优缺点对比）

---

## 决策 1：Windows 代码签名方案 (`REQ-SEC-007` / `OQ-001`)

| 维度 | 方案 A：SignPath.io Foundation（开源免费） | 方案 B：Microsoft Azure Trusted Signing | 方案 C：传统 OV/EV USB 硬件令牌证书 |
| :--- | :--- | :--- | :--- |
| **适用前提** | 公开开源项目、OSI 许可证、通过人工审核 (`Unverified`) | 企业或符合条件的开发者 Azure 账号 (`Unverified`) | 商业实体认证 + 邮寄硬件 USB Key |
| **成本** | 免费（开源计划） | 按月订阅（云 HSM，约 \$9.99/月起，`Unverified`） | 数百美元/年 |
| **CI/CD 自动化** | 原生支持 GitHub Actions 签名审批流 | 原生支持 GitHub Actions OIDC 无密钥签名 | 极难自动化（需本地物理插拔 USB Key） |
| **SmartScreen / 杀软信誉** | 使用受信任根证书，快速建立信誉 (`Unverified`) | 微软直签，SmartScreen 即时信任 (`Unverified`) | EV 证书即时信任；OV 需积累下载量 |
| **推荐结论** | **开源分发首选**（零成本、CI 友好） | **商业/广泛终端分发首选**（微软生态信任度最高） | 不推荐（维护与 CI 成本高） |

---

## 决策 2：前端组件测试 DOM 环境 (`REQ-NFR-003` / `OQ-004`)

| 维度 | 方案 A：`@testing-library/react` + `jsdom` | 方案 B：`@testing-library/react` + `happy-dom` | 方案 C：仅维持纯函数测试（现状） |
| :--- | :--- | :--- | :--- |
| **许可证** | MIT + MIT | MIT + MIT | — |
| **DOM 规范保真度** | 高（社区最成熟、事件与焦点行为贴近浏览器） | 较高（个别边缘 DOM/CSS API 存在差异） | 无 DOM 覆盖 |
| **执行速度** | 快（几十个组件用例通常 1–3 秒） | 更快（约快 30%–50%） | 最快 |
| **生产包影响** | 零（仅 `devDependencies`） | 零（仅 `devDependencies`） | 零 |
| **推荐结论** | **推荐（默认首选）**：稳定可靠，与 Vitest 5 / React 19 兼容性最好 | 备选（适合超大规模组件套件） | 不足（16 个安全/核心 UI 组件零回归保护） |

---

## 决策 3：`protocols/ftp.rs` 自动化测试策略 (`REQ-NFR-003` / `OQ-003`)

| 维度 | 方案 A：纯函数抽离 + 单元边界测试 | 方案 B：引入进程内 Mock FTP Server (`libunftp`) |
| :--- | :--- | :--- |
| **新增依赖** | **0 个 crate**（`Cargo.lock` 零变化） | 新增数十个传递依赖（增加编译时间与供应链审计面） |
| **覆盖范围** | LIST 解析、符号链接识别、路径拼装、CRLF/控制字符拦截、递归删目录保护 | 完整 TCP 控制/数据通道交互 |
| **CI 稳定性** | 100% 确定性（无端口冲突、无防火墙弹窗） | 偶发端口占用或 Windows 防火墙拦截风险 |
| **推荐结论** | **`v1.1` 首选**（零依赖膨胀、高确定性） | 留作 `v1.2+` 集成回归专项评估 |

---

## 决策 4：Vite `xterm` Chunk 体积告警优化 (`REQ-NFR-006` / `OQ-005`)

| 维度 | 方案 A：`React.lazy` 懒加载 `TerminalDrawer` + 拆分 `xterm-core`/`xterm-addons` | 方案 B：仅拆分 `manualChunks`（仍静态导入） | 方案 C：仅调高 `chunkSizeWarningLimit` |
| :--- | :--- | :--- | :--- |
| **首屏加载性能** | **最优**（未打开终端时不下载/解析 500 kB 终端引擎） | 无改善（首屏仍全部加载） | 无改善 |
| **构建告警消除** | 彻底消除（单 chunk < 500 kB） | 可消除（但可能接近阈值） | 仅掩盖告警 |
| **实现复杂度** | 低（`App.tsx` 加 `Suspense` + `vite.config.ts` 拆包） | 极低 | 极低 |
| **推荐结论** | **推荐**（兼顾真实性能收益与干净构建输出） | 次选 | 不推荐 |

---

## 决策 5：发布脚本跨平台对齐 (`REQ-NFR-004` / `OQ-007`)

| 维度 | 方案 A：对齐 `build-release.ps1` 与 `build-release.sh` | 方案 B：完全依赖 GitHub Actions，移除本地脚本 |
| :--- | :--- | :--- |
| **本地可复现性** | 高（开发者本机一键跑完与 CI 一致的门禁并获得 SHA-256） | 弱（本地调试安装测试不便） |
| **维护成本** | 极低（两脚本均 < 60 行） | 低 |
| **推荐结论** | **推荐**（保留并统一两端门禁与 SHA-256 输出） | 不推荐 |
