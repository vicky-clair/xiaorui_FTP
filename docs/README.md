# `docs/` — Engineering & Governance Documentation Index

## 1. Existing Documents & Freshness Status (Phase 0 Audit)
| Document | Purpose | Freshness vs. Current Codebase |
| :--- | :--- | :--- |
| [SITEMAP.md](./SITEMAP.md) | EGM Phase 0 Repository Knowledge Map (source of truth for Mode B governance) | **Current** (generated from live code & real verify output) |
| [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) | Historical architecture & developer guide | **Drifted** — omits `MonitorPanel`, `SshKeyManagerModal`, `SshConfigImportModal`, `local_metrics.rs`, `local_pty.rs`, `ssh_config.rs`, `ssh_keys.rs`, 17+ IPC commands; still cites old test counts (`22 Rust + 6 Vitest` vs. actual `31 Rust + 13 Vitest`) and outdated `capabilities/default.json` window list |
| [security/THREAT_MODEL.md](./security/THREAT_MODEL.md) | Security threat model, trust boundaries & mitigation matrix | **Mostly Current** — predates `local_metrics.rs` zero-subprocess Win32/procfs hardening |
| [COMPETITIVE_COMPARISON.md](./COMPETITIVE_COMPARISON.md) | Feature comparison against FlashFXP / SmartFTP / CuteFTP / Wing FTP Server | Reference / Product Marketing |

## 2. Upcoming EGM Mode B Directories (Not Yet Created)
Per `egm-13-phase-cheatsheet.md`, subsequent governance phases will populate:
- Phase 1: `docs/requirements/`
- Phase 2: `docs/research/`
- Phase 3: `docs/architecture/`, `docs/adr/`
- Phase 4–5: `docs/audits/`
- Phase 6: `docs/development/`
- Phase 9: `docs/qa/`
- Phase 11: `docs/release/`
