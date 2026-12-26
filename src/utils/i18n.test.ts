// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { applyAppLocale, LOCALE_OPTIONS, translate } from "./i18n";

describe("4-language i18n engine", () => {
  it("supports zh-CN, zh-TW, en-US and ja-JP with localized product names and interpolation", () => {
    expect(LOCALE_OPTIONS.map((l) => l.id)).toEqual(["zh-CN", "zh-TW", "en-US", "ja-JP"]);
    expect(translate("zh-CN", "app.fullName")).toBe("小瑞 TermiLink SSH & SFTP");
    expect(translate("zh-TW", "app.fullName")).toBe("小瑞 TermiLink SSH & SFTP");
    expect(translate("en-US", "app.fullName")).toBe("xiaorui TermiLink - SSH & SFTP");
    expect(translate("ja-JP", "app.fullName")).toBe("xiaorui TermiLink - SSH & SFTP");

    expect(translate("zh-TW", "topbar.trialBadge", { days: 7 })).toBe("試用剩餘 7 天");
    expect(translate("en-US", "topbar.trialBadge", { days: 5 })).toBe("Trial · 5d left");
    expect(translate("ja-JP", "topbar.trialBadge", { days: 3 })).toBe("トライアル残り 3 日");
  });

  it("updates document lang and title on applyAppLocale", () => {
    applyAppLocale("en-US");
    expect(document.documentElement.lang).toBe("en-US");
    expect(document.title).toBe("xiaorui TermiLink - SSH & SFTP");

    applyAppLocale("ja-JP");
    expect(document.documentElement.lang).toBe("ja-JP");
    expect(document.title).toBe("xiaorui TermiLink - SSH & SFTP");

    applyAppLocale("zh-CN");
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(document.title).toBe("小瑞 TermiLink SSH & SFTP");
  });
});
