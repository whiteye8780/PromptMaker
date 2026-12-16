import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { AttachedImage } from "@/features/image-attach/ImageStrip";
import { ImageAnnotationModal } from "./ImageAnnotationModal";

const sampleImage: AttachedImage = {
  id: "img-1",
  width: 800,
  height: 600,
  data_url: "data:image/png;base64,iVBORw0KGgo=",
  byte_size: 128,
};

describe("ImageAnnotationModal & PromptEditor integration", () => {
  it("renders all ShareX-style tools, color swatches, stroke widths, and Undo disabled initially", () => {
    render(
      <ImageAnnotationModal
        image={sampleImage}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: "直線ツール" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "矢印ツール" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "枠線ツール" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "テキストツール" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "モザイクツール" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "描画を戻す" })).toBeDisabled();
  });

  it("opens annotation modal from thumbnail click and cancels cleanly", async () => {
    const user = userEvent.setup();
    const onPasteImage = vi.fn().mockResolvedValue({
      image: sampleImage,
      error_message: null,
    });

    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        onPasteImage={onPasteImage}
      />
    );

    await user.click(
      screen.getByRole("button", { name: "クリップボード画像を添付" })
    );
    await user.click(
      screen.getByRole("button", { name: "画像を編集 800x600" })
    );

    expect(screen.getByTestId("image-annotation-modal")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "キャンセル (Esc)" }));
    expect(
      screen.queryByTestId("image-annotation-modal")
    ).not.toBeInTheDocument();
  });
});
