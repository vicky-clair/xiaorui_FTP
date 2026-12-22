/**
 * xiaorui_FTP 统一外观与终端主题注册表（30 套经典配色，单一事实源）
 *
 * - 同时驱动应用主界面（CSS Custom Properties）与内置/独立 xterm.js 终端色板；
 * - 支持跨窗口同步（localStorage `storage` 事件 + 同窗口自定义事件），
 *   确保主窗口、本地终端、SSH 终端与独立终端窗口实时联动变色。
 */

import type { ITheme } from "@xterm/xterm";

export const APP_THEME_STORAGE_KEY = "xiaorui_ftp_app_theme";
export const APP_THEME_CHANGE_EVENT = "xiaorui:theme-change";

export interface UiPalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  surfaceHover: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
}

export interface AppThemeDefinition {
  id: AppThemeId;
  name: string;
  mode: "light" | "dark";
  ui: UiPalette;
  terminal: ITheme;
}

export type AppThemeId =
  | "light"
  | "dark"
  | "amusic"
  | "catppuccin-frappe"
  | "catppuccin-latte"
  | "catppuccin-macchiato"
  | "catppuccin-mocha"
  | "cave"
  | "dracula"
  | "electric-purple"
  | "extra-dark"
  | "green"
  | "gruvbox-dark"
  | "ligera"
  | "monokai"
  | "moonbase-alpha"
  | "moonbase-bravo"
  | "nautiline"
  | "nord"
  | "nuclear"
  | "nutball"
  | "rose-pine-dawn"
  | "rose-pine-moon"
  | "rose-pine"
  | "solarized-dark"
  | "solarized-light"
  | "spotify-ish"
  | "squiddies-glass"
  | "tokyo-night-light"
  | "tokyo-night";

interface CompactThemeSpec {
  id: AppThemeId;
  name: string;
  mode: "light" | "dark";
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  surfaceHover: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  termBg?: string;
  ansi?: Partial<ITheme>;
}

