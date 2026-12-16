import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  MAX_PROMPT_CHARS,
  PasteResult,
  PromptEditor,
} from "./PromptEditor";

describe("PromptEditor (5 UI states & keybindings)", () => {
  it("Empty state: disables confirm and clear buttons initially", () => {
    render(
      <PromptEditor onPaste={vi.fn()} onHide={vi.fn()} />
    );

    expect(screen.getByRole("button", { name: "クリア" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "キャンセル (Esc)" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "入力確定 (Ctrl+Enter)" })).toBeDisabled();
    expect(screen.getByTestId("char-counter")).toHaveTextContent("0 / 100,000 文字");
  });

  it("Normal state: Enter inserts newline without submitting; Ctrl+Enter confirms and clears", async () => {
    const user = userEvent.setup();
    const onPaste = vi.fn().mockResolvedValue({
      success: true,
      clipboard_copied: true,
    } satisfies PasteResult);

    render(<PromptEditor onPaste={onPaste} onHide={vi.fn()} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");

    await user.type(textarea, "Hello{enter}World");
    expect(textarea).toHaveValue("Hello\nWorld");
    expect(onPaste).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });

    await waitFor(() => {
      expect(onPaste).toHaveBeenCalledWith("Hello\nWorld");
      expect(textarea).toHaveValue("");
    });
  });

  it("Esc hides launcher while preserving draft text", async () => {
    const user = userEvent.setup();
    const onHide = vi.fn().mockResolvedValue(undefined);

    render(<PromptEditor onPaste={vi.fn()} onHide={onHide} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");

    await user.type(textarea, "Draft prompt");
    fireEvent.keyDown(textarea, { key: "Escape" });

    await waitFor(() => {
      expect(onHide).toHaveBeenCalledTimes(1);
    });
    expect(textarea).toHaveValue("Draft prompt");
  });

  it("Loading state: locks editor and disables buttons while pasting", async () => {
    const user = userEvent.setup();
    let resolvePaste!: (value: PasteResult) => void;
    const onPaste = vi.fn(
      () =>
        new Promise<PasteResult>((resolve) => {
          resolvePaste = resolve;
        })
    );

    render(<PromptEditor onPaste={onPaste} onHide={vi.fn()} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");
    await user.type(textarea, "Testing loading");

    await user.click(screen.getByRole("button", { name: "入力確定 (Ctrl+Enter)" }));

    expect(textarea).toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "確定中..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "キャンセル (Esc)" })).toBeDisabled();

    resolvePaste({ success: true, clipboard_copied: true });
    await waitFor(() => {
      expect(textarea).toHaveValue("");
    });
  });

  it("Error state: preserves draft text and shows error banner on paste failure", async () => {
    const user = userEvent.setup();
    const onPaste = vi.fn().mockResolvedValue({
      success: false,
      clipboard_copied: true,
      error_message:
        "自動貼り付けに失敗しました。クリップボードにコピー済みです（手動で Ctrl+V してください）",
    } satisfies PasteResult);

    render(
      <PromptEditor
        onPaste={onPaste}
        onHide={vi.fn()}
        hotkeyError="ショートカット競合テスト"
      />
    );

    expect(screen.getByTestId("hotkey-error-banner")).toHaveTextContent(
      "ショートカット競合テスト"
    );

    const textarea = screen.getByLabelText("プロンプト入力欄");
    await user.type(textarea, "Important prompt");
    await user.click(screen.getByRole("button", { name: "入力確定 (Ctrl+Enter)" }));

    await waitFor(() => {
      expect(screen.getByTestId("paste-error-banner")).toHaveTextContent(
        "自動貼り付けに失敗しました"
      );
    });
    expect(textarea).toHaveValue("Important prompt");
  });

  it("Boundary state: disables confirm and shows warning when exceeding 100,000 chars", () => {
    render(<PromptEditor onPaste={vi.fn()} onHide={vi.fn()} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");

    const overText = "a".repeat(MAX_PROMPT_CHARS + 1);
    fireEvent.change(textarea, { target: { value: overText } });

    expect(screen.getByTestId("boundary-warning-banner")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "入力確定 (Ctrl+Enter)" })).toBeDisabled();
  });

  it("Text helpers: formats with icon buttons and supports Undo (Ctrl+Z) / Redo (Ctrl+Y)", async () => {
    const user = userEvent.setup();
    render(<PromptEditor onPaste={vi.fn()} onHide={vi.fn()} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");

    expect(
      screen.getByRole("button", { name: "コードブロック (Ctrl+Shift+K)" })
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "戻る (Ctrl+Z)" })).toBeDisabled();

    await user.type(textarea, "error log");
    await user.click(
      screen.getByRole("button", { name: "コードブロック (Ctrl+Shift+K)" })
    );
    expect(textarea).toHaveValue("```\nerror log\n```");

    fireEvent.keyDown(textarea, { key: "z", ctrlKey: true });
    expect(textarea).toHaveValue("error log");
    expect(screen.getByRole("button", { name: "先へ (Ctrl+Y)" })).toBeEnabled();

    fireEvent.keyDown(textarea, { key: "y", ctrlKey: true });
    expect(textarea).toHaveValue("```\nerror log\n```");
  });

  it("Text helpers: shows format error when formatting would exceed 100,000 chars", () => {
    render(<PromptEditor onPaste={vi.fn()} onHide={vi.fn()} />);
    const textarea = screen.getByLabelText("プロンプト入力欄");

    const nearMax = "a".repeat(MAX_PROMPT_CHARS - 2);
    fireEvent.change(textarea, { target: { value: nearMax } });
    fireEvent.keyDown(textarea, { key: "k", ctrlKey: true, shiftKey: true });

    expect(screen.getByTestId("format-error-banner")).toBeInTheDocument();
    expect(textarea).toHaveValue(nearMax);
  });
});
