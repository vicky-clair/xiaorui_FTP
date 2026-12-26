/**
 * 7 天免费试用与 Microsoft Store 订阅中心弹窗
 *
 * 严格遵循 Microsoft Store 应用内订阅合规规范：
 * - 清晰展示 7 天免费试用剩余天数、月度订阅（¥18/月）与年度订阅（¥118/年，省 ¥98）；
 * - 全部文案支持简体中文 / 繁體中文 / English / 日本語；
 * - 预留 Microsoft Partner Center Store Add-on ID 挂接点与恢复购买流程。
 */

import React, { useEffect, useState } from "react";
import { Check, Crown, RefreshCw, ShieldCheck, Sparkles, X } from "lucide-react";
import type { LicenseStatus } from "../types";
import { useI18n } from "../utils/i18n";

interface SubscriptionModalProps {
  license: LicenseStatus | null;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, kind?: "info" | "success" | "error") => void;
  onClose: () => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  license,
  onRefresh,
  onNotify,
  onClose,
}) => {
  const { t } = useI18n();
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly">("yearly");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isPro = Boolean(license?.active && license.plan !== "trial");
  const isExpired = Boolean(license && !license.active);

  const statusText = !license
    ? t("license.statusTrial", { days: 7 })
    : license.tampered
      ? t("license.statusTampered")
      : isPro
        ? t("license.statusPro", {
            plan:
              license.plan === "yearly"
                ? t("license.planYearlyTitle")
                : t("license.planMonthlyTitle"),
          })
        : isExpired
          ? t("license.statusExpired")
          : t("license.statusTrial", { days: license.trialDaysRemaining });

  const handleSubscribe = () => {
    if (!license?.storeConfigured) {
      onNotify(t("license.storePendingToast"), "info");
      return;
    }
    const targetId =
      selectedPlan === "yearly" ? license.yearlyStoreId : license.monthlyStoreId;
    onNotify(`Microsoft Store Add-on: ${targetId}`, "info");
  };

  const handleRestore = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
      onNotify(t("license.refreshedToast"), "success");
    } catch (err) {
      onNotify(String(err), "error");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: 640, width: "94vw" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <img
              src="/app-icon.png"
              alt="TermiLink"
              style={{ width: 20, height: 20, borderRadius: 5 }}
            />
            {t("license.modalTitle")}
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* 当前授权状态条 */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 12px",
              borderRadius: 8,
              fontSize: 13,
              background: isExpired
                ? "var(--danger-soft)"
                : isPro
                  ? "var(--success-soft)"
                  : "var(--accent-soft)",
              color: isExpired
                ? "var(--danger)"
                : isPro
                  ? "var(--success)"
                  : "var(--accent)",
              fontWeight: 500,
            }}
          >
            {isPro ? <Crown size={16} /> : <Sparkles size={16} />}
            <span>{statusText}</span>
          </div>

          {/* 7 天免费试用 + 月度 ¥18 + 年度 ¥118 三栏方案卡片 */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
              gap: 10,
            }}
          >
            {/* 7 天免费试用 */}
            <div
              style={{
                border: "1px solid var(--border)",
                borderRadius: 10,
                padding: 14,
                background: "var(--surface-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t("license.planTrialTitle")}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text)" }}>
                {t("license.planTrialPrice")}
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                {t("license.planTrialDesc")}
              </p>
            </div>

            {/* 月度 ¥18 */}
            <button
              type="button"
              onClick={() => setSelectedPlan("monthly")}
              style={{
                textAlign: "left",
                cursor: "pointer",
                border:
                  selectedPlan === "monthly"
                    ? "2px solid var(--accent)"
                    : "1px solid var(--border)",
                borderRadius: 10,
                padding: 14,
                background:
                  selectedPlan === "monthly" ? "var(--surface-active)" : "var(--surface)",
                color: "var(--text)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                  {t("license.planMonthlyTitle")}
                </span>
                {selectedPlan === "monthly" && <Check size={15} color="var(--accent)" />}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
                <span style={{ fontSize: 24, fontWeight: 700 }}>{t("license.planMonthlyPrice")}</span>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t("license.planMonthlyUnit")}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                {t("license.planMonthlyDesc")}
              </p>
            </button>

            {/* 年度 ¥118 */}
            <button
              type="button"
              onClick={() => setSelectedPlan("yearly")}
              style={{
                textAlign: "left",
                cursor: "pointer",
                border:
                  selectedPlan === "yearly"
                    ? "2px solid var(--accent)"
                    : "1px solid var(--border)",
                borderRadius: 10,
                padding: 14,
                background:
                  selectedPlan === "yearly" ? "var(--surface-active)" : "var(--surface)",
                color: "var(--text)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                position: "relative",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                  {t("license.planYearlyTitle")}
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: "2px 6px",
                    borderRadius: 999,
                    background: "var(--accent)",
                    color: "#fff",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t("license.planYearlyBadge")}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
                <span style={{ fontSize: 24, fontWeight: 700 }}>{t("license.planYearlyPrice")}</span>
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t("license.planYearlyUnit")}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                {t("license.planYearlyDesc")}
              </p>
            </button>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              padding: "10px 12px",
              borderRadius: 8,
              background: "var(--surface-subtle)",
              border: "1px solid var(--border)",
              fontSize: 12,
              lineHeight: 1.55,
              color: "var(--text-secondary)",
            }}
          >
            <div>✓ {t("license.freeSummary")}</div>
            <div style={{ color: "var(--text)" }}>★ {t("license.proSummary")}</div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 8,
              fontSize: 12,
              color: "var(--text-muted)",
              lineHeight: 1.55,
            }}
          >
            <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 2, color: "var(--accent)" }} />
            <span>{t("license.storeNotice")}</span>
          </div>
        </div>

        <div
          className="modal-footer"
          style={{ justifyContent: "space-between", alignItems: "center", gap: 8 }}
        >
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void handleRestore()}
            disabled={refreshing}
          >
            <RefreshCw size={13} className={refreshing ? "spin" : ""} />
            {t("license.restoreBtn")}
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {isExpired ? t("license.closeBtn") : t("license.continueTrialBtn")}
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSubscribe}>
              <Crown size={14} />
              {t("license.subscribeBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
