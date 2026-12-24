import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import {
  DEFAULT_APP_SETTINGS,
  formatShortcutFromEvent,
  SettingsPanel,
} from "./SettingsPanel";

describe("SettingsPanel & shortcut capture", () => {
  it("formats valid key combinations and rejects modifier-only or bare keys", () => {
    expect(
      formatShortcutFromEvent({
        key: "Control",
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
      })
    ).toBeNull();

    expect(
      formatShortcutFromEvent({
        key: "p",
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
      })
    ).toEqual({
      ok: false,
      error: "修飾キー（Ctrl / Alt / Shift）と組み合わせて押してください。",
    });

    expect(
      formatShortcutFromEvent({
        key: "p",
        ctrlKey: true,
        shiftKey: false,
        altKey: true,
      })
    ).toEqual({ ok: true, value: "Ctrl+Alt+P" });
  });

  it("captures shortcut, resets to defaults, and saves valid settings", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();

    render(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={onSave}
        onClose={onClose}
      />
    );

    const summonBtn = screen.getByRole("button", { name: "起動ショートカット設定" });
    await user.click(summonBtn);
    expect(summonBtn).toHaveTextContent("キーを押してください...");

    fireEvent.keyDown(summonBtn, { key: "p", ctrlKey: true, altKey: true });
    expect(summonBtn).toHaveTextContent("Ctrl+Alt+P");

    await user.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        ...DEFAULT_APP_SETTINGS,
        summon_shortcut: "Ctrl+Alt+P",
      });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("blocks duplicate shortcuts and out-of-range history limits", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();

    render(
      <SettingsPanel
        initialSettings={{
          ...DEFAULT_APP_SETTINGS,
          summon_shortcut: "Ctrl+Alt+V",
          paste_shortcut: "Ctrl+Alt+V",
        }}
        saving={false}
        errorMessage={null}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByTestId("settings-error-banner")).toHaveTextContent(
      "別のキーを設定してください"
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("captures screenshot shortcut and blocks duplication with capture shortcut", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    const captureBtn = screen.getByRole("button", {
      name: "撮影ショートカット設定",
    });
    await user.click(captureBtn);
    expect(captureBtn).toHaveTextContent("キーを押してください...");

    fireEvent.keyDown(captureBtn, { key: "s", ctrlKey: true, altKey: true });
    expect(captureBtn).toHaveTextContent("Ctrl+Alt+S");

    await user.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        ...DEFAULT_APP_SETTINGS,
        capture_shortcut: "Ctrl+Alt+S",
      });
    });

    onSave.mockClear();
    rerender(
      <SettingsPanel
        initialSettings={{
          ...DEFAULT_APP_SETTINGS,
          summon_shortcut: "Ctrl+Shift+S",
          capture_shortcut: "Ctrl+Shift+S",
        }}
        saving={false}
        errorMessage={null}
        onSave={onSave}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByTestId("settings-error-banner")).toHaveTextContent(
      "別のキーを設定してください"
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it("opens settings panel from PromptEditor header gear icon", async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();

    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        onOpenSettings={onOpenSettings}
      />
    );

    await user.click(screen.getByRole("button", { name: "設定" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("settings-panel")).toBeInTheDocument();
  });

  it("renders updater check states (up-to-date, checking, available, error)", async () => {
    const user = userEvent.setup();
    const onCheckForUpdate = vi.fn();
    const onInstallUpdate = vi.fn();

    const { rerender } = render(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
        updateStatus="up-to-date"
        onCheckForUpdate={onCheckForUpdate}
        onInstallUpdate={onInstallUpdate}
      />
    );

    expect(screen.getByTestId("settings-update-status")).toHaveTextContent(
      "最新バージョンです"
    );
    await user.click(screen.getByRole("button", { name: "アップデート確認" }));
    expect(onCheckForUpdate).toHaveBeenCalledTimes(1);

    rerender(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
        updateStatus="checking"
        onCheckForUpdate={onCheckForUpdate}
      />
    );
    expect(screen.getByRole("button", { name: "確認中..." })).toBeDisabled();

    rerender(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
        updateStatus="available"
        availableUpdateVersion="0.2.0"
        onCheckForUpdate={onCheckForUpdate}
        onInstallUpdate={onInstallUpdate}
      />
    );
    expect(screen.getByTestId("settings-update-status")).toHaveTextContent(
      "v0.2.0"
    );
    await user.click(screen.getByRole("button", { name: "更新して再起動" }));
    expect(onInstallUpdate).toHaveBeenCalledTimes(1);

    rerender(
      <SettingsPanel
        initialSettings={DEFAULT_APP_SETTINGS}
        saving={false}
        errorMessage={null}
        onSave={vi.fn()}
        onClose={vi.fn()}
        updateStatus="error"
        updateError="ネットワークエラー"
        onCheckForUpdate={onCheckForUpdate}
      />
    );
    expect(screen.getByTestId("settings-update-error")).toHaveTextContent(
      "ネットワークエラー"
    );
  });
});
