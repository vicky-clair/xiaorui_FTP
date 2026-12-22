# `src/components/` — React UI Components Contract

## 1. Purpose & Responsibility
Houses all 16 presentation and interactive workflow components for both the main workbench window (`main`) and standalone terminal windows (`term-*`).

## 2. Component Inventory
| Component | Window Scope | Core Responsibility |
| :--- | :---: | :--- |
| `ErrorBoundary.tsx` | `main`, `term-*` | Top-level React error boundary preventing white-screen crashes with recovery UI |
| `TopBar.tsx` | `main` | Quick-connect URI bar (`Ctrl+K`), dual/single pane dropdown, monitor & theme toggles, new-site trigger |
| `SiteSidebar.tsx` | `main` | Grouped site list, online indicators, ProxyJump badges, JSON import/export, Host Keys / SSH Keys / `~/.ssh/config` / Audit Log entry points |
| `SiteModal.tsx` | `main` | Multi-protocol site creation/edit form (SFTP/FTPS/FTP/S3/WebDAV), S3 provider presets, ProxyJump config, SSH Agent status check |
| `FilePane.tsx` | `main` | Reusable local/remote file browser: clickable breadcrumb, disk switcher popover, column sorting, filter, context menu, drag-and-drop |
| `MonitorPanel.tsx` | `main` | Right-side real-time hardware monitor (Overview/CPU/GPU/Memory/Disk/Network tabs, SVG CPU trend chart, clickable disk navigation, directory stats) |
| `TransferDrawer.tsx` | `main` | Bottom concurrent upload/download queue with live speed/progress, cancel, and clear-finished controls |
| `TerminalDrawer.tsx` | `main`, `term-*` | Multi-tab `xterm.js` terminal (SSH PTY + local ConPTY/Unix PTY), WebGL/Unicode11 addons, search (`Ctrl+Shift+F`), Command Guard, fuzzy history modal (`Ctrl+Shift+H`), keyword highlight, OSC 7 follow, SSH local port-forward tunnels, `.log` export, multi-line paste confirmation |
| `StandaloneTerminalApp.tsx` | `term-*` | Root container for detached native OS terminal windows (remote SSH or local shell), supporting drag-and-drop SFTP upload |
| `EditorModal.tsx` | `main` | Lightweight online remote text editor (`Ctrl+S` save back, size-bounded by backend) |
| `DialogModal.tsx` | `main`, `term-*` | Cross-platform confirm/prompt dialog replacing native `window.prompt`/`window.confirm` |
| `HostKeyModal.tsx` | `main` | Explicit SSH host key verification dialog (unknown host SHA-256 fingerprint confirmation & MITM mismatch blocking alert) |
| `KnownHostsModal.tsx` | `main` | Management view for persisted `known_hosts.json` entries (inspect/remove) |
| `SshKeyManagerModal.tsx` | `main` | Scan `~/.ssh` public/private key metadata, generate Ed25519 keys with optional passphrase, deploy public key via pure SFTP |
| `SshConfigImportModal.tsx` | `main` | Discover and selectively import hosts from local `~/.ssh/config` (including `ProxyJump`) |
| `AuditLogModal.tsx` | `main` | Filter, inspect, and export sanitized local security audit logs (`audit.log.jsonl`) |

## 3. Testing Status
- **Automated component tests**: `src/components/SecurityModals.test.tsx` covers the 3 core pure-DOM security & validation modals (`HostKeyModal`, `DialogModal`, `SiteModal`) via `@testing-library/react` + `jsdom` (`devDependencies` only). Pure terminal security & enhancement logic used by `TerminalDrawer` is unit-tested in `src/utils/security.test.ts` and `src/utils/terminalEnhance.test.ts`.
