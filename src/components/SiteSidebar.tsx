/**
 * 左侧可折叠站点收藏夹侧边栏
 *
 * 支持按关键字即时搜索站点、按分组展示与计数、显示当前在线状态与跳板机标记、
 * 点击一键连接、编辑/删除站点，以及站点备份导入导出与 SSH 已知主机管理入口。
 */

import React, { useMemo, useState } from "react";
import {
  Download,
  FileClock,
  FileCode2,
  KeyRound,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { PROTOCOL_META, type SiteConfig } from "../types";
import { useI18n } from "../utils/i18n";

interface SiteSidebarProps {
  sites: SiteConfig[];
  connectingSiteId: string | null;
  connectedKeys?: Set<string>;
  onConnect: (site: SiteConfig) => void;
  onEdit: (site: SiteConfig) => void;
  onDelete: (site: SiteConfig) => void;
  onExport: () => void;
  onImport: () => void;
  onImportSshConfig: () => void;
  onOpenSshKeys: () => void;
  onOpenKnownHosts: () => void;
  onOpenAuditLogs: () => void;
}

export const SiteSidebar: React.FC<SiteSidebarProps> = ({
  sites,
  connectingSiteId,
  connectedKeys,
  onConnect,
  onEdit,
  onDelete,
  onExport,
  onImport,
  onImportSshConfig,
  onOpenSshKeys,
  onOpenKnownHosts,
  onOpenAuditLogs,
}) => {
  const { t } = useI18n();
  const [query, setQuery] = useState("");

  /** 按搜索词过滤并按分组名称归类站点 */
  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? sites.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.host.toLowerCase().includes(q) ||
            s.group.toLowerCase().includes(q) ||
            s.protocol.toLowerCase().includes(q)
        )
      : sites;

    const map = new Map<string, SiteConfig[]>();
    for (const s of filtered) {
      const g = s.group || t("sidebar.defaultGroup");
      const list = map.get(g) ?? [];
      list.push(s);
      map.set(g, list);
    }
    return Array.from(map.entries());
  }, [sites, query, t]);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="search-box">
          <Search size={13} color="var(--text-muted)" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("sidebar.searchPlaceholder")}
          />
        </div>
      </div>

      <div className="sidebar-list">
        {grouped.length === 0 ? (
          <div
            style={{
              padding: "32px 12px",
              textAlign: "center",
              color: "var(--text-muted)",
              fontSize: 12,
            }}
          >
            {sites.length === 0 ? t("sidebar.empty") : t("sidebar.noMatch")}
          </div>
        ) : (
          grouped.map(([group, list]) => (
            <div key={group}>
              <div className="site-group-label">
                <span>{group}</span>
                <span className="site-group-count">{list.length}</span>
              </div>
              {list.map((site) => {
                const meta = PROTOCOL_META[site.protocol];
                const isBusy = connectingSiteId === site.id;
                const isConnected = Boolean(
                  connectedKeys?.has(`${site.protocol}:${site.host}`)
                );
                return (
                  <div
                    key={site.id}
                    className={`site-item ${isConnected ? "connected" : ""}`}
                    onClick={() => !isBusy && onConnect(site)}
                    title={`点击连接 ${site.host}:${site.port}${site.jumpHost ? ` (跳板机: ${site.jumpHost})` : ""}`}
                  >
                    <span className={`proto-badge ${meta.badgeClass}`}>
                      {meta.short}
                    </span>
                    <div className="site-item-info">
                      <div className="site-item-name">
                        {isConnected && (
                          <span className="status-dot online" title="当前已连接" />
                        )}
                        <span className="site-item-name-text">
                          {isBusy ? `${t("sidebar.connectingPrefix")} ${site.name}` : site.name}
                        </span>
                        {site.jumpHost && (
                          <span className="site-jump-tag">{t("sidebar.jumpTag")}</span>
                        )}
                      </div>
                      <div className="site-item-sub">
                        {site.protocol === "s3"
                          ? `${site.bucket || ""} · ${site.endpoint || site.host}`
                          : `${site.username ? site.username + "@" : ""}${site.host}:${site.port}`}
                      </div>
                    </div>
                    <div
                      className="site-item-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="icon-btn"
                        style={{ width: 24, height: 24 }}
                        title={t("sidebar.editSite")}
                        onClick={() => onEdit(site)}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        className="icon-btn btn-danger"
                        style={{ width: 24, height: 24 }}
                        title={t("sidebar.deleteSite")}
                        onClick={() => onDelete(site)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      <div className="sidebar-footer-grid">
        <button type="button" className="btn-tool" onClick={onImport} title={t("sidebar.import")}>
          <Upload size={12} />
          {t("sidebar.import")}
        </button>
        <button type="button" className="btn-tool" onClick={onExport} title={t("sidebar.backup")}>
          <Download size={12} />
          {t("sidebar.backup")}
        </button>
        <button
          type="button"
          className="btn-tool"
          onClick={onImportSshConfig}
          title={t("sidebar.sshConfig")}
        >
          <FileCode2 size={12} />
          {t("sidebar.sshConfig")}
        </button>
        <button
          type="button"
          className="btn-tool"
          onClick={onOpenSshKeys}
          title={t("sidebar.keys")}
        >
          <KeyRound size={12} />
          {t("sidebar.keys")}
        </button>
        <button type="button" className="btn-tool" onClick={onOpenKnownHosts} title={t("sidebar.hosts")}>
          <ShieldCheck size={12} />
          {t("sidebar.hosts")}
        </button>
        <button type="button" className="btn-tool" onClick={onOpenAuditLogs} title={t("sidebar.logs")}>
          <FileClock size={12} />
          {t("sidebar.logs")}
        </button>
      </div>
    </aside>
  );
};
