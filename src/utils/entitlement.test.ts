import { describe, expect, it } from "vitest";
import type { LicenseStatus } from "../types";
import {
  FREE_MAX_CONCURRENT_SESSIONS,
  hasProAccess,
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

describe("Plan A Freemium + Pro entitlement rules", () => {
  it("grants Pro during 7-day trial and active subscription, restricts after expiry", () => {
    expect(hasProAccess(null)).toBe(true);
    expect(hasProAccess(makeLicense({ plan: "trial", active: true }))).toBe(true);
    expect(hasProAccess(makeLicense({ plan: "monthly", active: true }))).toBe(true);
    expect(hasProAccess(makeLicense({ plan: "yearly", active: true }))).toBe(true);
    expect(hasProAccess(makeLicense({ plan: "trial", active: false, trialExpired: true }))).toBe(false);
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
