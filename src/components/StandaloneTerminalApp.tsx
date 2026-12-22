/**
 * 独立原生操作系统 SSH 终端窗口应用
 *
 * 通过 URL 参数 `?mode=terminal&sessionId=...` 启动，复用主进程的活跃 SSH 连接，
 * 支持自由拖动到副屏、原生最大化/缩小、本地文件拖放直传 SFTP，以及一键切回主文件窗口。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { AlertCircle, CheckCircle2, FolderUp, Info } from "lucide-react";
import { api } from "../api/tauri";
import {
  APP_THEME_STORAGE_KEY,
  applyAppTheme,
  isValidAppThemeId,
  loadSavedAppThemeId,
  type AppThemeId,
} from "../utils/themes";
import { RemoteUploadTargetModal } from "./RemoteUploadTargetModal";
import { TerminalDrawer } from "./TerminalDrawer";

interface Toast {
  id: number;
  kind: "info" | "success" | "error";
  text: string;
}

export function StandaloneTerminalApp() {
  const params = new URLSearchParams(window.location.search);
  const terminalKind = params.get("kind") === "local" ? "local" : "ssh";
  const sessionId = params.get("sessionId") ?? (terminalKind === "local" ? "__local__" : "");
  const sessionName =
    terminalKind === "local"
      ? "本地终端"
      : params.get("name") || params.get("host") || "SSH 终端";
  const homeDir = params.get("homeDir") || null;
  const initialCwdParam = params.get("cwd") || "";
  const [cwd, setCwd] = useState<string>(() => {
    if (terminalKind === "local") return initialCwdParam;
    // SSH 登录 Shell 默认启动在 $HOME，若初始传入为 `/` 且已知远端主目录则优先指向 $HOME
    if (initialCwdParam && initialCwdParam !== "/") return initialCwdParam;
    return homeDir || initialCwdParam || "/";
  });
  const cwdRef = useRef<string>(cwd);
  cwdRef.current = cwd;

  const [appThemeId, setAppThemeId] = useState<AppThemeId>(() => loadSavedAppThemeId());
  const [dragOver, setDragOver] = useState(false);
  const [pendingUploadPaths, setPendingUploadPaths] = useState<string[] | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((text: string, kind: Toast["kind"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // 与主窗口实时同步 30 套外观与终端主题
  useEffect(() => {
    applyAppTheme(appThemeId, { persist: false });
  }, [appThemeId]);

  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === APP_THEME_STORAGE_KEY && isValidAppThemeId(ev.newValue)) {
        setAppThemeId(ev.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 独立 SSH 终端窗口支持直接拖入本地文件/文件夹，自动走 SFTP 队列递归上传到远端目录
  useEffect(() => {
    if (terminalKind !== "ssh" || !sessionId) return;
    let unlisten: (() => void) | undefined;
    (async () => {
      try {
        unlisten = await getCurrentWebview().onDragDropEvent(async (event) => {
          const payload = event.payload;
          if (payload.type === "enter" || payload.type === "over") {
            setDragOver(true);
          } else if (payload.type === "leave") {
            setDragOver(false);
          } else if (payload.type === "drop") {
            setDragOver(false);
            if (payload.paths.length === 0) return;
            setPendingUploadPaths(payload.paths);
          }
        });
      } catch {
        // 非 Tauri 浏览器预览模式忽略原生拖放监听
      }
    })();
    return () => {
      if (unlisten) unlisten();
    };
  }, [sessionId, terminalKind, pushToast]);

  if (terminalKind === "ssh" && !sessionId) {
    return (
      <div className="empty-state" style={{ height: "100vh" }}>
        <div className="empty-title">缺少 SSH 会话参数</div>
        <p className="empty-desc">请从主窗口已连接的 SFTP 会话点击「独立窗口」打开终端。</p>
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <TerminalDrawer
        mode={terminalKind}
        appThemeId={appThemeId}
        sessionId={sessionId}
        sessionName={sessionName}
        cwd={cwd}
        homeDir={homeDir}
        localCwd={terminalKind === "local" ? cwd : undefined}
        onRemoteCwdDetected={(detectedPath) => {
          cwdRef.current = detectedPath;
          setCwd(detectedPath);
        }}
        standalone={true}
        onNotify={pushToast}
      />

      {dragOver && (
        <div className="drop-overlay">
          <div className="drop-overlay-card">
            <FolderUp size={26} />
            <div style={{ fontWeight: 600, fontSize: 14 }}>松开鼠标，选择远端目标目录后上传</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
              默认位置：{cwd}
            </div>
          </div>
        </div>
      )}

      {pendingUploadPaths && terminalKind === "ssh" && (
        <RemoteUploadTargetModal
          sessionId={sessionId}
          initialDir={cwd}
          homeDir={homeDir}
          localPaths={pendingUploadPaths}
          onConfirm={async (targetDir) => {
            const paths = pendingUploadPaths;
            setPendingUploadPaths(null);
            cwdRef.current = targetDir;
            setCwd(targetDir);
            try {
              const queued = await api.enqueueUploadPaths(sessionId, paths, targetDir);
              pushToast(
                queued.length > 0
                  ? `已通过 SFTP 加入 ${queued.length} 个上传任务到 ${targetDir}`
                  : `已在远端 ${targetDir} 创建空文件夹`,
                "success"
              );
            } catch (err) {
              pushToast(`拖放上传失败：${String(err)}`, "error");
            }
          }}
          onCancel={() => setPendingUploadPaths(null)}
        />
      )}

      {toasts.length > 0 && (
        <div className="toast-container" style={{ bottom: 14 }}>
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
