import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { HistoryPanel, PromptHistoryItem } from "./HistoryPanel";

const sampleItems: PromptHistoryItem[] = [
  {
    id: "1",
    text: "First line\nSecond line",
    preview: "First line Second line",
    created_at_ms: 1700000000000,
  },
];

describe("HistoryPanel & PromptEditor integration", () => {
  it("Empty state: shows empty message and disables clear button", () => {
    render(
      <HistoryPanel
        items={[]}
        loading={false}
        errorMessage={null}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId("history-empty")).toHaveTextContent(
      "履歴はまだありません"
    );
    expect(screen.getByRole("button", { name: "全消去" })).toBeDisabled();
  });

  it("Loading and Error states render cleanly", () => {
    render(
      <HistoryPanel
        items={sampleItems}
        loading={true}
        errorMessage="履歴ファイルの読み込みに失敗しました"
        onSelect={vi.fn()}
        onDelete={vi.fn()}
        onClear={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId("history-error-banner")).toHaveTextContent(
      "履歴ファイルの読み込みに失敗しました"
    );
    expect(screen.getByTestId("history-loading")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "全消去" })).toBeDisabled();
  });

  it("Normal state: selecting an item loads text into PromptEditor and closes panel", async () => {
    const user = userEvent.setup();
    const onOpenHistory = vi.fn();

    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        historyItems={sampleItems}
        onOpenHistory={onOpenHistory}
      />
    );

    await user.click(screen.getByRole("button", { name: "履歴 (1)" }));
    expect(onOpenHistory).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("history-panel")).toBeInTheDocument();

    await user.click(screen.getByText("First line Second line"));
    expect(screen.queryByTestId("history-panel")).not.toBeInTheDocument();
    expect(screen.getByLabelText("プロンプト入力欄")).toHaveValue(
      "First line\nSecond line"
    );
  });

  it("Delete and Clear actions call callbacks", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    const onClear = vi.fn();

    render(
      <HistoryPanel
        items={sampleItems}
        loading={false}
        errorMessage={null}
        onSelect={vi.fn()}
        onDelete={onDelete}
        onClear={onClear}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "履歴を削除" }));
    expect(onDelete).toHaveBeenCalledWith("1");

    await user.click(screen.getByRole("button", { name: "全消去" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
