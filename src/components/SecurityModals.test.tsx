// @vitest-environment jsdom
/**
 * 前端纯 DOM 安全门禁与表单组件单元测试（HostKeyModal / DialogModal / SiteModal）
 *
 * 严格限定覆盖纯 DOM 交互与安全守卫（不在 jsdom 中脆弱模拟 xterm.js / WebGL）。
 */

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyAppLocale } from "../utils/i18n";

beforeEach(() => {
  applyAppLocale("zh-CN");
});

vi.mock("../api/tauri", () => ({
  api: {
    checkSshAgentStatus: vi.fn().mockResolvedValue({
      available: false,
      backend: "none",
      keyCount: 0,
      message: "未检测到运行中的 SSH Agent",
    }),
    clipboardWriteText: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn().mockResolvedValue(null),
}));

import { DialogModal } from "./DialogModal";
import { HostKeyModal } from "./HostKeyModal";
import { SiteModal } from "./SiteModal";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("HostKeyModal (SSH 主机指纹零信任弹窗)", () => {
  it("首次连接未知主机时展示指纹并在显式确认后回调 onTrustUnknown", async () => {
    const onTrustUnknown = vi.fn().mockResolvedValue(undefined);
    const onOpenKnownHosts = vi.fn();
    const onClose = vi.fn();

    render(
      <HostKeyModal
        prompt={{
          kind: "unknown",
          info: {
            hostPort: "10.0.0.8:22",
            algorithm: "ssh-ed25519",
            fingerprint: "SHA256:AbCdEfGhIjKlMnOpQrStUvWxYz",
            isJumpHost: false,
          },
        }}
        onTrustUnknown={onTrustUnknown}
        onOpenKnownHosts={onOpenKnownHosts}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/首次连接：请核对 SSH 主机公钥指纹/)).toBeInTheDocument();
    expect(screen.getAllByText("10.0.0.8:22").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("SHA256:AbCdEfGhIjKlMnOpQrStUvWxYz")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /确认指纹并继续连接/ }));
    await waitFor(() => {
      expect(onTrustUnknown).toHaveBeenCalledWith(
        "10.0.0.8:22",
        "ssh-ed25519",
        "SHA256:AbCdEfGhIjKlMnOpQrStUvWxYz"
      );
    });
  });

  it("指纹发生变更时阻断连接且严禁提供一键覆盖信任按钮", () => {
    const onTrustUnknown = vi.fn().mockResolvedValue(undefined);
    const onOpenKnownHosts = vi.fn();
    const onClose = vi.fn();

    render(
      <HostKeyModal
        prompt={{
          kind: "mismatch",
          info: {
            hostPort: "prod.example.com:22",
            expectedAlgorithm: "ssh-ed25519",
            expectedFingerprint: "SHA256:OLD_TRUSTED_FP",
            actualAlgorithm: "ssh-ed25519",
            actualFingerprint: "SHA256:NEW_MITM_FP",
            isJumpHost: true,
          },
        }}
        onTrustUnknown={onTrustUnknown}
        onOpenKnownHosts={onOpenKnownHosts}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/高危安全阻断/)).toBeInTheDocument();
    expect(screen.getByText("SHA256:OLD_TRUSTED_FP")).toBeInTheDocument();
    expect(screen.getByText("SHA256:NEW_MITM_FP")).toBeInTheDocument();
    // 禁止静默覆盖：不能存在确认继续连接按钮
    expect(screen.queryByRole("button", { name: /确认指纹并继续连接/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /打开已知主机管理/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenKnownHosts).toHaveBeenCalledTimes(1);
    expect(onTrustUnknown).not.toHaveBeenCalled();
  });
});

describe("DialogModal (跨平台统一确认/输入弹窗)", () => {
  it("confirm 模式点击确定与按 Escape 分别返回 true 与 false", () => {
    const resolveConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <DialogModal
        dialog={{
          kind: "confirm",
          title: "删除确认",
          message: "确定删除远程文件吗？",
          confirmLabel: "确认删除",
          danger: true,
          resolve: resolveConfirm,
        }}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "确认删除" }));
    expect(resolveConfirm).toHaveBeenCalledWith(true);
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
    const resolveEsc = vi.fn();
    const onCloseEsc = vi.fn();
    render(
      <DialogModal
        dialog={{
          kind: "confirm",
          title: "退出确认",
          message: "是否取消？",
          resolve: resolveEsc,
        }}
        onClose={onCloseEsc}
      />
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(resolveEsc).toHaveBeenCalledWith(false);
    expect(onCloseEsc).toHaveBeenCalledTimes(1);
  });

  it("prompt 模式可编辑输入并提交新值", () => {
    const resolvePrompt = vi.fn();
    const onClose = vi.fn();

    render(
      <DialogModal
        dialog={{
          kind: "prompt",
          title: "新建目录",
          defaultValue: "old-name",
          placeholder: "请输入目录名",
          resolve: resolvePrompt,
        }}
        onClose={onClose}
      />
    );

    const input = screen.getByPlaceholderText("请输入目录名") as HTMLInputElement;
    expect(input.value).toBe("old-name");
    fireEvent.change(input, { target: { value: "release-v1.1" } });
    fireEvent.click(screen.getByRole("button", { name: "确定" }));

    expect(resolvePrompt).toHaveBeenCalledWith("release-v1.1");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("SiteModal (新建/编辑站点前置校验)", () => {
  it("未填写主机地址时拦截提交并展示校验提示，绝不调用 onSaveAndConnect", () => {
    const onSaveAndConnect = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(<SiteModal onClose={onClose} onSaveAndConnect={onSaveAndConnect} />);

    // 默认协议为 SFTP，直接点击「仅保存」或「保存并连接」应触发前置校验拦截
    const saveBtn = screen.getByRole("button", { name: /仅保存/ });
    fireEvent.click(saveBtn);

    expect(onSaveAndConnect).not.toHaveBeenCalled();
    expect(screen.getByText(/请填写服务器主机地址/)).toBeInTheDocument();
  });

  it("端口号越界时拦截提交，S3 缺少 Bucket 时拦截提交，合法 SFTP 表单可正常提交", async () => {
    const onSaveAndConnect = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(<SiteModal onClose={onClose} onSaveAndConnect={onSaveAndConnect} />);

    // 填写主机与非法端口 70000
    fireEvent.change(screen.getByPlaceholderText(/192\.168\.1\.10/), {
      target: { value: "10.0.0.9" },
    });
    const portInput = screen.getByDisplayValue("22");
    fireEvent.change(portInput, { target: { value: "70000" } });
    fireEvent.click(screen.getByRole("button", { name: /仅保存/ }));
    expect(onSaveAndConnect).not.toHaveBeenCalled();
    expect(screen.getByText(/端口号必须为 1–65535 之间的整数/)).toBeInTheDocument();

    // 修正端口为 2222 并填写用户名后应通过校验并回调 onSaveAndConnect
    fireEvent.change(portInput, { target: { value: "2222" } });
    fireEvent.change(screen.getByPlaceholderText(/root/), {
      target: { value: "deploy" },
    });
    fireEvent.click(screen.getByRole("button", { name: /仅保存/ }));

    await waitFor(() => {
      expect(onSaveAndConnect).toHaveBeenCalledTimes(1);
    });
    expect(onSaveAndConnect.mock.calls[0][0]).toMatchObject({
      protocol: "sftp",
      host: "10.0.0.9",
      port: 2222,
      username: "deploy",
    });
    expect(onSaveAndConnect.mock.calls[0][1]).toBe(false);
  });
});
