// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/tauri";
import { applyAppLocale } from "../utils/i18n";
import { RemoteUploadTargetModal } from "./RemoteUploadTargetModal";

beforeEach(() => {
  applyAppLocale("zh-CN");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("RemoteUploadTargetModal", () => {
  it("browses into remote subdirectories and confirms the user-selected upload directory", async () => {
    const listSpy = vi
      .spyOn(api, "remoteListDir")
      .mockResolvedValueOnce([
        {
          name: "dockerdome",
          path: "/home/hailan20251015/dockerdome",
          isDir: true,
          size: 0,
          isSymlink: false,
        },
        {
          name: "readme.txt",
          path: "/home/hailan20251015/readme.txt",
          isDir: false,
          size: 12,
          isSymlink: false,
        },
      ])
      .mockResolvedValueOnce([
        {
          name: "music",
          path: "/home/hailan20251015/dockerdome/music",
          isDir: true,
          size: 0,
          isSymlink: false,
        },
      ])
      .mockResolvedValueOnce([]);

    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <RemoteUploadTargetModal
        sessionId="sess-1"
        initialDir="/"
        homeDir="/home/hailan20251015"
        localPaths={["C:\\Users\\xasr2\\Music\\01 - Rondo.mp3"]}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    // 初始传入 `/` 且已知 homeDir 时自动进入主目录而非根目录，且只展示文件夹
    await waitFor(() => {
      expect(screen.getByText("dockerdome")).toBeTruthy();
    });
    expect(screen.queryByText("readme.txt")).toBeNull();

    // 逐级点选进入目标文件夹
    fireEvent.click(screen.getByText("dockerdome"));
    await waitFor(() => {
      expect(screen.getByText("music")).toBeTruthy();
    });
    fireEvent.click(screen.getByText("music"));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("sess-1", "/home/hailan20251015/dockerdome/music");
    });

    fireEvent.click(screen.getByRole("button", { name: "上传到此目录" }));
    expect(onConfirm).toHaveBeenCalledWith("/home/hailan20251015/dockerdome/music");
    expect(onCancel).not.toHaveBeenCalled();
  });
});
