// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { APP_THEMES, applyAppTheme, getAppTheme, isValidAppThemeId } from "./themes";

describe("unified app & terminal themes", () => {
  it("provides all 30 built-in themes with matching UI and xterm palettes", () => {
    expect(APP_THEMES.length).toBe(30);
    const ids = new Set(APP_THEMES.map((t) => t.id));
    expect(ids.size).toBe(30);

    for (const t of APP_THEMES) {
      expect(t.ui.bg).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.ui.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.terminal.background).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.terminal.foreground).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("applies CSS custom properties and data-theme mode accurately", () => {
    const dracula = applyAppTheme("dracula");
    expect(dracula.mode).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--bg")).toBe("#21222c");
    expect(document.documentElement.style.getPropertyValue("--accent")).toBe("#bd93f9");

    const latte = applyAppTheme("catppuccin-latte");
    expect(latte.mode).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.documentElement.style.getPropertyValue("--bg")).toBe("#e6e9ef");

    expect(isValidAppThemeId("tokyo-night")).toBe(true);
    expect(isValidAppThemeId("nonexistent")).toBe(false);
    expect(getAppTheme("nonexistent").id).toBe("light");
  });
});
