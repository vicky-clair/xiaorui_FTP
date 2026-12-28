/**
 * 顶部工具栏组件
 *
 * 包含：侧边栏折叠按钮、品牌标识、支持 Ctrl+K 快捷键聚焦的 URI 一键快速直连输入框，
 * 以及新建站点、双栏/单栏切换、SSH 终端、传输队列与深浅主题切换入口。
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Check,
  ChevronDown,
  Columns2,
  Crown,
  Download,
  Globe,
  Laptop,
  Palette,
  PanelLeft,
  Plus,
  Server,
  Terminal,
  Zap,
} from "lucide-react";
import type { LicenseStatus } from "../types";
import { FREE_EDITION, hasProAccess, isFreeTheme } from "../utils/entitlement";
import { LOCALE_OPTIONS, useI18n } from "../utils/i18n";
import { APP_THEMES, getAppTheme, type AppThemeId } from "../utils/themes";

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  showLocalPane: boolean;
  showRemotePane: boolean;
  onToggleLocalPane: () => void;
  onToggleRemotePane: () => void;
  onShowBothPanes: () => void;
  monitorOpen: boolean;
  onToggleMonitor: () => void;
  themeId: AppThemeId;
  onSelectTheme: (themeId: AppThemeId) => void;
  license: LicenseStatus | null;
  onOpenSubscription: () => void;
  transferOpen: boolean;
  activeTransferCount: number;
  onToggleTransfers: () => void;
  localTerminalOpen: boolean;
  onToggleLocalTerminal: () => void;
  canOpenTerminal: boolean;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  connecting: boolean;
  quickConnectInputRef?: React.RefObject<HTMLInputElement | null>;
  onQuickConnect: (uri: string) => Promise<void>;
  onNewSite: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  sidebarOpen,
  onToggleSidebar,
  showLocalPane,
  showRemotePane,
  onToggleLocalPane,
  onToggleRemotePane,
  onShowBothPanes,
  monitorOpen,
  onToggleMonitor,
  themeId,
  onSelectTheme,
  license,
  onOpenSubscription,
  transferOpen,
  activeTransferCount,
  onToggleTransfers,
  localTerminalOpen,
  onToggleLocalTerminal,
  canOpenTerminal,
  terminalOpen,
  onToggleTerminal,
  connecting,
  quickConnectInputRef,
  onQuickConnect,
  onNewSite,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [uri, setUri] = useState("");
  const [focused, setFocused] = useState(false);
  const [paneMenuOpen, setPaneMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const paneMenuRef = useRef<HTMLDivElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const activeTheme = getAppTheme(themeId);
  const activeLocaleOption = LOCALE_OPTIONS.find((l) => l.id === locale) ?? LOCALE_OPTIONS[0];

  useEffect(() => {
    if (!paneMenuOpen && !themeMenuOpen && !langMenuOpen) return;
    const onDocDown = (ev: MouseEvent) => {
      if (paneMenuRef.current && !paneMenuRef.current.contains(ev.target as Node)) {
        setPaneMenuOpen(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(ev.target as Node)) {
        setThemeMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(ev.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setPaneMenuOpen(false);
        setThemeMenuOpen(false);
        setLangMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [paneMenuOpen, themeMenuOpen, langMenuOpen]);

  const paneLabel =
    showLocalPane && showRemotePane
      ? t("topbar.paneDual")
      : showLocalPane
        ? t("topbar.paneLocalOnly")
        : showRemotePane
          ? t("topbar.paneRemoteOnly")
          : t("topbar.paneNone");

  /** 提交快速直连 URI */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uri.trim() || connecting) return;
    await onQuickConnect(uri.trim());
  };

  return (
    <header className="topbar">
      <button
        type="button"
        className={`btn-tool ${sidebarOpen ? "active" : ""}`}
        onClick={onToggleSidebar}
        title={t("topbar.toggleSidebar")}
      >
        <PanelLeft size={14} />
        {t("sidebar.sites")}
      </button>

      <div className="brand" title={t("app.fullName")} style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
        <img
          src="/app-icon.png"
          alt={t("app.fullName")}
          style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0 }}
        />
        <span>{t("app.shortName")}</span>
      </div>

      {/* 顶部命令栏式快速直连输入框（Ctrl+K 聚焦） */}
      <form className="quick-connect" onSubmit={handleSubmit}>
        <Zap size={14} color={focused ? "var(--accent)" : "var(--text-muted)"} />
        <input
          ref={quickConnectInputRef}
          value={uri}
          onChange={(e) => setUri(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={t("topbar.quickConnectPlaceholder")}
          disabled={connecting}
        />
        {!uri && !focused && <kbd className="kbd-hint">Ctrl K</kbd>}
        <button
          type="submit"
          className="btn btn-sm btn-primary"
          disabled={connecting || !uri.trim()}
        >
          {connecting ? t("topbar.connecting") : t("topbar.connect")}
        </button>
      </form>

      <div className="topbar-actions">
        <button
          type="button"
          className="btn btn-primary"
          style={{ height: 28, padding: "0 11px", fontSize: 12 }}
          onClick={onNewSite}
          title={`${t("topbar.newSite")} (Ctrl+N)`}
        >
          <Plus size={14} />
          {t("topbar.newSite")}
        </button>

        <span className="topbar-sep" />

        <button
          type="button"
          className={`btn-tool ${localTerminalOpen ? "active" : ""}`}
          onClick={onToggleLocalTerminal}
          title={t("topbar.localTerminal")}
        >
          <Laptop size={14} />
          {t("topbar.localTerminal")}
        </button>

        {canOpenTerminal && (
          <button
            type="button"
            className={`btn-tool ${terminalOpen ? "active" : ""}`}
            onClick={onToggleTerminal}
            title={t("topbar.sshTerminal")}
          >
            <Terminal size={14} />
            {t("topbar.sshTerminal")}
          </button>
        )}

        <button
          type="button"
          className={`btn-tool ${transferOpen ? "active" : ""}`}
          onClick={onToggleTransfers}
          title={t("topbar.transfers")}
        >
          <Download size={14} />
          {t("topbar.transfers")}
          {activeTransferCount > 0 && (
            <span className="inline-badge">{activeTransferCount}</span>
          )}
        </button>

        <span className="topbar-sep" />

        <button
          type="button"
          className={`btn-tool ${monitorOpen ? "active" : ""}`}
          onClick={onToggleMonitor}
          title={t("topbar.monitor")}
        >
          <Activity size={14} />
          {t("topbar.monitor")}
        </button>

        <div className="term-popover-anchor" ref={paneMenuRef}>
          <button
            type="button"
            className={`btn-tool ${paneMenuOpen || (showLocalPane && showRemotePane) ? "active" : ""}`}
            onClick={() => setPaneMenuOpen((v) => !v)}
            title="选择显示或隐藏左侧本地文件栏、右侧远程文件栏（不影响监控栏）"
          >
            <Columns2 size={14} />
            {paneLabel}
            <ChevronDown size={12} />
          </button>

          {paneMenuOpen && (
            <div className="term-settings-popover" style={{ width: 228 }}>
              <div className="term-popover-section-title">{t("topbar.paneSectionTitle")}</div>

              <button
                type="button"
                className="term-popover-toggle"
                onClick={onToggleLocalPane}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Laptop size={13} />
                  {t("topbar.paneLocal")}
                </span>
                <span className={`term-toggle-pill ${showLocalPane ? "on" : ""}`}>
                  {showLocalPane ? t("topbar.shown") : t("topbar.hidden")}
                </span>
              </button>

              <button
                type="button"
                className="term-popover-toggle"
                onClick={onToggleRemotePane}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Server size={13} />
                  {t("topbar.paneRemote")}
                </span>
                <span className={`term-toggle-pill ${showRemotePane ? "on" : ""}`}>
                  {showRemotePane ? t("topbar.shown") : t("topbar.hidden")}
                </span>
              </button>

              {(!showLocalPane || !showRemotePane) && (
                <>
                  <div className="term-popover-sep" />
                  <button
                    type="button"
                    className="term-popover-toggle"
                    onClick={() => {
                      onShowBothPanes();
                      setPaneMenuOpen(false);
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Columns2 size={13} color="var(--accent)" />
                      {t("topbar.restoreDual")}
                    </span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="term-popover-anchor" ref={themeMenuRef}>
          <button
            type="button"
            className={`btn-tool ${themeMenuOpen ? "active" : ""}`}
            onClick={() => setThemeMenuOpen((v) => !v)}
            title={activeTheme.name}
          >
            <Palette size={14} />
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: activeTheme.ui.accent,
                border: `1.5px solid ${activeTheme.ui.bg}`,
                boxShadow: "0 0 0 1px var(--border-strong)",
                flexShrink: 0,
              }}
            />
            <span style={{ maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis" }}>
              {activeTheme.name}
            </span>
            <ChevronDown size={12} />
          </button>

          {themeMenuOpen && (
            <div
              className="term-settings-popover"
              style={{
                width: 236,
                maxHeight: 420,
                overflowY: "auto",
              }}
            >
              <div className="term-popover-section-title">
                {t("topbar.themesTitle", { count: APP_THEMES.length })}
              </div>
              {APP_THEMES.map((th) => {
                const selected = th.id === activeTheme.id;
                const locked = !hasProAccess(license) && !isFreeTheme(th.id);
                return (
                  <button
                    key={th.id}
                    type="button"
                    className="term-popover-toggle"
                    style={
                      selected
                        ? { background: "var(--surface-active)", fontWeight: 600 }
                        : undefined
                    }
                    onClick={() => {
                      onSelectTheme(th.id);
                      setThemeMenuOpen(false);
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 2,
                          padding: 2,
                          borderRadius: 4,
                          background: th.ui.bg,
                          border: `1px solid ${th.ui.borderStrong}`,
                        }}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 2,
                            background: th.ui.surface,
                          }}
                        />
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 2,
                            background: th.ui.accent,
                          }}
                        />
                      </span>
                      <span>{th.name}</span>
                    </span>
                    {selected ? (
                      <Check size={13} color="var(--accent)" />
                    ) : locked ? (
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          padding: "1px 5px",
                          borderRadius: 999,
                          background: "var(--accent-soft)",
                          color: "var(--accent)",
                        }}
                      >
                        Pro
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="term-popover-anchor" ref={langMenuRef}>
          <button
            type="button"
            className={`btn-tool ${langMenuOpen ? "active" : ""}`}
            onClick={() => setLangMenuOpen((v) => !v)}
            title={t("topbar.languageTitle")}
          >
            <Globe size={14} />
            {activeLocaleOption.shortLabel}
            <ChevronDown size={12} />
          </button>

          {langMenuOpen && (
            <div className="term-settings-popover" style={{ width: 164 }}>
              <div className="term-popover-section-title">{t("topbar.languageTitle")}</div>
              {LOCALE_OPTIONS.map((opt) => {
                const selected = opt.id === locale;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className="term-popover-toggle"
                    style={
                      selected
                        ? { background: "var(--surface-active)", fontWeight: 600 }
                        : undefined
                    }
                    onClick={() => {
                      setLocale(opt.id);
                      setLangMenuOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {selected && <Check size={13} color="var(--accent)" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!FREE_EDITION && (
          <button
            type="button"
            className="btn-tool"
            onClick={onOpenSubscription}
            style={{
              borderColor:
                license && !license.active ? "var(--danger)" : "var(--accent)",
              color:
                license && !license.active ? "var(--danger)" : "var(--accent)",
              fontWeight: 600,
            }}
            title={t("license.modalTitle")}
          >
            <Crown size={13} />
            {!license || (license.plan === "trial" && license.active)
              ? t("topbar.trialBadge", { days: license?.trialDaysRemaining ?? 7 })
              : !license.active
                ? t("topbar.trialExpiredBadge")
                : license.plan === "yearly"
                  ? t("topbar.proYearlyBadge")
                  : t("topbar.proMonthlyBadge")}
          </button>
        )}
      </div>
    </header>
  );
};
