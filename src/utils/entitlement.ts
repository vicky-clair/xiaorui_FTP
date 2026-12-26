/**
 * 小瑞 TermiLink 方案 A（7 天全功能试用 → 到期平滑转免费基础版 + Pro 解锁高阶功能）权益门控模块
 *
 * 集中定义所有免费保留能力与 Pro 专属能力判定，避免门控逻辑散落各组件。
 */

import type { LicenseStatus, Protocol } from "../types";
import type { AppThemeId } from "./themes";

export type ProFeatureKey =
  | "multi_session"
  | "advanced_protocol"
  | "proxy_jump"
  | "remote_monitor"
  | "online_editor"
  | "popout_terminal"
  | "ssh_keys_config"
  | "pro_theme";

/** 试用期内（7 天）或有效月度/年度订阅均享有完整 Pro 权限 */
export function hasProAccess(license: LicenseStatus | null): boolean {
  if (!license) return true;
  return license.active;
}

/** 免费基础版永久保留 Light 与 Dark 2 套外观主题；其余 28 套为 Pro 主题 */
export function isFreeTheme(themeId: AppThemeId): boolean {
  return themeId === "light" || themeId === "dark";
}

/** 免费基础版永久保留基础 SFTP 协议；FTPS/FTP/S3/WebDAV 归 Pro */
export function isFreeProtocol(protocol: Protocol): boolean {
  return protocol === "sftp";
}

/** 免费基础版允许同时保持的最大活跃远程会话数 */
export const FREE_MAX_CONCURRENT_SESSIONS = 1;
