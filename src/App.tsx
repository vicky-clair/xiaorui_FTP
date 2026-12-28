/**
 * xiaorui_FTP 主工作台组件
 *
 * 负责统筹全局主题、多标签远程会话、本地/远程双栏状态、系统原生拖拽上传监听、
 * 传输队列事件同步（含完成后自动刷新目录）、在线文本编辑器与内置 SSH 终端。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import {
  Activity,
  AlertCircle,
  ArrowDownUp,
  CheckCircle2,
  Cloud,
  Cpu,
  Globe,
  Info,
  Layers,
  Lock,
  Minimize2,
  Network,
  Server,
  ShieldCheck,
  Sparkles,
  Thermometer,
  X,
} from "lucide-react";
import { api } from "./api/tauri";
import { AuditLogModal } from "./components/AuditLogModal";
import { DialogModal, type DialogRequest } from "./components/DialogModal";
import { EditorModal } from "./components/EditorModal";
import { FilePane } from "./components/FilePane";
import { HostKeyModal } from "./components/HostKeyModal";
import { KnownHostsModal } from "./components/KnownHostsModal";
import { MonitorPanel, type CpuTrendPoint } from "./components/MonitorPanel";
import { RemoteUploadTargetModal } from "./components/RemoteUploadTargetModal";
import { SiteModal } from "./components/SiteModal";
import { SiteSidebar } from "./components/SiteSidebar";
import { SshConfigImportModal } from "./components/SshConfigImportModal";
import { SshKeyManagerModal } from "./components/SshKeyManagerModal";
import { SubscriptionModal } from "./components/SubscriptionModal";
import { TerminalDrawer, type TerminalCommandRequest } from "./components/TerminalDrawer";
import { TopBar } from "./components/TopBar";
import { TransferDrawer } from "./components/TransferDrawer";
import {
  buildSafeCdCommand,
  buildSafeInsertPath,
  parseHostKeyError,
  type HostKeyPrompt,
} from "./utils/security";
import {
  FREE_MAX_CONCURRENT_SESSIONS,
  hasProAccess,
  isFreeProtocol,
  isFreeTheme,
  type ProFeatureKey,
} from "./utils/entitlement";
import { applyAppLocale, useI18n } from "./utils/i18n";
import { applyAppTheme, getAppTheme, loadSavedAppThemeId, type AppThemeId } from "./utils/themes";
import {
  formatBytes,
  PROTOCOL_META,
  type FileEntry,
  type LicenseStatus,
  type LocalRoot,
  type Protocol,
  type ServerMetrics,
  type SessionInfo,
  type SiteConfig,
  type SiteInput,
  type TransferTask,
} from "./types";

interface Toast {
  id: number;
  kind: "info" | "success" | "error";
  text: string;
}

export default function App() {
  const { locale, t } = useI18n();
  const [themeId, setThemeId] = useState<AppThemeId>(() => {
    try {
      if (localStorage.getItem("xiaorui_ftp_app_theme")) return loadSavedAppThemeId();
    } catch {
      // ignore
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [license, setLicense] = useState<LicenseStatus | null>(null);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showLocalPane, setShowLocalPane] = useState(true);
  const [showRemotePane, setShowRemotePane] = useState(true);
  const [monitorOpen, setMonitorOpen] = useState(true);
  const [transferOpen, setTransferOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalMode, setTerminalMode] = useState<"ssh" | "local">("ssh");
  const [localTerminalCwd, setLocalTerminalCwd] = useState("");
  const [localTerminalKey, setLocalTerminalKey] = useState(1);
  const [terminalMaximized, setTerminalMaximized] = useState(false);
  const [terminalCommand, setTerminalCommand] = useState<TerminalCommandRequest | null>(null);

  // 站点列表与新建/编辑站点弹窗状态
  const [sites, setSites] = useState<SiteConfig[]>([]);
  const [siteModal, setSiteModal] = useState<{
    open: boolean;
    editing: SiteConfig | null;
    defaultProtocol: Protocol;
  }>({ open: false, editing: null, defaultProtocol: "sftp" });

  // 多标签远程会话状态
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectingSiteId, setConnectingSiteId] = useState<string | null>(null);

  // 本地文件系统状态
  const [localRoots, setLocalRoots] = useState<LocalRoot[]>([]);
  const [localPath, setLocalPath] = useState("");
  const [localEntries, setLocalEntries] = useState<FileEntry[]>([]);
  const [localLoading, setLocalLoading] = useState(false);

  // 远程文件系统状态
  const [remotePath, setRemotePath] = useState("/");
  const [remoteEntries, setRemoteEntries] = useState<FileEntry[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);

  // 并发传输队列与系统拖放高亮状态
  const [transfers, setTransfers] = useState<TransferTask[]>([]);
  const [osDragOver, setOsDragOver] = useState(false);

  // 供原生拖放事件与传输完成回调读取最新路径/会话 ID 的引用
  const activeSessionIdRef = useRef<string | null>(null);
  const remotePathRef = useRef<string>("/");
  const localPathRef = useRef<string>("");

  // 远程文本在线轻编辑器状态
  const [editor, setEditor] = useState<{
    path: string;
    content: string;
  } | null>(null);

  // 跨平台确认/输入弹窗、SSH 主机指纹确认/告警弹窗、已知主机管理、托盘偏好与远端硬件指标
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [hostKeyPrompt, setHostKeyPrompt] = useState<{
    prompt: HostKeyPrompt;
    retry?: () => Promise<void>;
  } | null>(null);
  const [knownHostsOpen, setKnownHostsOpen] = useState(false);
  const [auditLogsOpen, setAuditLogsOpen] = useState(false);
  const [sshKeysOpen, setSshKeysOpen] = useState(false);
  const [sshConfigImportOpen, setSshConfigImportOpen] = useState(false);
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [serverMetrics, setServerMetrics] = useState<ServerMetrics | null>(null);
  const [localMetrics, setLocalMetrics] = useState<ServerMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [remoteRttMs, setRemoteRttMs] = useState<number | null>(null);
  const [remoteCpuHistory, setRemoteCpuHistory] = useState<CpuTrendPoint[]>([]);
  const [localCpuHistory, setLocalCpuHistory] = useState<CpuTrendPoint[]>([]);

  // 可拖拽双栏宽度比例（左侧本地栏百分比）与命令栏聚焦引用
  const [splitRatio, setSplitRatio] = useState(46);
  const [resizingPanes, setResizingPanes] = useState(false);
  const panesRef = useRef<HTMLDivElement>(null);
  const quickConnectInputRef = useRef<HTMLInputElement>(null);

  const openConfirm = useCallback(
    (title: string, message: string, options?: { confirmLabel?: string; danger?: boolean }) =>
      new Promise<boolean>((resolve) => {
        setDialog({
          kind: "confirm",
          title,
          message,
          confirmLabel: options?.confirmLabel,
          danger: options?.danger,
          resolve,
        });
      }),
    []
  );

  const openPrompt = useCallback(
    (
      title: string,
      options?: {
        message?: string;
        defaultValue?: string;
        placeholder?: string;
        confirmLabel?: string;
      }
    ) =>
      new Promise<string | null>((resolve) => {
        setDialog({
          kind: "prompt",
          title,
          message: options?.message,
          defaultValue: options?.defaultValue,
          placeholder: options?.placeholder,
          confirmLabel: options?.confirmLabel,
          resolve,
        });
      }),
    []
  );

  // 右下角轻提示通知队列
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    applyAppTheme(themeId);
  }, [themeId]);

  useEffect(() => {
    applyAppLocale(locale, false);
  }, [locale]);

  const activeSession = sessions.find((s) => s.sessionId === activeSessionId) ?? null;
  activeSessionIdRef.current = activeSessionId;
  remotePathRef.current = remotePath;
  localPathRef.current = localPath;
  const activeSupportsShellRef = useRef<boolean>(Boolean(activeSession?.supportsShell));
  activeSupportsShellRef.current = Boolean(activeSession?.supportsShell);
  const activeHomeDirRef = useRef<string | null>(activeSession?.homeDir ?? null);
  activeHomeDirRef.current = activeSession?.homeDir ?? null;
  const lastUploadDirBySessionRef = useRef<Record<string, string>>({});
  const [pendingUpload, setPendingUpload] = useState<{
    sessionId: string;
    localPaths: string[];
    initialDir: string;
    homeDir?: string | null;
  } | null>(null);
  const localListSeqRef = useRef(0);
  const remoteListSeqRef = useRef(0);

  // 远端 SFTP/SSH 实时硬件、温度、网卡流量与 CPU 趋势采集（面板开启时每 5 秒刷新，关闭时 15 秒轻量刷新）
  const fetchRemoteMetricsNow = useCallback(async (sid: string) => {
    setMetricsLoading(true);
    const t0 = performance.now();
    try {
      const m = await api.remoteServerMetrics(sid);
      // 切标签竞态防护：await 返回后复核当前活跃会话 ID，避免旧主机指标覆盖新标签
      if (activeSessionIdRef.current !== sid) return;
      const elapsed = Math.round(performance.now() - t0);
      setRemoteRttMs(Math.max(1, elapsed - 350));
      setServerMetrics(m);
      if (m.cpuUsagePct != null) {
        setRemoteCpuHistory((prev) =>
          [...prev, { ts: m.timestamp || Math.floor(Date.now() / 1000), cpu: m.cpuUsagePct! }].slice(
            -180
          )
        );
      }
    } catch {
      // 受限 SFTP-only 账号不支持 exec 通道时静默忽略，不影响文件浏览
    } finally {
      if (activeSessionIdRef.current === sid) {
        setMetricsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    setRemoteCpuHistory([]);
    setRemoteRttMs(null);
    if (!activeSession?.supportsShell) {
      setServerMetrics(null);
      setMetricsLoading(false);
      return;
    }
    let cancelled = false;
    const sid = activeSession.sessionId;
    const run = async () => {
      if (cancelled) return;
      await fetchRemoteMetricsNow(sid);
    };
    void run();
    const timer = window.setInterval(() => {
      void run();
    }, monitorOpen ? 5000 : 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeSession?.sessionId, activeSession?.supportsShell, monitorOpen, fetchRemoteMetricsNow]);

  // 无远端 SSH 会话时，监控面板自动采集本机操作系统实时指标（Windows/Unix 差异化采集）
  const fetchLocalMetricsNow = useCallback(async () => {
    setMetricsLoading(true);
    try {
      const m = await api.localServerMetrics();
      setLocalMetrics(m);
      if (m.cpuUsagePct != null) {
        setLocalCpuHistory((prev) =>
          [...prev, { ts: m.timestamp || Math.floor(Date.now() / 1000), cpu: m.cpuUsagePct! }].slice(
            -180
          )
        );
      }
    } catch {
      // 忽略本机偶发采集失败
    } finally {
      if (!activeSupportsShellRef.current) {
        setMetricsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!monitorOpen || activeSession?.supportsShell) return;
    let cancelled = false;
    const run = async () => {
      if (cancelled) return;
      await fetchLocalMetricsNow();
    };
    void run();
    const timer = window.setInterval(() => {
      void run();
    }, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [monitorOpen, activeSession?.supportsShell, fetchLocalMetricsNow]);

  /** 从远程文件面板一键在 SSH 终端进入指定目录（安全转义并拦截控制字符注入） */
  const handleOpenDirInTerminal = useCallback(
    (dirPath: string) => {
      const cmd = buildSafeCdCommand(dirPath);
      if (!cmd) {
        pushToast("远程目录包含非法控制字符或危险元字符，已阻止发送到终端", "error");
        return;
      }
      setTransferOpen(false);
      setTerminalMode("ssh");
      setTerminalOpen(true);
      setTerminalCommand({ id: Date.now() + Math.random(), text: cmd });
    },
    [pushToast]
  );

  /** 在指定本地目录一键打开本地终端（使用 Windows 默认终端配置，无需连接远程服务器） */
  const handleOpenLocalDirInTerminal = useCallback((dirPath: string) => {
    setTransferOpen(false);
    setLocalTerminalCwd(dirPath);
    setLocalTerminalKey((k) => k + 1);
    setTerminalMode("local");
    setTerminalOpen(true);
  }, []);

  /** 从远程文件面板将文件/目录完整路径插入 SSH 终端当前光标位置（拦截换行与控制字符注入） */
  const handleInsertPathToTerminal = useCallback(
    (filePath: string) => {
      const formatted = buildSafeInsertPath(filePath);
      if (!formatted) {
        pushToast("远程路径包含非法换行符或控制字符，已阻止插入终端", "error");
        return;
      }
      setTransferOpen(false);
      setTerminalMode("ssh");
      setTerminalOpen(true);
      setTerminalCommand({ id: Date.now() + Math.random(), text: formatted });
    },
    [pushToast]
  );

  /** 方案 A 权益校验：7 天试用期与 Pro 订阅全放行，到期后对 Pro 高阶功能弹出温和订阅引导 */
  const requirePro = useCallback(
    (feature: ProFeatureKey): boolean => {
      if (hasProAccess(license)) return true;
      setSubscriptionOpen(true);
      const msgKey =
        feature === "multi_session"
          ? "license.proGateMultiSession"
          : feature === "advanced_protocol"
            ? "license.proGateProtocol"
            : feature === "proxy_jump"
              ? "license.proGateJump"
              : feature === "pro_theme"
                ? "license.proGateTheme"
                : "license.proGateFeature";
      pushToast(t(msgKey), "info");
      return false;
    },
    [license, pushToast, t]
  );

  const handleSelectTheme = useCallback(
    (nextId: AppThemeId) => {
      if (!isFreeTheme(nextId) && !requirePro("pro_theme")) return;
      setThemeId(nextId);
    },
    [requirePro]
  );

  /** 将当前终端（SSH 或本地终端）弹出为独立原生操作系统窗口 */
  const handlePopOutTerminal = async () => {
    if (terminalMode === "local") {
      try {
        await api.openLocalTerminalWindow(localTerminalCwd || localPath || undefined);
        setTerminalOpen(false);
        setTerminalMaximized(false);
        pushToast("已打开独立本地终端窗口（Windows 默认配置）", "info");
      } catch (err) {
        pushToast(String(err), "error");
      }
      return;
    }
    if (!activeSession?.supportsShell) return;
    if (!requirePro("popout_terminal")) return;
    try {
      await api.openTerminalWindow(activeSession.sessionId, remotePath);
      setTerminalOpen(false);
      setTerminalMaximized(false);
      pushToast(`已打开独立终端窗口：${activeSession.name}`, "info");
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  /** 切换「关闭窗口时最小化到系统托盘」偏好并持久化 */
  const handleToggleMinimizeToTray = async () => {
    const next = !minimizeToTray;
    try {
      const updated = await api.setMinimizeToTray(next);
      setMinimizeToTray(updated.minimizeToTray);
      pushToast(
        updated.minimizeToTray
          ? "已开启：关闭窗口时将最小化到系统托盘"
          : "已关闭：点击关闭按钮将直接退出程序",
        "info"
      );
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    remotePathRef.current = remotePath;
  }, [remotePath]);

  useEffect(() => {
    localPathRef.current = localPath;
  }, [localPath]);

  const loadLocalDir = useCallback(
    async (path: string) => {
      const seq = ++localListSeqRef.current;
      setLocalLoading(true);
      try {
        const list = await api.localListDir(path);
        if (localListSeqRef.current !== seq) return;
        setLocalPath(path);
        setLocalEntries(list);
      } catch (err) {
        if (localListSeqRef.current === seq) {
          pushToast(String(err), "error");
        }
      } finally {
        if (localListSeqRef.current === seq) {
          setLocalLoading(false);
        }
      }
    },
    [pushToast]
  );

  const loadRemoteDir = useCallback(
    async (sessionId: string, path: string, options?: { silent?: boolean }) => {
      const seq = ++remoteListSeqRef.current;
      if (!options?.silent) setRemoteLoading(true);
      try {
        const list = await api.remoteListDir(sessionId, path);
        setSessions((prev) =>
          prev.map((s) => (s.sessionId === sessionId ? { ...s, currentPath: path } : s))
        );
        if (activeSessionIdRef.current !== sessionId || remoteListSeqRef.current !== seq) {
          return;
        }
        remotePathRef.current = path;
        setRemotePath(path);
        setRemoteEntries(list);
      } catch (err) {
        if (
          !options?.silent &&
          activeSessionIdRef.current === sessionId &&
          remoteListSeqRef.current === seq
        ) {
          pushToast(String(err), "error");
        }
      } finally {
        if (
          !options?.silent &&
          activeSessionIdRef.current === sessionId &&
          remoteListSeqRef.current === seq
        ) {
          setRemoteLoading(false);
        }
      }
    },
    [pushToast]
  );

  // 启动初始化：并行加载站点列表、本地盘符、主目录、历史传输记录与托盘偏好，并订阅传输进度事件
  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    (async () => {
      try {
        const [siteList, roots, home, existingTransfers, appSettings, licStatus] = await Promise.all([
          api.listSites(),
          api.localListRoots(),
          api.localHomeDir(),
          api.listTransfers(),
          api.getAppSettings().catch(() => ({ minimizeToTray: true })),
          api.getLicenseStatus().catch(() => null),
        ]);
        if (disposed) return;
        setSites(siteList);
        setLocalRoots(roots);
        setTransfers(existingTransfers);
        setMinimizeToTray(appSettings.minimizeToTray);
        if (licStatus) {
          setLicense(licStatus);
          if (!licStatus.active) {
            setThemeId((prev) =>
              isFreeTheme(prev) ? prev : getAppTheme(prev).mode === "dark" ? "dark" : "light"
            );
          }
        }
        await loadLocalDir(home);
      } catch (err) {
        if (!disposed) {
          pushToast(`初始化失败: ${String(err)}`, "error");
        }
      }

      const fn = await api.onTransferUpdate((task) => {
        setTransfers((prev) => {
          const idx = prev.findIndex((t) => t.id === task.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = task;
            return copy;
          }
          return [task, ...prev];
        });
        if (task.status === "completed") {
          if (task.direction === "upload" && activeSessionIdRef.current === task.sessionId) {
            void loadRemoteDir(task.sessionId, remotePathRef.current);
          } else if (task.direction === "download" && localPathRef.current) {
            void loadLocalDir(localPathRef.current);
          }
        }
      });
      if (disposed) {
        fn();
      } else {
        unlisten = fn;
      }
    })();

    return () => {
      disposed = true;
      if (unlisten) unlisten();
    };
  }, [loadLocalDir, loadRemoteDir, pushToast]);

  // 监听操作系统文件资源管理器 / Finder 原生拖放事件，支持文件与文件夹递归上传
  useEffect(() => {
    let disposed = false;
    let unlistenDrop: (() => void) | undefined;
    (async () => {
      try {
        const fn = await getCurrentWebview().onDragDropEvent(async (event) => {
          const payload = event.payload;
          if (payload.type === "enter" || payload.type === "over") {
            if (activeSessionIdRef.current) {
              setOsDragOver(true);
            }
          } else if (payload.type === "leave") {
            setOsDragOver(false);
          } else if (payload.type === "drop") {
            setOsDragOver(false);
            const sid = activeSessionIdRef.current;
            if (!sid) {
              pushToast("请先连接远程站点，再拖入文件或文件夹上传", "error");
              return;
            }
            if (payload.paths.length === 0) return;
            const remembered = lastUploadDirBySessionRef.current[sid];
            const cur = remotePathRef.current;
            const initialDir =
              cur && cur !== "/"
                ? cur
                : remembered || activeHomeDirRef.current || cur || "/";
            setPendingUpload({
              sessionId: sid,
              localPaths: payload.paths,
              initialDir,
              homeDir: activeHomeDirRef.current,
            });
          }
        });
        if (disposed) {
          fn();
        } else {
          unlistenDrop = fn;
        }
      } catch {
        // 非 Tauri 浏览器预览模式下忽略原生拖放注册
      }
    })();

    return () => {
      disposed = true;
      if (unlistenDrop) unlistenDrop();
    };
  }, [loadRemoteDir, pushToast]);

  const activateSession = useCallback(
    async (sess: SessionInfo) => {
      setSessions((prev) => {
        if (prev.some((s) => s.sessionId === sess.sessionId)) return prev;
        return [...prev, sess];
      });
      // 同步更新 ref，避免紧随其后的 loadRemoteDir 在内网毫秒级返回时因 React 尚未重渲染而被误判为旧标签丢弃
      activeSessionIdRef.current = sess.sessionId;
      setActiveSessionId(sess.sessionId);
      setTerminalOpen(false);
      await loadRemoteDir(sess.sessionId, sess.currentPath || "/");
    },
    [loadRemoteDir]
  );

  /** 统一拦截 SSH 主机密钥首次确认 / 指纹变更阻断告警；其他错误弹出 Toast */
  const handleConnectError = useCallback(
    (err: unknown, retry?: () => Promise<void>) => {
      const parsed = parseHostKeyError(err);
      if (parsed) {
        setHostKeyPrompt({
          prompt: parsed,
          retry: parsed.kind === "unknown" ? retry : undefined,
        });
        return;
      }
      pushToast(String(err), "error");
    },
    [pushToast]
  );

  const handleQuickConnect = async (uri: string) => {
    const lower = uri.trim().toLowerCase();
    if (!lower.startsWith("sftp://") && !requirePro("advanced_protocol")) return;
    if (lower.includes("jump=") && !requirePro("proxy_jump")) return;
    if (sessions.length >= FREE_MAX_CONCURRENT_SESSIONS && !requirePro("multi_session")) return;
    setConnecting(true);
    try {
      const sess = await api.quickConnectUri(uri);
      await activateSession(sess);
      pushToast(`已连接到 ${sess.host}`, "success");
    } catch (err) {
      handleConnectError(err, () => handleQuickConnect(uri));
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectSite = async (site: SiteConfig) => {
    if (!isFreeProtocol(site.protocol) && !requirePro("advanced_protocol")) return;
    if (site.jumpHost?.trim() && !requirePro("proxy_jump")) return;
    if (
      sessions.length >= FREE_MAX_CONCURRENT_SESSIONS &&
      !sessions.some((s) => s.siteId === site.id) &&
      !requirePro("multi_session")
    ) {
      return;
    }
    setConnectingSiteId(site.id);
    try {
      const sess = await api.connectSavedSite(site.id);
      await activateSession(sess);
      pushToast(`已连接到 ${site.name}`, "success");
    } catch (err) {
      handleConnectError(err, () => handleConnectSite(site));
    } finally {
      setConnectingSiteId(null);
    }
  };

  const handleSaveSite = async (
    input: SiteInput,
    connectAfter: boolean,
    openTerminalAfter = false
  ) => {
    let saved: SiteConfig;
    try {
      saved = await api.saveSite(input);
      const list = await api.listSites();
      setSites(list);
      pushToast(`已保存站点「${saved.name}」`, "success");
    } catch (err) {
      pushToast(String(err), "error");
      throw err;
    }

    if (connectAfter) {
      const doConnect = async () => {
        setConnectingSiteId(saved.id);
        try {
          const sess = await api.connectSavedSite(
            saved.id,
            input.secret ?? undefined,
            input.passphrase ?? undefined,
            input.jumpSecret ?? undefined,
            input.jumpPassphrase ?? undefined
          );
          await activateSession(sess);
          if (openTerminalAfter && sess.supportsShell) {
            setTerminalMode("ssh");
            setTransferOpen(false);
            setTerminalOpen(true);
          }
        } catch (err) {
          handleConnectError(err, doConnect);
        } finally {
          setConnectingSiteId(null);
        }
      };
      await doConnect();
    }
  };

  const handleDeleteSite = async (site: SiteConfig) => {
    const ok = await openConfirm(
      "删除站点",
      `确认删除站点「${site.name}」及其保存在系统凭据库中的密钥？`,
      { confirmLabel: "删除", danger: true }
    );
    if (!ok) return;
    try {
      await api.deleteSite(site.id);
      setSites((prev) => prev.filter((s) => s.id !== site.id));
      pushToast(`已删除站点「${site.name}」`);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleDisconnect = async (sessionId: string) => {
    try {
      await api.disconnectSession(sessionId);
    } catch (err) {
      pushToast(String(err), "error");
    }
    const next = sessions.filter((s) => s.sessionId !== sessionId);
    setSessions(next);
    if (activeSessionIdRef.current === sessionId) {
      const fallback = next[0] ?? null;
      const nextId = fallback ? fallback.sessionId : null;
      activeSessionIdRef.current = nextId;
      setActiveSessionId(nextId);
      if (fallback) {
        if (!fallback.supportsShell) setTerminalOpen(false);
        void loadRemoteDir(fallback.sessionId, fallback.currentPath);
      } else {
        remotePathRef.current = "/";
        setRemotePath("/");
        setRemoteEntries([]);
        setTerminalOpen(false);
      }
    }
  };

  // 站点配置本地 JSON 文件备份导出与导入
  const handleExportSites = async () => {
    try {
      const target = await save({
        defaultPath: "xiaorui_FTP-sites-backup.json",
        filters: [{ name: "JSON 备份文件", extensions: ["json"] }],
        title: "导出站点备份（不含敏感密钥）",
      });
      if (!target) return;
      await api.exportSitesToFile(target);
      pushToast(`站点备份已保存至 ${target}`, "success");
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleImportSites = async () => {
    try {
      const picked = await open({
        multiple: false,
        filters: [{ name: "JSON 备份文件", extensions: ["json"] }],
        title: "选择要导入的站点备份 JSON 文件",
      });
      if (typeof picked !== "string" || !picked) return;
      const count = await api.importSitesFromFile(picked);
      setSites(await api.listSites());
      pushToast(`成功导入 ${count} 个站点（密钥需按需重新填写）`, "success");
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  // 统一弹出远程上传目录选择窗，确保每次上传前由用户明确确认目标目录
  const requestUploadWithTarget = (sessionId: string, localPaths: string[]) => {
    if (localPaths.length === 0) return;
    const remembered = lastUploadDirBySessionRef.current[sessionId];
    const initialDir =
      remotePath && remotePath !== "/"
        ? remotePath
        : remembered || activeSession?.homeDir || remotePath || "/";
    setPendingUpload({
      sessionId,
      localPaths,
      initialDir,
      homeDir: activeSession?.homeDir ?? null,
    });
  };

  const handleConfirmUploadTarget = async (targetDir: string) => {
    const req = pendingUpload;
    setPendingUpload(null);
    if (!req) return;
    lastUploadDirBySessionRef.current[req.sessionId] = targetDir;
    try {
      const queued = await api.enqueueUploadPaths(req.sessionId, req.localPaths, targetDir);
      if (queued.length > 0) {
        setTransferOpen(true);
        pushToast(`已加入 ${queued.length} 个上传任务到 ${targetDir}`, "success");
      } else {
        await loadRemoteDir(req.sessionId, targetDir);
        pushToast(`已在远程 ${targetDir} 创建空文件夹`, "success");
      }
      if (activeSessionIdRef.current === req.sessionId && targetDir !== remotePathRef.current) {
        void loadRemoteDir(req.sessionId, targetDir, { silent: true });
      }
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  // 文件与文件夹递归上传/下载调度
  const handleUploadEntry = async (entry: FileEntry) => {
    if (!activeSession) return;
    requestUploadWithTarget(activeSession.sessionId, [entry.path]);
  };

  const handleDownloadEntry = async (entry: FileEntry, askLocation = true) => {
    if (!activeSession) return;
    try {
      let queued: TransferTask[];
      if (askLocation) {
        if (entry.isDir) {
          const pickedDir = await open({
            directory: true,
            multiple: false,
            defaultPath: localPath || undefined,
            title: `选择文件夹「${entry.name}」的下载保存目录`,
          });
          if (typeof pickedDir !== "string" || !pickedDir) return;
          queued = await api.enqueueDownload(activeSession.sessionId, entry.path, {
            localDir: pickedDir,
            isDir: true,
            sizeHint: entry.size,
          });
        } else {
          const sep = localPath.includes("\\") ? "\\" : "/";
          const defaultSavePath = localPath
            ? `${localPath.endsWith(sep) ? localPath : localPath + sep}${entry.name}`
            : entry.name;
          const pickedFile = await save({
            defaultPath: defaultSavePath,
            title: `选择「${entry.name}」的保存位置`,
          });
          if (!pickedFile) return;
          queued = await api.enqueueDownload(activeSession.sessionId, entry.path, {
            localFilePath: pickedFile,
            isDir: false,
            sizeHint: entry.size,
          });
        }
      } else {
        if (!localPath) return;
        queued = await api.enqueueDownload(activeSession.sessionId, entry.path, {
          localDir: localPath,
          isDir: entry.isDir,
          sizeHint: entry.size,
        });
      }

      if (queued.length > 0) {
        setTransferOpen(true);
        pushToast(
          entry.isDir
            ? `已递归加入文件夹「${entry.name}」共 ${queued.length} 个文件下载`
            : `已加入下载队列：${entry.name}`,
          "success"
        );
      } else if (entry.isDir) {
        if (localPath) void loadLocalDir(localPath);
        pushToast(`已在本地创建空文件夹「${entry.name}」`, "success");
      }
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleUploadFromPicker = async () => {
    if (!activeSession) return;
    const picked = await open({ multiple: true, title: "选择要上传的文件" });
    if (!picked) return;
    const paths = Array.isArray(picked) ? picked : [picked];
    requestUploadWithTarget(activeSession.sessionId, paths);
  };

  const handleUploadFolderFromPicker = async () => {
    if (!activeSession) return;
    const picked = await open({
      directory: true,
      multiple: true,
      title: "选择要递归上传的文件夹",
    });
    if (!picked) return;
    const paths = Array.isArray(picked) ? picked : [picked];
    requestUploadWithTarget(activeSession.sessionId, paths);
  };

  // 远程文件系统操作（新建目录、重命名、删除、修改权限、在线编辑）
  const handleRemoteMkdir = async () => {
    if (!activeSession) return;
    const name = await openPrompt("新建远程文件夹", {
      placeholder: "请输入新文件夹名称",
      confirmLabel: "创建",
    });
    if (!name?.trim()) return;
    const target = remotePath === "/" ? `/${name.trim()}` : `${remotePath}/${name.trim()}`;
    try {
      await api.remoteMkdir(activeSession.sessionId, target);
      await loadRemoteDir(activeSession.sessionId, remotePath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleRemoteRename = async (entry: FileEntry) => {
    if (!activeSession) return;
    const nextName = await openPrompt("重命名远程项", {
      defaultValue: entry.name,
      confirmLabel: "重命名",
    });
    if (!nextName?.trim() || nextName.trim() === entry.name) return;
    const parent = remotePath === "/" ? "" : remotePath;
    try {
      await api.remoteRename(activeSession.sessionId, entry.path, `${parent}/${nextName.trim()}`);
      await loadRemoteDir(activeSession.sessionId, remotePath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleRemoteDelete = async (entry: FileEntry) => {
    if (!activeSession) return;
    const ok = await openConfirm(
      "删除远程项",
      `确认删除远程${entry.isDir ? "目录（含全部子内容）" : "文件"}「${entry.name}」？此操作不可撤销。`,
      { confirmLabel: "删除", danger: true }
    );
    if (!ok) return;
    try {
      await api.remoteDelete(activeSession.sessionId, entry.path, entry.isDir);
      await loadRemoteDir(activeSession.sessionId, remotePath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleRemoteChmod = async (entry: FileEntry) => {
    if (!activeSession) return;
    const defaultOctal = entry.mode != null ? entry.mode.toString(8).padStart(3, "0") : "644";
    const input = await openPrompt(`修改「${entry.name}」权限 (CHMOD)`, {
      message: "请输入 3 位八进制权限值（例如 755 或 644）：",
      defaultValue: defaultOctal,
      confirmLabel: "应用",
    });
    const trimmed = input?.trim() ?? "";
    if (!trimmed) return;
    if (!/^[0-7]{3,4}$/.test(trimmed)) {
      pushToast("请输入有效的 3~4 位八进制权限值（如 755 或 0644）", "error");
      return;
    }
    const parsed = parseInt(trimmed, 8);
    try {
      await api.remoteChmod(activeSession.sessionId, entry.path, parsed);
      await loadRemoteDir(activeSession.sessionId, remotePath);
      pushToast(`已更新权限为 ${trimmed}`, "success");
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleOpenEditor = async (entry: FileEntry) => {
    if (!activeSession) return;
    if (!requirePro("online_editor")) return;
    try {
      const text = await api.remoteReadText(activeSession.sessionId, entry.path);
      setEditor({ path: entry.path, content: text });
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  // 本地文件系统操作（新建目录、重命名、删除）
  const handleLocalMkdir = async () => {
    const name = await openPrompt("新建本地文件夹", {
      placeholder: "请输入新文件夹名称",
      confirmLabel: "创建",
    });
    if (!name?.trim()) return;
    const sep = localPath.includes("\\") ? "\\" : "/";
    const base = localPath.endsWith(sep) ? localPath : `${localPath}${sep}`;
    try {
      await api.localMkdir(`${base}${name.trim()}`);
      await loadLocalDir(localPath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleLocalRename = async (entry: FileEntry) => {
    const nextName = await openPrompt("重命名本地项", {
      defaultValue: entry.name,
      confirmLabel: "重命名",
    });
    if (!nextName?.trim() || nextName.trim() === entry.name) return;
    const sep = localPath.includes("\\") ? "\\" : "/";
    const base = localPath.endsWith(sep) ? localPath : `${localPath}${sep}`;
    try {
      await api.localRename(entry.path, `${base}${nextName.trim()}`);
      await loadLocalDir(localPath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const handleLocalDelete = async (entry: FileEntry) => {
    const ok = await openConfirm(
      "删除本地项",
      `确认删除本地${entry.isDir ? "目录（含全部子内容）" : "文件"}「${entry.name}」？此操作不可撤销。`,
      { confirmLabel: "删除", danger: true }
    );
    if (!ok) return;
    try {
      await api.localDelete(entry.path, entry.isDir);
      await loadLocalDir(localPath);
    } catch (err) {
      pushToast(String(err), "error");
    }
  };

  const activeTransferCount = transfers.filter(
    (t) => t.status === "running" || t.status === "queued"
  ).length;

  const totalTransferSpeed = transfers.reduce(
    (sum, t) => (t.status === "running" ? sum + t.speedBps : sum),
    0
  );

  const connectedKeys = useMemo(
    () => new Set(sessions.map((s) => `${s.protocol}:${s.host}`)),
    [sessions]
  );

  // 全局桌面快捷键：Ctrl+K 聚焦快速直连，Ctrl+N 新建站点，F5 刷新目录
  useEffect(() => {
    const anyModalOpen =
      siteModal.open ||
      Boolean(editor) ||
      Boolean(dialog) ||
      knownHostsOpen ||
      auditLogsOpen ||
      sshKeysOpen ||
      sshConfigImportOpen ||
      Boolean(hostKeyPrompt);
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !anyModalOpen) {
        e.preventDefault();
        quickConnectInputRef.current?.focus();
        quickConnectInputRef.current?.select();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n" && !anyModalOpen) {
        e.preventDefault();
        setSiteModal({ open: true, editing: null, defaultProtocol: "sftp" });
      } else if (e.key === "F5" && !anyModalOpen) {
        e.preventDefault();
        if (activeSessionIdRef.current) {
          void loadRemoteDir(activeSessionIdRef.current, remotePathRef.current);
        } else if (localPathRef.current) {
          void loadLocalDir(localPathRef.current);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    auditLogsOpen,
    dialog,
    editor,
    hostKeyPrompt,
    knownHostsOpen,
    loadLocalDir,
    loadRemoteDir,
    siteModal.open,
    sshConfigImportOpen,
    sshKeysOpen,
  ]);

  // 拖拽双栏分割条实时调整左右宽度
  const handleStartResize = (e: React.MouseEvent) => {
    e.preventDefault();
    setResizingPanes(true);
    const onMove = (ev: MouseEvent) => {
      const rect = panesRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.min(76, Math.max(24, pct)));
    };
    const onUp = () => {
      setResizingPanes(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="app-shell">
      <TopBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        showLocalPane={showLocalPane}
        showRemotePane={showRemotePane}
        onToggleLocalPane={() => setShowLocalPane((v) => !v)}
        onToggleRemotePane={() => setShowRemotePane((v) => !v)}
        onShowBothPanes={() => {
          setShowLocalPane(true);
          setShowRemotePane(true);
        }}
        monitorOpen={monitorOpen}
        onToggleMonitor={() => {
          if (!monitorOpen && activeSession?.supportsShell && !requirePro("remote_monitor")) {
            return;
          }
          setMonitorOpen((v) => !v);
        }}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
        license={license}
        onOpenSubscription={() => setSubscriptionOpen(true)}
        transferOpen={transferOpen}
        activeTransferCount={activeTransferCount}
        onToggleTransfers={() => {
          setTransferOpen((v) => !v);
          if (!transferOpen) setTerminalOpen(false);
        }}
        localTerminalOpen={terminalOpen && terminalMode === "local"}
        onToggleLocalTerminal={() => {
          if (terminalOpen && terminalMode === "local") {
            setTerminalOpen(false);
            setTerminalMaximized(false);
          } else {
            setLocalTerminalCwd(localPath);
            setTerminalMode("local");
            setTransferOpen(false);
            setTerminalOpen(true);
          }
        }}
        canOpenTerminal={Boolean(activeSession?.supportsShell)}
        terminalOpen={terminalOpen && terminalMode === "ssh"}
        onToggleTerminal={() => {
          if (terminalOpen && terminalMode === "ssh") {
            setTerminalOpen(false);
            setTerminalMaximized(false);
          } else {
            setTerminalMode("ssh");
            setTransferOpen(false);
            setTerminalOpen(true);
          }
        }}
        connecting={connecting}
        quickConnectInputRef={quickConnectInputRef}
        onQuickConnect={handleQuickConnect}
        onNewSite={() =>
          setSiteModal({ open: true, editing: null, defaultProtocol: "sftp" })
        }
      />

      <div className="app-body">
        {sidebarOpen && (
          <SiteSidebar
            sites={sites}
            connectingSiteId={connectingSiteId}
            connectedKeys={connectedKeys}
            onConnect={handleConnectSite}
            onEdit={(site) =>
              setSiteModal({
                open: true,
                editing: site,
                defaultProtocol: site.protocol,
              })
            }
            onDelete={handleDeleteSite}
            onExport={handleExportSites}
            onImport={handleImportSites}
            onImportSshConfig={() => {
              if (requirePro("ssh_keys_config")) setSshConfigImportOpen(true);
            }}
            onOpenSshKeys={() => {
              if (requirePro("ssh_keys_config")) setSshKeysOpen(true);
            }}
            onOpenKnownHosts={() => setKnownHostsOpen(true)}
            onOpenAuditLogs={() => setAuditLogsOpen(true)}
          />
        )}

        <main className="workspace">
          {sessions.length > 0 && (
            <div className="session-tabs">
              {sessions.map((s) => {
                const meta = PROTOCOL_META[s.protocol];
                const isActive = s.sessionId === activeSessionId;
                return (
                  <div
                    key={s.sessionId}
                    className={`session-tab ${isActive ? "active" : ""}`}
                    onClick={() => {
                      activeSessionIdRef.current = s.sessionId;
                      setActiveSessionId(s.sessionId);
                      if (!s.supportsShell && terminalMode === "ssh") setTerminalOpen(false);
                      void loadRemoteDir(s.sessionId, s.currentPath);
                    }}
                  >
                    <span className="status-dot online" />
                    <span className={`proto-badge ${meta.badgeClass}`}>{meta.short}</span>
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.name}
                    </span>
                    <button
                      className="session-tab-close"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDisconnect(s.sessionId);
                      }}
                      title="断开连接"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div
            className="panes"
            ref={panesRef}
            style={
              (terminalOpen && terminalMaximized) ||
              (!showLocalPane && !showRemotePane && terminalOpen)
                ? { display: "none" }
                : undefined
            }
          >
            {showLocalPane && (
              <FilePane
                mode="local"
                title={t("pane.localTitle")}
                currentPath={localPath}
                entries={localEntries}
                loading={localLoading}
                roots={localRoots}
                canTransfer={Boolean(activeSession)}
                style={showRemotePane ? { flex: `0 0 ${splitRatio}%` } : undefined}
                onNavigate={(p) => void loadLocalDir(p)}
                onRefresh={() => void loadLocalDir(localPath)}
                onMkdir={() => void handleLocalMkdir()}
                onRename={(e) => void handleLocalRename(e)}
                onDelete={(e) => void handleLocalDelete(e)}
                onTransfer={(e) => void handleUploadEntry(e)}
                onCopyPath={(p) => pushToast(`已复制路径：${p}`, "info")}
                onDropEntryFromOtherPane={(e) => void handleDownloadEntry(e, false)}
                onOpenInTerminal={handleOpenLocalDirInTerminal}
              />
            )}

            {showLocalPane && showRemotePane && (
              <div
                className={`pane-resizer ${resizingPanes ? "dragging" : ""}`}
                onMouseDown={handleStartResize}
                title="拖动调节本地与远程分栏比例（双击重置）"
                onDoubleClick={() => setSplitRatio(46)}
              />
            )}

            {showRemotePane && (activeSession ? (
              <FilePane
                mode="remote"
                title={`${PROTOCOL_META[activeSession.protocol].short} · ${activeSession.host}`}
                currentPath={remotePath}
                entries={remoteEntries}
                loading={remoteLoading}
                remoteDisks={serverMetrics?.disks}
                canTransfer={true}
                supportsChmod={activeSession.supportsChmod}
                externalDropActive={osDragOver}
                onNavigate={(p) => void loadRemoteDir(activeSession.sessionId, p)}
                onRefresh={() => void loadRemoteDir(activeSession.sessionId, remotePath)}
                onMkdir={() => void handleRemoteMkdir()}
                onRename={(e) => void handleRemoteRename(e)}
                onDelete={(e) => void handleRemoteDelete(e)}
                onTransfer={(e) => void handleDownloadEntry(e, true)}
                onCopyPath={(p) => pushToast(`已复制远程路径：${p}`, "info")}
                onUploadFromPicker={() => void handleUploadFromPicker()}
                onUploadFolderFromPicker={() => void handleUploadFolderFromPicker()}
                onDropEntryFromOtherPane={(e) => void handleUploadEntry(e)}
                onEditFile={(e) => void handleOpenEditor(e)}
                onChmod={(e) => void handleRemoteChmod(e)}
                onOpenInTerminal={
                  activeSession.supportsShell ? handleOpenDirInTerminal : undefined
                }
                onInsertPathToTerminal={
                  activeSession.supportsShell ? handleInsertPathToTerminal : undefined
                }
              />
            ) : (
              <section className="pane">
                <div className="empty-state">
                  <img
                    src="/app-icon.png"
                    alt={t("app.fullName")}
                    style={{ width: 56, height: 56, borderRadius: 14, boxShadow: "var(--shadow-sm)" }}
                  />
                  <div className="empty-title">{t("app.fullName")}</div>
                  <p className="empty-desc">
                    {t("app.tagline")} · {t("app.welcomeDesc")}
                  </p>

                  <div className="quick-proto-grid">
                    <button
                      className="quick-proto-card"
                      onClick={() =>
                        setSiteModal({ open: true, editing: null, defaultProtocol: "sftp" })
                      }
                    >
                      <div
                        className="quick-proto-icon"
                        style={{ background: "rgba(16, 185, 129, 0.14)", color: "#059669" }}
                      >
                        <Lock size={17} />
                      </div>
                      <h4>{t("proto.sftpTitle")}</h4>
                      <p>{t("proto.sftpDesc")}</p>
                    </button>

                    <button
                      className="quick-proto-card"
                      onClick={() =>
                        setSiteModal({ open: true, editing: null, defaultProtocol: "s3" })
                      }
                    >
                      <div
                        className="quick-proto-icon"
                        style={{ background: "rgba(124, 58, 237, 0.14)", color: "#7c3aed" }}
                      >
                        <Cloud size={17} />
                      </div>
                      <h4>{t("proto.s3Title")}</h4>
                      <p>{t("proto.s3Desc")}</p>
                    </button>

                    <button
                      className="quick-proto-card"
                      onClick={() =>
                        setSiteModal({
                          open: true,
                          editing: null,
                          defaultProtocol: "ftps_explicit",
                        })
                      }
                    >
                      <div
                        className="quick-proto-icon"
                        style={{ background: "rgba(37, 99, 235, 0.14)", color: "#2563eb" }}
                      >
                        <Server size={17} />
                      </div>
                      <h4>{t("proto.ftpsTitle")}</h4>
                      <p>{t("proto.ftpsDesc")}</p>
                    </button>

                    <button
                      className="quick-proto-card"
                      onClick={() =>
                        setSiteModal({ open: true, editing: null, defaultProtocol: "webdav" })
                      }
                    >
                      <div
                        className="quick-proto-icon"
                        style={{ background: "rgba(8, 145, 178, 0.14)", color: "#0891b2" }}
                      >
                        <Globe size={17} />
                      </div>
                      <h4>{t("proto.webdavTitle")}</h4>
                      <p>{t("proto.webdavDesc")}</p>
                    </button>
                  </div>

                  <div className="empty-tips">
                    <span className="empty-tip-pill">
                      <ShieldCheck size={12} color="var(--success)" />
                      {t("app.tipKeyring")}
                    </span>
                    <span className="empty-tip-pill">
                      <Sparkles size={12} color="var(--accent)" />
                      {t("app.tipDragDrop")}
                    </span>
                  </div>
                </div>
              </section>
            ))}

            {!showLocalPane && !showRemotePane && !terminalOpen && (
              <section className="pane">
                <div className="empty-state">
                  <div className="empty-title">左右文件栏已隐藏</div>
                  <p className="empty-desc">
                    你可以在顶部「无文件栏 ▾」菜单中重新勾选本地或远程文件栏，或点击下方快捷恢复。
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => {
                        setShowLocalPane(true);
                        setShowRemotePane(true);
                      }}
                    >
                      恢复双栏
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setShowLocalPane(true)}
                    >
                      仅显示本地栏
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setShowRemotePane(true)}
                    >
                      仅显示远程栏
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>

          {transferOpen && (
            <TransferDrawer
              tasks={transfers}
              onCancel={async (id) => {
                try {
                  await api.cancelTransfer(id);
                } catch (err) {
                  pushToast(String(err), "error");
                }
              }}
              onClearFinished={async () => {
                try {
                  await api.clearFinishedTransfers();
                  setTransfers(await api.listTransfers());
                } catch (err) {
                  pushToast(String(err), "error");
                }
              }}
              onClose={() => setTransferOpen(false)}
            />
          )}

          {terminalOpen && terminalMode === "local" && (
            <TerminalDrawer
              key={`local-${localTerminalKey}`}
              mode="local"
              appThemeId={themeId}
              sessionId="__local__"
              sessionName="本地终端"
              cwd={localTerminalCwd || localPath}
              localCwd={localTerminalCwd || localPath}
              maximized={terminalMaximized || (!showLocalPane && !showRemotePane)}
              onToggleMaximize={() => setTerminalMaximized((v) => !v)}
              onPopOut={() => void handlePopOutTerminal()}
              onNotify={pushToast}
              onClose={() => {
                setTerminalOpen(false);
                setTerminalMaximized(false);
              }}
            />
          )}

          {terminalOpen && terminalMode === "ssh" && activeSession?.supportsShell && (
            <TerminalDrawer
              key={activeSession.sessionId}
              mode="ssh"
              appThemeId={themeId}
              remoteOsFamily={serverMetrics?.osFamily}
              sessionId={activeSession.sessionId}
              sessionName={activeSession.name}
              cwd={remotePath}
              homeDir={activeSession.homeDir}
              localCwd={localPath}
              maximized={terminalMaximized || (!showLocalPane && !showRemotePane)}
              pendingCommand={terminalCommand}
              onRemoteCwdDetected={(detectedPath) => {
                if (
                  activeSessionIdRef.current === activeSession.sessionId &&
                  detectedPath &&
                  detectedPath !== remotePathRef.current
                ) {
                  void loadRemoteDir(activeSession.sessionId, detectedPath, { silent: true });
                }
              }}
              onToggleMaximize={() => setTerminalMaximized((v) => !v)}
              onPopOut={() => void handlePopOutTerminal()}
              onNotify={pushToast}
              onClose={() => {
                setTerminalOpen(false);
                setTerminalMaximized(false);
              }}
            />
          )}
        </main>

        {/* 右侧直观系统监控与当前目录概览面板（远程 SSH 监控 / 本机监控自动切换） */}
        {monitorOpen && (
          <MonitorPanel
            mode={activeSession?.supportsShell ? "remote" : "local"}
            title={
              activeSession?.supportsShell
                ? activeSession.name
                : localMetrics?.hostname || "本机工作站"
            }
            hostLabel={activeSession?.supportsShell ? activeSession.host : "127.0.0.1"}
            userLabel={
              activeSession?.supportsShell
                ? sites.find((s) => s.id === activeSession.siteId)?.username || undefined
                : undefined
            }
            metrics={activeSession?.supportsShell ? serverMetrics : localMetrics}
            loading={metricsLoading}
            cpuHistory={activeSession?.supportsShell ? remoteCpuHistory : localCpuHistory}
            currentPath={activeSession ? remotePath : localPath}
            entries={activeSession ? remoteEntries : localEntries}
            onRefresh={() => {
              if (activeSession?.supportsShell) {
                void fetchRemoteMetricsNow(activeSession.sessionId);
              } else {
                void fetchLocalMetricsNow();
              }
            }}
            onNavigateDisk={(mountPath) => {
              if (activeSession?.supportsShell) {
                void loadRemoteDir(activeSession.sessionId, mountPath);
              } else {
                const winPath = /^\/[A-Za-z]:/.test(mountPath)
                  ? `${mountPath.slice(1, 3)}\\`
                  : mountPath;
                void loadLocalDir(winPath);
              }
            }}
            onClose={() => setMonitorOpen(false)}
          />
        )}
      </div>

      {/* 底部现代桌面状态栏（展示硬件温度监控、进程数、TCP 活跃连接、内核架构与 SSH 延迟，与右侧监控面板互补不重复） */}
      <footer className="status-bar">
        <span
          className="status-bar-item"
          title={(activeSession?.supportsShell ? serverMetrics : localMetrics)?.osName || undefined}
        >
          <span className={`status-dot ${activeSession ? "online" : ""}`} />
          {activeSession
            ? `${PROTOCOL_META[activeSession.protocol].short} · ${activeSession.host}`
            : "本机就绪 · 未连接远程站点"}
        </span>

        {activeSession?.insecureTransport && (
          <span
            className="metric-pill hot"
            title="当前会话使用明文协议传输，密码与文件内容在网络上未加密，请仅在受信任内网使用"
          >
            明文连接
          </span>
        )}
        {activeSession?.tlsSkipVerify && (
          <span
            className="metric-pill warn"
            title="当前会话已勾选忽略 TLS 证书校验，存在中间人攻击风险，仅限内网自签名测试"
          >
            已跳过 TLS 校验
          </span>
        )}

        {(() => {
          const statusMetrics = activeSession?.supportsShell ? serverMetrics : localMetrics;
          if (!statusMetrics) return null;
          const allTempTitle =
            statusMetrics.temperatures.length > 0
              ? `硬件温度传感器：\n${statusMetrics.temperatures
                  .map((t) => `${t.label}: ${t.tempC.toFixed(1)}°C`)
                  .join("\n")}`
              : undefined;
          return (
            <div className="metrics-strip">
              {statusMetrics.temperatures.slice(0, 3).map((t) => (
                <span
                  key={t.label}
                  className={`metric-pill tabular-nums ${
                    t.tempC >= 80 ? "hot" : t.tempC >= 68 ? "warn" : ""
                  }`}
                  title={allTempTitle}
                >
                  <Thermometer size={11} />
                  {t.label} {Math.round(t.tempC)}°C
                </span>
              ))}

              {statusMetrics.processCount != null && (
                <span
                  className="metric-pill tabular-nums"
                  title={`${activeSession?.supportsShell ? "远端" : "本机"}当前运行进程总数`}
                >
                  <Layers size={11} />
                  进程 {statusMetrics.processCount}
                </span>
              )}

              {statusMetrics.tcpEstablished != null && (
                <span
                  className="metric-pill tabular-nums"
                  title={`${activeSession?.supportsShell ? "远端" : "本机"}当前处于 ESTABLISHED 状态的活跃 TCP 连接数`}
                >
                  <Network size={11} />
                  TCP {statusMetrics.tcpEstablished}
                </span>
              )}

              {statusMetrics.kernelVersion && (
                <span
                  className="metric-pill tabular-nums"
                  title={`操作系统：${statusMetrics.osName} · 内核与架构：${statusMetrics.kernelVersion}`}
                >
                  <Cpu size={11} />
                  {statusMetrics.kernelVersion}
                </span>
              )}

              {activeSession?.supportsShell && remoteRttMs != null && (
                <span
                  className={`metric-pill tabular-nums ${
                    remoteRttMs >= 500 ? "hot" : remoteRttMs >= 200 ? "warn" : ""
                  }`}
                  title="SSH 监控通道估算往返延迟 (RTT)"
                >
                  <Activity size={11} />
                  延迟 {remoteRttMs}ms
                </span>
              )}
            </div>
          );
        })()}

        <div className="status-bar-right">
          {activeTransferCount > 0 && (
            <span className="status-bar-item tabular-nums" style={{ color: "var(--accent)" }}>
              <ArrowDownUp size={12} />
              传输中 {activeTransferCount}
              {totalTransferSpeed > 0 ? ` · ${formatBytes(totalTransferSpeed)}/s` : ""}
            </span>
          )}

          <span className="status-bar-item tabular-nums">
            {showLocalPane ? `本地 ${localEntries.length}` : ""}
            {showLocalPane && showRemotePane && activeSession ? " / " : ""}
            {showRemotePane && activeSession ? `远程 ${remoteEntries.length}` : ""}
          </span>

          <button
            type="button"
            className={`status-bar-btn ${minimizeToTray ? "active" : ""}`}
            onClick={() => void handleToggleMinimizeToTray()}
            title={
              minimizeToTray
                ? "当前：点击关闭按钮将最小化到系统托盘（点击切换为直接退出）"
                : "当前：点击关闭按钮将直接退出程序（点击开启关闭最小化到托盘）"
            }
          >
            <Minimize2 size={11} />
            {minimizeToTray ? "关闭→托盘" : "关闭→退出"}
          </button>
        </div>
      </footer>

      {siteModal.open && (
        <SiteModal
          key={siteModal.editing?.id ?? siteModal.defaultProtocol}
          initial={siteModal.editing}
          defaultProtocol={siteModal.defaultProtocol}
          onClose={() => setSiteModal((s) => ({ ...s, open: false }))}
          onSaveAndConnect={handleSaveSite}
        />
      )}

      {editor && activeSession && (
        <EditorModal
          filePath={editor.path}
          initialContent={editor.content}
          onClose={() => setEditor(null)}
          onSave={async (nextContent) => {
            try {
              await api.remoteWriteText(activeSession.sessionId, editor.path, nextContent);
              await loadRemoteDir(activeSession.sessionId, remotePath);
              pushToast(`已保存并回传 ${editor.path}`, "success");
            } catch (err) {
              pushToast(String(err), "error");
              throw err;
            }
          }}
        />
      )}

      {hostKeyPrompt && (
        <HostKeyModal
          prompt={hostKeyPrompt.prompt}
          onTrustUnknown={async (hostPort, algorithm, fingerprint) => {
            try {
              await api.trustKnownHost(hostPort, algorithm, fingerprint);
              const retryFn = hostKeyPrompt.retry;
              setHostKeyPrompt(null);
              pushToast(`已信任主机 ${hostPort} 的公钥指纹，正在继续连接...`, "info");
              if (retryFn) {
                await retryFn();
              }
            } catch (err) {
              pushToast(String(err), "error");
            }
          }}
          onOpenKnownHosts={() => setKnownHostsOpen(true)}
          onClose={() => setHostKeyPrompt(null)}
        />
      )}

      {knownHostsOpen && (
        <KnownHostsModal
          onClose={() => setKnownHostsOpen(false)}
          onNotify={pushToast}
        />
      )}

      {auditLogsOpen && (
        <AuditLogModal
          onClose={() => setAuditLogsOpen(false)}
          onNotify={pushToast}
        />
      )}

      {sshKeysOpen && (
        <SshKeyManagerModal
          activeSftpSession={activeSession?.supportsShell ? activeSession : null}
          onClose={() => setSshKeysOpen(false)}
          onNotify={pushToast}
        />
      )}

      {sshConfigImportOpen && (
        <SshConfigImportModal
          onImported={async (count) => {
            setSites(await api.listSites());
            pushToast(
              count > 0
                ? `已从 ~/.ssh/config 导入 ${count} 个新站点至「SSH Config」分组`
                : "所选主机均已存在于站点列表中，无需重复导入",
              "success"
            );
          }}
          onClose={() => setSshConfigImportOpen(false)}
          onNotify={pushToast}
        />
      )}

      {dialog && (
        <DialogModal dialog={dialog} onClose={() => setDialog(null)} />
      )}

      {pendingUpload && (
        <RemoteUploadTargetModal
          sessionId={pendingUpload.sessionId}
          initialDir={pendingUpload.initialDir}
          homeDir={pendingUpload.homeDir}
          localPaths={pendingUpload.localPaths}
          onConfirm={(dir) => void handleConfirmUploadTarget(dir)}
          onCancel={() => setPendingUpload(null)}
        />
      )}

      {subscriptionOpen && (
        <SubscriptionModal
          license={license}
          onRefresh={async () => {
            const st = await api.refreshStoreLicense();
            setLicense(st);
          }}
          onNotify={pushToast}
          onClose={() => setSubscriptionOpen(false)}
        />
      )}

      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.kind === "success" ? (
                <CheckCircle2 size={15} color="var(--success)" style={{ flexShrink: 0 }} />
              ) : t.kind === "error" ? (
                <AlertCircle size={15} color="var(--danger)" style={{ flexShrink: 0 }} />
              ) : (
                <Info size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
