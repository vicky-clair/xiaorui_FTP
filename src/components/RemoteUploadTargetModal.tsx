/**
 * 远程上传目标目录选择弹窗
 *
 * 在主窗口、嵌入式终端及独立终端窗口发起上传前弹出，让用户直观浏览并确认远端目标目录
 * （支持点选进入子目录、返回上级、一键回主目录、手动输入路径直达与就地新建目录），
 * 彻底避免因终端未同步或路径误判导致文件被上传到 `/` 或错误目录。
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  ChevronRight,
  Folder,
  FolderPlus,
  Home,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api/tauri";
import type { FileEntry } from "../types";
import { useI18n } from "../utils/i18n";
import { normalizePosixPath } from "../utils/terminalEnhance";

export interface RemoteUploadTargetModalProps {
  sessionId: string;
  initialDir: string;
  homeDir?: string | null;
  localPaths: string[];
  onConfirm: (targetDir: string) => void;
  onCancel: () => void;
}

function getBasename(p: string): string {
  const clean = p.replace(/[\\/]+$/, "");
  const idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

function getParentPosixPath(path: string): string {
  const norm = normalizePosixPath(path);
  if (norm === "/") return "/";
  const idx = norm.lastIndexOf("/");
  return idx <= 0 ? "/" : norm.slice(0, idx);
}

export const RemoteUploadTargetModal: React.FC<RemoteUploadTargetModalProps> = ({
  sessionId,
  initialDir,
  homeDir,
  localPaths,
  onConfirm,
  onCancel,
}) => {
  const { t } = useI18n();
  const startDir = useMemo(() => {
    const raw = initialDir?.trim();
    if (raw && raw !== "/") return normalizePosixPath(raw);
    if (homeDir && homeDir.startsWith("/")) return normalizePosixPath(homeDir);
    return "/";
  }, [initialDir, homeDir]);

  const [currentDir, setCurrentDir] = useState<string>(startDir);
  const [pathInput, setPathInput] = useState<string>(startDir);
  const [dirs, setDirs] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [creatingDir, setCreatingDir] = useState<boolean>(false);
  const [newDirName, setNewDirName] = useState<string>("");
  const reqSeqRef = useRef<number>(0);

  const loadDir = useCallback(
    async (targetPath: string) => {
      const norm = normalizePosixPath(targetPath || "/");
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const entries = await api.remoteListDir(sessionId, norm);
        if (reqSeqRef.current !== seq) return;
        const onlyDirs = entries
          .filter((e) => e.isDir)
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
        setCurrentDir(norm);
        setPathInput(norm);
        setDirs(onlyDirs);
      } catch (err) {
        if (reqSeqRef.current !== seq) return;
        setError(String(err));
      } finally {
        if (reqSeqRef.current === seq) {
          setLoading(false);
        }
      }
    },
    [sessionId]
  );

  useEffect(() => {
    void loadDir(startDir);
  }, [loadDir, startDir]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (creatingDir) {
          setCreatingDir(false);
          setNewDirName("");
        } else {
          onCancel();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [creatingDir, onCancel]);

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = pathInput.trim();
    if (!raw) return;
    const expanded =
      raw === "~" && homeDir
        ? homeDir
        : raw.startsWith("~/") && homeDir
          ? `${homeDir}/${raw.slice(2)}`
          : raw;
    void loadDir(expanded);
  };

  const handleCreateDir = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDirName.trim();
    if (!clean || clean.includes("/") || clean === "." || clean === "..") {
      setError("目录名不能为空，且不能包含斜杠 /");
      return;
    }
    const target = currentDir === "/" ? `/${clean}` : `${currentDir}/${clean}`;
    setError(null);
    try {
      await api.remoteMkdir(sessionId, target);
      setCreatingDir(false);
      setNewDirName("");
      await loadDir(target);
    } catch (err) {
      setError(`新建目录失败：${String(err)}`);
    }
  };

  const summaryText = useMemo(() => {
    if (localPaths.length === 0) return "";
    if (localPaths.length === 1) return getBasename(localPaths[0]);
    return `${getBasename(localPaths[0])} 等 ${localPaths.length} 个项目`;
  }, [localPaths]);

  const handleConfirm = () => {
    // 若用户刚在输入框修改了路径但未点跳转，优先以输入框路径为准
    const raw = pathInput.trim();
    let finalDir = currentDir;
    if (raw) {
      const expanded =
        raw === "~" && homeDir
          ? homeDir
          : raw.startsWith("~/") && homeDir
            ? `${homeDir}/${raw.slice(2)}`
            : raw;
      finalDir = normalizePosixPath(expanded);
    }
    onConfirm(finalDir);
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal"
        style={{ maxWidth: 560, width: "92vw" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Upload size={16} color="var(--accent)" />
            {t("upload.modalTitle")}
          </span>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {summaryText && (
            <div
              style={{
                fontSize: 12,
                color: "var(--text-secondary)",
                padding: "6px 10px",
                borderRadius: 6,
                background: "var(--surface-subtle)",
                display: "flex",
                alignItems: "center",
                gap: 6,
                overflow: "hidden",
              }}
              title={localPaths.join("\n")}
            >
              <span style={{ flexShrink: 0, color: "var(--text-muted)" }}>{t("upload.pendingLabel")}</span>
              <strong
                style={{
                  color: "var(--text)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {summaryText}
              </strong>
            </div>
          )}

          {/* 路径直达输入框 + 快捷操作按钮 */}
          <form onSubmit={handleJump} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button
              type="button"
              className="icon-btn"
              title="返回上一级目录"
              disabled={currentDir === "/" || loading}
              onClick={() => void loadDir(getParentPosixPath(currentDir))}
            >
              <ArrowUp size={15} />
            </button>
            {homeDir && (
              <button
                type="button"
                className="icon-btn"
                title={`回到主目录 (${homeDir})`}
                disabled={loading}
                onClick={() => void loadDir(homeDir)}
              >
                <Home size={15} />
              </button>
            )}
            <input
              className="form-input"
              style={{ flex: 1, fontFamily: "var(--font-mono)", fontSize: 12.5 }}
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder="/home/user/target-dir"
              aria-label="远程上传目录路径"
            />
            <button type="submit" className="btn btn-ghost" disabled={loading}>
              {t("upload.jump")}
            </button>
            <button
              type="button"
              className="icon-btn"
              title="在当前目录下新建子文件夹"
              onClick={() => {
                setCreatingDir((v) => !v);
                setNewDirName("");
              }}
            >
              <FolderPlus size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="刷新目录"
              disabled={loading}
              onClick={() => void loadDir(currentDir)}
            >
              <RefreshCw size={14} className={loading ? "spin" : ""} />
            </button>
          </form>

          {creatingDir && (
            <form
              onSubmit={(e) => void handleCreateDir(e)}
              style={{ display: "flex", gap: 6, alignItems: "center" }}
            >
              <input
                className="form-input"
                style={{ flex: 1, fontSize: 12.5 }}
                value={newDirName}
                onChange={(e) => setNewDirName(e.target.value)}
                placeholder={t("upload.newDirPlaceholder")}
                autoFocus
              />
              <button type="submit" className="btn btn-primary">
                {t("upload.createAndEnter")}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setCreatingDir(false);
                  setNewDirName("");
                }}
              >
                {t("upload.cancel")}
              </button>
            </form>
          )}

          {currentDir === "/" && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                color: "#d97706",
                background: "rgba(217, 119, 6, 0.1)",
                border: "1px solid rgba(217, 119, 6, 0.25)",
                borderRadius: 6,
                padding: "6px 10px",
              }}
            >
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span>{t("upload.rootWarning")}</span>
            </div>
          )}

          {error && (
            <div
              style={{
                fontSize: 12,
                color: "var(--danger)",
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                borderRadius: 6,
                padding: "6px 10px",
              }}
            >
              {error}
            </div>
          )}

          {/* 远端子目录浏览列表 */}
          <div
            style={{
              height: 250,
              overflowY: "auto",
              border: "1px solid var(--border)",
              borderRadius: 8,
              background: "var(--surface)",
            }}
          >
            {loading ? (
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  color: "var(--text-muted)",
                  fontSize: 13,
                }}
              >
                <Loader2 size={16} className="spin" />
                {t("upload.loading")}
              </div>
            ) : dirs.length === 0 ? (
              <div
                style={{
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-muted)",
                  fontSize: 12.5,
                }}
              >
                {t("upload.noSubdirs")}
              </div>
            ) : (
              dirs.map((d) => (
                <button
                  key={d.path}
                  type="button"
                  onClick={() => void loadDir(d.path)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "8px 12px",
                    border: "none",
                    borderBottom: "1px solid var(--border)",
                    background: "transparent",
                    color: "var(--text)",
                    cursor: "pointer",
                    textAlign: "left",
                    fontSize: 13,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <Folder size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{d.name}</span>
                  </span>
                  <ChevronRight size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                </button>
              ))
            )}
          </div>
        </div>

        <div
          className="modal-footer"
          style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}
        >
          <span
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              fontFamily: "var(--font-mono)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              flex: 1,
            }}
            title={currentDir}
          >
            {t("upload.targetPrefix")}
            {pathInput.trim() || currentDir}
          </span>
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              {t("upload.cancel")}
            </button>
            <button type="button" className="btn btn-primary" onClick={handleConfirm}>
              {t("upload.confirmBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
