import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { AttachedImage, ImageActionResult } from "./ImageStrip";

function makeImg(idx: number): AttachedImage {
  return {
    id: `img-${idx}`,
    width: 100 + idx,
    height: 200,
    data_url: "data:image/png;base64,iVBORw0KGgo=",
    byte_size: 128,
  };
}

describe("ImageAttach & PromptEditor integration", () => {
  it("attaches up to 4 images, disables buttons at limit, and allows removal", async () => {
    const user = userEvent.setup();
    let count = 0;
    const onPasteImage = vi.fn(
      async (): Promise<ImageActionResult> => ({
        image: makeImg(++count),
        error_message: null,
      })
    );
    const onPaste = vi.fn().mockResolvedValue({
      success: true,
      clipboard_copied: false,
    });

    render(
      <PromptEditor
        onPaste={onPaste}
        onHide={vi.fn()}
        onPasteImage={onPasteImage}
      />
    );

    const attachBtn = screen.getByRole("button", {
      name: "クリップボード画像を添付",
    });
    const captureBtn = screen.getByRole("button", {
      name: "スクリーンショット撮影",
    });

    for (let i = 0; i < 4; i++) {
      await user.click(attachBtn);
    }

    expect(screen.getByTestId("image-strip")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "画像を削除" })).toHaveLength(4);
    expect(attachBtn).toBeDisabled();
    expect(captureBtn).toBeDisabled();

    // Remove 1 image -> buttons re-enabled
    await user.click(screen.getAllByRole("button", { name: "画像を削除" })[0]);
    expect(screen.getAllByRole("button", { name: "画像を削除" })).toHaveLength(3);
    expect(attachBtn).toBeEnabled();

    // Confirm with images only (no text) succeeds and clears images
    await user.click(
      screen.getByRole("button", { name: "入力確定 (Ctrl+Enter)" })
    );
    await waitFor(() => {
      expect(onPaste).toHaveBeenCalledWith("", [
        "data:image/png;base64,iVBORw0KGgo=",
        "data:image/png;base64,iVBORw0KGgo=",
        "data:image/png;base64,iVBORw0KGgo=",
      ]);
      expect(screen.queryByTestId("image-strip")).not.toBeInTheDocument();
    });
  });

  it("shows error banner when clipboard has no image or capture fails", async () => {
    const user = userEvent.setup();
    const onCaptureScreenshot = vi.fn().mockResolvedValue({
      image: null,
      error_message: "Windows キャプチャ機能の起動に失敗しました",
    } satisfies ImageActionResult);

    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        onCaptureScreenshot={onCaptureScreenshot}
      />
    );

    await user.click(
      screen.getByRole("button", { name: "スクリーンショット撮影" })
    );
    expect(screen.getByTestId("image-error-banner")).toHaveTextContent(
      "Windows キャプチャ機能の起動に失敗しました"
    );
  });
});
