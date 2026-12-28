import { describe, expect, it } from "vitest";
import type { LicenseStatus } from "../types";
import {
  FREE_EDITION,
  FREE_MAX_CONCURRENT_SESSIONS,
  hasProAccess,
  hasProAccessForLicense,
  isFreeProtocol,
  isFreeTheme,
} from "./entitlement";

function makeLicense(overrides: Partial<LicenseStatus>): LicenseStatus {
  return {
    plan: "trial",
    active: true,
    trialExpired: false,
    tampered: false,
    trialStartedAt: 0,
    trialEndsAt: 604800,
    trialDaysRemaining: 7,
    subscriptionExpiresAt: null,
    monthlyPriceCny: 18,
    yearlyPriceCny: 118,
    storeConfigured: false,
    monthlyStoreId: "",
    yearlyStoreId: "",
    ...overrides,
  };
}

describe("Freemium + Free Edition entitlement rules", () => {
  it("grants all features in Free Edition and enforces license rules when enabled", () => {
    const expired = makeLicense({ plan: "trial", active: false, trialExpired: true });
    expect(FREE_EDITION).toBe(true);
    expect(hasProAccess(expired)).toBe(true);

    expect(hasProAccessForLicense(null)).toBe(true);
    expect(hasProAccessForLicense(makeLicense({ plan: "trial", active: true }))).toBe(true);
    expect(hasProAccessForLicense(makeLicense({ plan: "monthly", active: true }))).toBe(true);
    expect(hasProAccessForLicense(makeLicense({ plan: "yearly", active: true }))).toBe(true);
    expect(hasProAccessForLicense(expired)).toBe(false);
  });

  it("preserves basic SFTP, 1 concurrent session, and Light/Dark themes in Free Base tier", () => {
    expect(FREE_MAX_CONCURRENT_SESSIONS).toBe(1);
    expect(isFreeProtocol("sftp")).toBe(true);
    expect(isFreeProtocol("s3")).toBe(false);
    expect(isFreeProtocol("webdav")).toBe(false);
    expect(isFreeProtocol("ftps_explicit")).toBe(false);
    expect(isFreeTheme("light")).toBe(true);
    expect(isFreeTheme("dark")).toBe(true);
    expect(isFreeTheme("dracula")).toBe(false);
    expect(isFreeTheme("tokyo-night")).toBe(false);
  });
});
