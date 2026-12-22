# `src/` — Frontend Application Contract (React 19 + TypeScript + Vite)

## 1. Purpose & Responsibility
`src/` contains the entire desktop UI rendered inside Tauri v2 WebView windows. It coordinates:
- Main file-transfer workbench (`App.tsx`) for dual-pane / single-pane browsing, site management, transfer queue, local/remote system monitoring, and docked/maximized terminal sessions;
- Standalone native terminal window (`StandaloneTerminalApp.tsx`) routed via `?mode=terminal` in `main.tsx`;
- Strictly typed Tauri IPC client (`api/tauri.ts`) and shared domain models (`types/index.ts`);
- Pure, DOM-decoupled security and terminal enhancement utilities (`utils/`).

## 2. Subdirectory Map
| Path | Responsibility | Tests Present |
| :--- | :--- | :--- |
| `src/main.tsx` | React root mount & window mode router (`?mode=terminal` → `StandaloneTerminalApp`, else `App`) wrapped in `ErrorBoundary` | None |
| `src/App.tsx` | Main workbench state orchestration, session tabs, dual-pane layout, drag-and-drop upload, monitor polling, status bar | None |
| `src/api/tauri.ts` | Single typed wrapper around all 62 Tauri `invoke(...)` commands and 3 event streams (`transfer://update`, `pty://data`, `pty://exit`) | None |
| `src/types/index.ts` | TypeScript interfaces mirroring `src-tauri/src/models.rs` + byte/time formatting helpers | None |
| `src/components/` | 16 React UI components & modals (see [components/README.md](./components/README.md)) | None |
| `src/utils/clipboard.ts` | Native OS clipboard wrapper via Rust `arboard` IPC with Web Clipboard fallback | None |
| `src/utils/security.ts` | Structured SSH Host Key error parsing, safe terminal `cd`/path quoting, control-char & multi-line paste detection | `src/utils/security.test.ts` |
| `src/utils/terminalEnhance.ts` | Command Guard dangerous-command detector, sensitive history filter, OSC 7 parser, ANSI-safe keyword highlighter | `src/utils/terminalEnhance.test.ts` |
| `src/styles/app.css` | Light/Dark theme tokens, layout grid, modal/drawer/terminal styling | N/A |

## 3. Architectural Boundaries & Invariants
- **Single IPC Gateway**: Components MUST invoke backend commands through `src/api/tauri.ts` rather than calling `@tauri-apps/api/core::invoke` directly with raw command strings.
- **No Sensitive Credential Persistence in Frontend**: Passwords, passphrases, and tokens are transient form inputs only; persistence is delegated exclusively to Rust OS Keyring (`src-tauri/src/storage.rs`).
- **Window Isolation**: Standalone terminal windows (`term-*`) only have `terminal-capability` and are blocked by the Rust backend from invoking main-window-only commands (site CRUD, local delete, settings).
- **Typecheck Coverage**: `tsconfig.json` includes `["src"]` with `"strict": true`, so both production files and `src/utils/*.test.ts` are typechecked under `tsc --noEmit`.