/** 将 `#rrggbb` 转为 `rgba(r, g, b, alpha)`，用于生成柔和激活背景与聚焦光环 */
function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(59, 130, 246, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildTerminalTheme(spec: CompactThemeSpec): ITheme {
  const isDark = spec.mode === "dark";
  const background = spec.termBg ?? spec.bg;
  const baseDarkAnsi: ITheme = {
    background,
    foreground: spec.text,
    cursor: spec.accent,
    cursorAccent: background,
    selectionBackground: hexToRgba(spec.accent, 0.32),
    black: "#45475a",
    red: "#f38ba8",
    green: "#a6e3a1",
    yellow: "#f9e2af",
    blue: "#89b4fa",
    magenta: "#cba6f7",
    cyan: "#94e2d5",
    white: "#bac2de",
    brightBlack: "#585b70",
    brightRed: "#f38ba8",
    brightGreen: "#a6e3a1",
    brightYellow: "#f9e2af",
    brightBlue: "#89b4fa",
    brightMagenta: "#f5c2e7",
    brightCyan: "#89dceb",
    brightWhite: "#ffffff",
  };
  const baseLightAnsi: ITheme = {
    background,
    foreground: spec.text,
    cursor: spec.accent,
    cursorAccent: background,
    selectionBackground: hexToRgba(spec.accent, 0.22),
    black: "#374151",
    red: "#dc2626",
    green: "#15803d",
    yellow: "#b45309",
    blue: "#2563eb",
    magenta: "#7c3aed",
    cyan: "#0e7490",
    white: "#6b7280",
    brightBlack: "#4b5563",
    brightRed: "#ef4444",
    brightGreen: "#16a34a",
    brightYellow: "#d97706",
    brightBlue: "#3b82f6",
    brightMagenta: "#9333ea",
    brightCyan: "#0891b2",
    brightWhite: "#111827",
  };
  return {
    ...(isDark ? baseDarkAnsi : baseLightAnsi),
    ...spec.ansi,
  };
}

function defineTheme(spec: CompactThemeSpec): AppThemeDefinition {
  return {
    id: spec.id,
    name: spec.name,
    mode: spec.mode,
    ui: {
      bg: spec.bg,
      surface: spec.surface,
      surfaceElevated: spec.surfaceElevated,
      surfaceSubtle: spec.surfaceSubtle,
      surfaceHover: spec.surfaceHover,
      border: spec.border,
      borderStrong: spec.borderStrong,
      text: spec.text,
      textSecondary: spec.textSecondary,
      textMuted: spec.textMuted,
      accent: spec.accent,
      accentHover: spec.accentHover,
    },
    terminal: buildTerminalTheme(spec),
  };
}

export const APP_THEMES: AppThemeDefinition[] = [
  defineTheme({
    id: "light",
    name: "Light",
    mode: "light",
    bg: "#f4f6f9",
    surface: "#ffffff",
    surfaceElevated: "#ffffff",
    surfaceSubtle: "#f0f3f7",
    surfaceHover: "#e9eef5",
    border: "#e2e7f0",
    borderStrong: "#c8d1e0",
    text: "#111827",
    textSecondary: "#4b5565",
    textMuted: "#7c8799",
    accent: "#2563eb",
    accentHover: "#1d4ed8",
    termBg: "#ffffff",
  }),
  defineTheme({
    id: "dark",
    name: "Dark",
    mode: "dark",
    bg: "#0c1017",
    surface: "#131924",
    surfaceElevated: "#18202e",
    surfaceSubtle: "#1a2230",
    surfaceHover: "#212b3d",
    border: "#232d3f",
    borderStrong: "#34425a",
    text: "#eef2f8",
    textSecondary: "#9aa7bd",
    textMuted: "#69778f",
    accent: "#3b82f6",
    accentHover: "#60a5fa",
  }),
  defineTheme({
    id: "amusic",
    name: "AMusic",
    mode: "dark",
    bg: "#161618",
    surface: "#1f1f22",
    surfaceElevated: "#27272b",
    surfaceSubtle: "#242428",
    surfaceHover: "#2f2f35",
    border: "#323238",
    borderStrong: "#45454e",
    text: "#f5f5f7",
    textSecondary: "#aeaeb2",
    textMuted: "#7c7c82",
    accent: "#fa2d48",
    accentHover: "#ff4f66",
  }),
  defineTheme({
    id: "catppuccin-frappe",
    name: "Catppuccin Frappé",
    mode: "dark",
    bg: "#292c3c",
    surface: "#303446",
    surfaceElevated: "#383c52",
    surfaceSubtle: "#363a4f",
    surfaceHover: "#414559",
    border: "#414559",
    borderStrong: "#51576d",
    text: "#c6d0f5",
    textSecondary: "#a5adce",
    textMuted: "#838ba7",
    accent: "#8caaee",
    accentHover: "#babbf1",
    ansi: { red: "#e78284", green: "#a6d189", yellow: "#e5c890", blue: "#8caaee", magenta: "#ca9ee6", cyan: "#81c8be" },
  }),
  defineTheme({
    id: "catppuccin-latte",
    name: "Catppuccin Latte",
    mode: "light",
    bg: "#e6e9ef",
    surface: "#eff1f5",
    surfaceElevated: "#ffffff",
    surfaceSubtle: "#dce0e8",
    surfaceHover: "#ccd0da",
    border: "#ccd0da",
    borderStrong: "#bcc0cc",
    text: "#4c4f69",
    textSecondary: "#5c5f77",
    textMuted: "#7c7f93",
    accent: "#1e66f5",
    accentHover: "#7287fd",
    termBg: "#eff1f5",
    ansi: { red: "#d20f39", green: "#40a02b", yellow: "#df8e1d", blue: "#1e66f5", magenta: "#8839ef", cyan: "#179299" },
  }),
  defineTheme({
    id: "catppuccin-macchiato",
    name: "Catppuccin Macchiato",
    mode: "dark",
    bg: "#1e2030",
    surface: "#24273a",
    surfaceElevated: "#2c3047",
    surfaceSubtle: "#2a2e44",
    surfaceHover: "#363a4f",
    border: "#363a4f",
    borderStrong: "#494d64",
    text: "#cad3f5",
    textSecondary: "#a5adcb",
    textMuted: "#8087a2",
    accent: "#8aadf4",
    accentHover: "#b7bdf8",
    ansi: { red: "#ed8796", green: "#a6da95", yellow: "#eed49f", blue: "#8aadf4", magenta: "#c6a0f6", cyan: "#8bd5ca" },
  }),
  defineTheme({
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    mode: "dark",
    bg: "#181825",
    surface: "#1e1e2e",
    surfaceElevated: "#252538",
    surfaceSubtle: "#232334",
    surfaceHover: "#313244",
    border: "#313244",
    borderStrong: "#45475a",
    text: "#cdd6f4",
    textSecondary: "#a6adc8",
    textMuted: "#7f849c",
    accent: "#cba6f7",
    accentHover: "#b4befe",
  }),
  defineTheme({
    id: "cave",
    name: "Cave",
    mode: "dark",
    bg: "#111214",
    surface: "#181a1d",
    surfaceElevated: "#1f2227",
    surfaceSubtle: "#1c1f24",
    surfaceHover: "#262a31",
    border: "#2a2e36",
    borderStrong: "#3a404c",
    text: "#e3e6eb",
    textSecondary: "#9da4b0",
    textMuted: "#6f7785",
    accent: "#d97706",
    accentHover: "#f59e0b",
  }),
  defineTheme({
    id: "dracula",
    name: "Dracula",
    mode: "dark",
    bg: "#21222c",
    surface: "#282a36",
    surfaceElevated: "#303341",
    surfaceSubtle: "#2d303e",
    surfaceHover: "#383c4f",
    border: "#3d4054",
    borderStrong: "#4d526b",
    text: "#f8f8f2",
    textSecondary: "#bd93f9",
    textMuted: "#6272a4",
    accent: "#bd93f9",
    accentHover: "#ff79c6",
    termBg: "#282a36",
    ansi: { red: "#ff5555", green: "#50fa7b", yellow: "#f1fa8c", blue: "#bd93f9", magenta: "#ff79c6", cyan: "#8be9fd" },
  }),
  defineTheme({
    id: "electric-purple",
    name: "Electric Purple",
    mode: "dark",
    bg: "#13091f",
    surface: "#1c0e2e",
    surfaceElevated: "#26143d",
    surfaceSubtle: "#211136",
    surfaceHover: "#30194d",
    border: "#371f57",
    borderStrong: "#522f80",
    text: "#f3e8ff",
    textSecondary: "#c4b5fd",
    textMuted: "#8b72b5",
    accent: "#a855f7",
    accentHover: "#c084fc",
  }),
  defineTheme({
    id: "extra-dark",
    name: "Extra Dark",
    mode: "dark",
    bg: "#000000",
    surface: "#09090b",
    surfaceElevated: "#121216",
    surfaceSubtle: "#101014",
    surfaceHover: "#1b1b22",
    border: "#1f1f27",
    borderStrong: "#30303c",
    text: "#f4f4f5",
    textSecondary: "#a1a1aa",
    textMuted: "#71717a",
    accent: "#3b82f6",
    accentHover: "#60a5fa",
  }),
  defineTheme({
    id: "green",
    name: "Green",
    mode: "dark",
    bg: "#07140d",
    surface: "#0c1f15",
    surfaceElevated: "#122b1e",
    surfaceSubtle: "#10261b",
    surfaceHover: "#183827",
    border: "#1c402c",
    borderStrong: "#285c40",
    text: "#dcfce7",
    textSecondary: "#86efac",
    textMuted: "#4d9468",
    accent: "#22c55e",
    accentHover: "#4ade80",
  }),
  defineTheme({
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    mode: "dark",
    bg: "#1d2021",
    surface: "#282828",
    surfaceElevated: "#32302f",
    surfaceSubtle: "#2e2c2b",
    surfaceHover: "#3c3836",
    border: "#3c3836",
    borderStrong: "#504945",
    text: "#ebdbb2",
    textSecondary: "#d5c4a1",
    textMuted: "#928374",
    accent: "#fe8019",
    accentHover: "#fabd2f",
    termBg: "#282828",
    ansi: { red: "#fb4934", green: "#b8bb26", yellow: "#fabd2f", blue: "#83a598", magenta: "#d3869b", cyan: "#8ec07c" },
  }),
  defineTheme({
    id: "ligera",
    name: "Ligera",
    mode: "light",
    bg: "#f7f8fa",
    surface: "#ffffff",
    surfaceElevated: "#ffffff",
    surfaceSubtle: "#f1f3f6",
    surfaceHover: "#e7ebf1",
    border: "#e3e7ee",
    borderStrong: "#cbd2de",
    text: "#1f2937",
    textSecondary: "#4b5563",
    textMuted: "#828c9b",
    accent: "#0ea5e9",
    accentHover: "#0284c7",
    termBg: "#ffffff",
  }),
  defineTheme({
    id: "monokai",
    name: "Monokai",
    mode: "dark",
    bg: "#1e1f1c",
    surface: "#272822",
    surfaceElevated: "#31322b",
    surfaceSubtle: "#2d2e27",
    surfaceHover: "#3b3c34",
    border: "#3e3d32",
    borderStrong: "#575647",
    text: "#f8f8f2",
    textSecondary: "#cfcfc2",
    textMuted: "#75715e",
    accent: "#a6e22e",
    accentHover: "#e6db74",
    termBg: "#272822",
    ansi: { red: "#f92672", green: "#a6e22e", yellow: "#e6db74", blue: "#66d9ef", magenta: "#ae81ff", cyan: "#a1efe4" },
  }),
  defineTheme({
    id: "moonbase-alpha",
    name: "Moonbase - Alpha",
    mode: "dark",
    bg: "#12151f",
    surface: "#181d2a",
    surfaceElevated: "#1f2637",
    surfaceSubtle: "#1c2231",
    surfaceHover: "#262f44",
    border: "#2a344b",
    borderStrong: "#3d4b6b",
    text: "#e2e8f5",
    textSecondary: "#9fb0cc",
    textMuted: "#6c7c99",
    accent: "#38bdf8",
    accentHover: "#7dd3fc",
  }),
  defineTheme({
    id: "moonbase-bravo",
    name: "Moonbase - Bravo",
    mode: "dark",
    bg: "#14131c",
    surface: "#1c1a26",
    surfaceElevated: "#242131",
    surfaceSubtle: "#201e2b",
    surfaceHover: "#2c293d",
    border: "#322e45",
    borderStrong: "#474263",
    text: "#eceaf6",
    textSecondary: "#ada8c7",
    textMuted: "#787394",
    accent: "#fb7185",
    accentHover: "#fda4af",
  }),
  defineTheme({
    id: "nautiline",
    name: "Nautiline",
    mode: "dark",
    bg: "#0b1522",
    surface: "#101e30",
    surfaceElevated: "#162940",
    surfaceSubtle: "#132438",
    surfaceHover: "#1c334f",
    border: "#203a59",
    borderStrong: "#2f537d",
    text: "#e0f2fe",
    textSecondary: "#93c5fd",
    textMuted: "#5f88b3",
    accent: "#06b6d4",
    accentHover: "#22d3ee",
  }),
  defineTheme({
    id: "nord",
    name: "Nord",
    mode: "dark",
    bg: "#242933",
    surface: "#2e3440",
    surfaceElevated: "#3b4252",
    surfaceSubtle: "#343b49",
    surfaceHover: "#434c5e",
    border: "#3b4252",
    borderStrong: "#4c566a",
    text: "#eceff4",
    textSecondary: "#d8dee9",
    textMuted: "#8896ad",
    accent: "#88c0d0",
    accentHover: "#8fbcbb",
    termBg: "#2e3440",
    ansi: { red: "#bf616a", green: "#a3be8c", yellow: "#ebcb8b", blue: "#81a1c1", magenta: "#b48ead", cyan: "#88c0d0" },
  }),
  defineTheme({
    id: "nuclear",
    name: "Nuclear",
    mode: "dark",
    bg: "#121417",
    surface: "#1a1d22",
    surfaceElevated: "#22262d",
    surfaceSubtle: "#1e2228",
    surfaceHover: "#292e36",
    border: "#2e343e",
    borderStrong: "#434c59",
    text: "#eef2f6",
    textSecondary: "#a7b1be",
    textMuted: "#737d8c",
    accent: "#84cc16",
    accentHover: "#a3e635",
  }),
  defineTheme({
    id: "nutball",
    name: "Nutball",
    mode: "dark",
    bg: "#1b1612",
    surface: "#241d18",
    surfaceElevated: "#2e251e",
    surfaceSubtle: "#29211b",
    surfaceHover: "#382d25",
    border: "#3d3128",
    borderStrong: "#574639",
    text: "#f5ebe0",
    textSecondary: "#c8b6a6",
    textMuted: "#8f7d6e",
    accent: "#d97706",
    accentHover: "#f59e0b",
  }),
  defineTheme({
    id: "rose-pine-dawn",
    name: "Rosé Pine Dawn",
    mode: "light",
    bg: "#f2e9e1",
    surface: "#faf4ed",
    surfaceElevated: "#fffaf3",
    surfaceSubtle: "#eee4db",
    surfaceHover: "#e4d8ce",
    border: "#dfdad9",
    borderStrong: "#cecacd",
    text: "#575279",
    textSecondary: "#797593",
    textMuted: "#9893a5",
    accent: "#b4637a",
    accentHover: "#d7827e",
    termBg: "#faf4ed",
    ansi: { red: "#b4637a", green: "#286983", yellow: "#ea9d34", blue: "#56949f", magenta: "#907aa9", cyan: "#d7827e" },
  }),
  defineTheme({
    id: "rose-pine-moon",
    name: "Rosé Pine Moon",
    mode: "dark",
    bg: "#232136",
    surface: "#2a273f",
    surfaceElevated: "#34304d",
    surfaceSubtle: "#2f2c46",
    surfaceHover: "#393552",
    border: "#3e3a59",
    borderStrong: "#56526e",
    text: "#e0def4",
    textSecondary: "#908caa",
    textMuted: "#6e6a86",
    accent: "#ea9a97",
    accentHover: "#c4a7e7",
    termBg: "#232136",
    ansi: { red: "#eb6f92", green: "#9ccfd8", yellow: "#f6c177", blue: "#3e8fb0", magenta: "#c4a7e7", cyan: "#ea9a97" },
  }),
  defineTheme({
    id: "rose-pine",
    name: "Rosé Pine",
    mode: "dark",
    bg: "#191724",
    surface: "#1f1d2e",
    surfaceElevated: "#26233a",
    surfaceSubtle: "#232036",
    surfaceHover: "#2e2a45",
    border: "#312d47",
    borderStrong: "#474263",
    text: "#e0def4",
    textSecondary: "#908caa",
    textMuted: "#6e6a86",
    accent: "#ebbcba",
    accentHover: "#c4a7e7",
    termBg: "#191724",
    ansi: { red: "#eb6f92", green: "#9ccfd8", yellow: "#f6c177", blue: "#31748f", magenta: "#c4a7e7", cyan: "#ebbcba" },
  }),
  defineTheme({
    id: "solarized-dark",
    name: "Solarized Dark",
    mode: "dark",
    bg: "#002b36",
    surface: "#073642",
    surfaceElevated: "#0c4250",
    surfaceSubtle: "#093a47",
    surfaceHover: "#114b59",
    border: "#154f5e",
    borderStrong: "#256475",
    text: "#93a1a1",
    textSecondary: "#839496",
    textMuted: "#586e75",
    accent: "#268bd2",
    accentHover: "#2aa198",
    termBg: "#002b36",
    ansi: { red: "#dc322f", green: "#859900", yellow: "#b58900", blue: "#268bd2", magenta: "#d33682", cyan: "#2aa198" },
  }),
  defineTheme({
    id: "solarized-light",
    name: "Solarized Light",
    mode: "light",
    bg: "#eee8d5",
    surface: "#fdf6e3",
    surfaceElevated: "#fffdf5",
    surfaceSubtle: "#f3ecd8",
    surfaceHover: "#e7dfc8",
    border: "#dfd7bf",
    borderStrong: "#c9bfa3",
    text: "#586e75",
    textSecondary: "#657b83",
    textMuted: "#839496",
    accent: "#268bd2",
    accentHover: "#2aa198",
    termBg: "#fdf6e3",
    ansi: { red: "#dc322f", green: "#859900", yellow: "#b58900", blue: "#268bd2", magenta: "#d33682", cyan: "#2aa198" },
  }),
  defineTheme({
    id: "spotify-ish",
    name: "Spotify-ish",
    mode: "dark",
    bg: "#121212",
    surface: "#181818",
    surfaceElevated: "#242424",
    surfaceSubtle: "#1f1f1f",
    surfaceHover: "#2a2a2a",
    border: "#2c2c2c",
    borderStrong: "#404040",
    text: "#ffffff",
    textSecondary: "#b3b3b3",
    textMuted: "#7a7a7a",
    accent: "#1db954",
    accentHover: "#1ed760",
  }),
  defineTheme({
    id: "squiddies-glass",
    name: "Squiddies Glass",
    mode: "dark",
    bg: "#0f172a",
    surface: "#17233b",
    surfaceElevated: "#1e2e4d",
    surfaceSubtle: "#1a2842",
    surfaceHover: "#243759",
    border: "#2a3f66",
    borderStrong: "#3d588a",
    text: "#f1f5f9",
    textSecondary: "#94a3b8",
    textMuted: "#64748b",
    accent: "#38bdf8",
    accentHover: "#818cf8",
  }),
  defineTheme({
    id: "tokyo-night-light",
    name: "Tokyo Night Light",
    mode: "light",
    bg: "#d5d6db",
    surface: "#e1e2e7",
    surfaceElevated: "#eceef2",
    surfaceSubtle: "#cfd0d6",
    surfaceHover: "#c4c6ce",
    border: "#c2c4cd",
    borderStrong: "#a8abb8",
    text: "#343b58",
    textSecondary: "#565a6e",
    textMuted: "#787c99",
    accent: "#34548a",
    accentHover: "#5a4a78",
    termBg: "#e1e2e7",
    ansi: { red: "#8c4351", green: "#485e30", yellow: "#8f5e15", blue: "#34548a", magenta: "#5a4a78", cyan: "#0f4b6e" },
  }),
  defineTheme({
    id: "tokyo-night",
    name: "Tokyo Night",
    mode: "dark",
    bg: "#16161e",
    surface: "#1a1b26",
    surfaceElevated: "#222436",
    surfaceSubtle: "#1f2335",
    surfaceHover: "#292e42",
    border: "#292e42",
    borderStrong: "#3b4261",
    text: "#c0caf5",
    textSecondary: "#a9b1d6",
    textMuted: "#565f89",
    accent: "#7aa2f7",
    accentHover: "#bb9af7",
    termBg: "#1a1b26",
    ansi: { red: "#f7768e", green: "#9ece6a", yellow: "#e0af68", blue: "#7aa2f7", magenta: "#bb9af7", cyan: "#7dcfff" },
  }),
];

const THEME_MAP = new Map<AppThemeId, AppThemeDefinition>(
  APP_THEMES.map((t) => [t.id, t])
);

export function isValidAppThemeId(id: string | null | undefined): id is AppThemeId {
  return Boolean(id && THEME_MAP.has(id as AppThemeId));
}

export function getAppTheme(id?: string | null): AppThemeDefinition {
  if (id && THEME_MAP.has(id as AppThemeId)) {
    return THEME_MAP.get(id as AppThemeId)!;
  }
  return THEME_MAP.get("light")!;
}

export function loadSavedAppThemeId(): AppThemeId {
  try {
    const saved = localStorage.getItem(APP_THEME_STORAGE_KEY);
    if (isValidAppThemeId(saved)) return saved;
  } catch {
    // 忽略无 localStorage 环境
  }
  return "light";
}

/** 将指定主题应用到当前窗口根节点，并持久化与广播同窗口变更事件 */
export function applyAppTheme(
  themeId: AppThemeId,
  options?: { persist?: boolean; broadcast?: boolean }
): AppThemeDefinition {
  const theme = getAppTheme(themeId);
  const root = document.documentElement;
  root.setAttribute("data-theme", theme.mode);

  const isDark = theme.mode === "dark";
  const s = root.style;
  s.setProperty("--bg", theme.ui.bg);
  s.setProperty("--surface", theme.ui.surface);
  s.setProperty("--surface-elevated", theme.ui.surfaceElevated);
  s.setProperty("--surface-subtle", theme.ui.surfaceSubtle);
  s.setProperty("--surface-hover", theme.ui.surfaceHover);
  s.setProperty("--surface-active", hexToRgba(theme.ui.accent, isDark ? 0.18 : 0.1));
  s.setProperty("--border", theme.ui.border);
  s.setProperty("--border-strong", theme.ui.borderStrong);
  s.setProperty("--text", theme.ui.text);
  s.setProperty("--text-secondary", theme.ui.textSecondary);
  s.setProperty("--text-muted", theme.ui.textMuted);
  s.setProperty("--accent", theme.ui.accent);
  s.setProperty("--accent-hover", theme.ui.accentHover);
  s.setProperty("--accent-soft", hexToRgba(theme.ui.accent, isDark ? 0.17 : 0.11));
  s.setProperty("--ring", hexToRgba(theme.ui.accent, isDark ? 0.32 : 0.24));

  if (options?.persist !== false) {
    try {
      localStorage.setItem(APP_THEME_STORAGE_KEY, theme.id);
    } catch {
      // 忽略存储受限场景
    }
  }
  if (options?.broadcast !== false) {
    window.dispatchEvent(new CustomEvent<AppThemeId>(APP_THEME_CHANGE_EVENT, { detail: theme.id }));
  }
  return theme;
}
