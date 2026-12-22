# ADR-003：Windows 代码签名双路径接入与跨平台发布脚本对齐

- **状态**：`Accepted`（发布脚本对齐与文档同步已落地；代码签名待用户选定账号后按 `RFC-001` 接入）
- **日期**：2026-12-22
- **关联需求**：`REQ-SEC-007`, `REQ-NFR-004`, `REQ-NFR-005`, `REQ-SEC-008`（`OQ-001`, `OQ-007`）

## 1. 背景
1. 未签名的 Windows `.exe`/`.msi` 仍会面临 SmartScreen 与杀软云端低信誉提示；
2. 本地发布脚本 `scripts/build-release.ps1`（缺 `cargo fmt -- --check`）与 `scripts/build-release.sh`（缺 `npm test` 与 SHA-256 输出）门禁不一致；
3. `README.md`、`docs/DEVELOPMENT_PLAN.md`、`docs/security/THREAT_MODEL.md` 与现状存在文档漂移。

## 2. 决策（经 Phase 4 `GF-006` / `GF-010` 审查收敛）
1. **代码签名架构（拒绝 YAGNI 死代码 + 供应链隔离，`GF-006`）**：
   - **`v1.1` 不在 CI 中预埋双路径未验证签名分支**，先提供确定性 SHA-256 校验输出；
   - 待用户正式选定并开通**单一**签名服务（SignPath.io Foundation 或 Microsoft Azure Trusted Signing）后，再通过独立 PR 接入：仅限 `refs/tags/v*` 受保护 Environment Job 触发（严格隔离 `pull_request`）、全部 GitHub Actions 锁定至完整 Commit SHA，且正式 tag 发布若缺失签名凭证**强制 Fail-Hard（绝不静默降级发布未签名包）**。
2. **发布脚本门禁统一（`GF-010`）**：`build-release.ps1` 与 `build-release.sh` 统一按 `cargo fmt -- --check` → `cargo clippy --all-targets -- -D warnings` → `cargo test` → `npm test` → `npm run build` → `npx tauri build` → 输出体积与 SHA-256 的一致顺序执行（并在 `package.json` 评估提供共享 `verify` 入口减少三处漂移）。
3. **文档基线同步**：将 `README.md`、`docs/DEVELOPMENT_PLAN.md`、`docs/security/THREAT_MODEL.md` 与 Phase 0–5 实测事实对齐。

## 3. 影响与权衡
- **正向收益**：彻底消除跨平台本地构建与 CI 门禁差异；为代码签名提供即插即用的合规通道。
- **外部依赖**：代码签名的最终启用取决于用户选择开源 SignPath 审批或 Azure 账号配置（不阻塞 `v1.1` 其余质量改进里程碑）。
