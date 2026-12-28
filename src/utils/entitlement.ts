/**
 * 小瑞 TermiLink 权益门控模块
 *
 * - `FREE_EDITION = true`：当前以完全免费版上架 Microsoft Store，全部功能与 30 套主题全量开放，零付费拦截；
 * - 后续在 Microsoft Partner Center 配置好月度/年度 Store Add-on ID 后，仅需改为 `false` 即可一键开启方案 A（7 天试用 → 免费基础版 + Pro 解锁）。
 */

import type { LicenseStatus, Protocol } from "../types";
import type { AppThemeId } from "./themes";

/** 当前发行模式：true = 免费版（全功能开放）；false = 7 天试用 + Pro 订阅模式 */
export const FREE_EDITION = true;

export type ProFeatureKey =
  | "multi_session"
  | "advanced_protocol"
  | "proxy_jump"
  | "remote_monitor"
  | "online_editor"
  | "popout_terminal"
  | "ssh_keys_config"
  | "pro_theme";

/** 按授权状态判断是否拥有 Pro 权益（不含 FREE_EDITION 开关，供单测与未来付费模式使用） */
export function hasProAccessForLicense(license: LicenseStatus | null): boolean {
  if (!license) return true;
  return license.active;
}

/** 当前运行实例是否享有完整 Pro 权限 */
export function hasProAccess(license: LicenseStatus | null): boolean {
  if (FREE_EDITION) return true;
  return hasProAccessForLicense(license);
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
