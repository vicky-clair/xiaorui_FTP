/**
 * 底部可折叠并发传输队列抽屉组件
 *
 * 实时展示上传/下载任务进度条、已传输字节、实时传输速率与错误信息，
 * 支持取消正在进行的任务和一键清除已结束记录。
 */

import React from "react";
import { ArrowDown, ArrowUp, Trash2, X } from "lucide-react";
import { formatBytes, type TransferTask } from "../types";
import { useI18n } from "../utils/i18n";

interface TransferDrawerProps {
  tasks: TransferTask[];
  onCancel: (taskId: string) => void;
  onClearFinished: () => void;
  onClose: () => void;
}

export const TransferDrawer: React.FC<TransferDrawerProps> = ({
  tasks,
  onCancel,
  onClearFinished,
  onClose,
}) => {
  const { t } = useI18n();
  const statusLabel: Record<TransferTask["status"], string> = {
    queued: t("transfer.statusQueued"),
    running: t("transfer.statusRunning"),
    completed: t("transfer.statusCompleted"),
    failed: t("transfer.statusFailed"),
    cancelled: t("transfer.statusCancelled"),
  };
  const activeCount = tasks.filter(
    (t) => t.status === "running" || t.status === "queued"
  ).length;
  const doneCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="bottom-drawer">
      <div className="drawer-header">
        <span>{t("transfer.title")}</span>
        <span className={`drawer-pill ${activeCount > 0 ? "active" : ""}`}>
          {t("transfer.active", { count: activeCount })}
        </span>
        <span className="drawer-pill">{t("transfer.done", { count: doneCount })}</span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button type="button" className="btn-tool btn-tool-xs" onClick={onClearFinished}>
            <Trash2 size={12} />
            {t("transfer.clearFinished")}
          </button>
          <button type="button" className="btn-tool btn-tool-xs" onClick={onClose}>
            <X size={12} />
            {t("transfer.close")}
          </button>
        </div>
      </div>

      <div className="drawer-body">
        {tasks.length === 0 ? (
          <div style={{ padding: "28px 0", textAlign: "center", color: "var(--text-muted)" }}>
            {t("transfer.empty")}
          </div>
        ) : (
          tasks.map((task) => {
            const pct =
              task.status === "completed"
                ? 100
                : task.totalBytes > 0
                  ? Math.min(100, Math.round((task.transferredBytes / task.totalBytes) * 100))
                  : 0;

            return (
              <div key={task.id} className="transfer-row">
                <span
                  style={{
                    color: task.direction === "upload" ? "var(--accent)" : "var(--success)",
                    display: "grid",
                    placeItems: "center",
                  }}
                  title={task.direction === "upload" ? t("transfer.upload") : t("transfer.download")}
                >
                  {task.direction === "upload" ? <ArrowUp size={15} /> : <ArrowDown size={15} />}
                </span>

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 500,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={`${task.localPath} ↔ ${task.remotePath}`}
                  >
                    {task.fileName}
                  </div>
                  {task.error && (
                    <div style={{ fontSize: 11, color: "var(--danger)" }}>{task.error}</div>
                  )}
                </div>

                <div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${task.status}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <span
                  className="tabular-nums"
                  style={{ color: "var(--text-secondary)", textAlign: "right" }}
                >
                  {formatBytes(task.transferredBytes)}
                  {task.totalBytes > 0 ? ` / ${formatBytes(task.totalBytes)}` : ""}
                </span>

                <span
                  className="tabular-nums"
                  style={{ color: "var(--text-muted)", textAlign: "right" }}
                >
                  {task.status === "running" && task.speedBps > 0
                    ? `${formatBytes(task.speedBps)}/s`
                    : statusLabel[task.status]}
                </span>

                <div>
                  {(task.status === "running" || task.status === "queued") && (
                    <button
                      className="icon-btn btn-danger"
                      style={{ width: 24, height: 24 }}
                      onClick={() => onCancel(task.id)}
                      title={t("transfer.cancelTask")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
