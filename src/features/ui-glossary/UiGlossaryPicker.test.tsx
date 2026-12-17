import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImageAnnotationModal } from "@/features/image-annotation/ImageAnnotationModal";
import { AttachedImage } from "@/features/image-attach/ImageStrip";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { UiGlossaryPicker } from "./UiGlossaryPicker";
import { BUILTIN_UI_GLOSSARY, UI_CATEGORIES } from "./uiPresets";

const sampleImage: AttachedImage = {
  id: "img-1",
  width: 800,
  height: 600,
  data_url: "data:image/png;base64,iVBORw0KGgo=",
  byte_size: 128,
};

describe("UiGlossaryPicker & 160 UI presets", () => {
  it("contains all 160 built-in UI items across 8 categories", () => {
    expect(UI_CATEGORIES).toHaveLength(8);
    expect(BUILTIN_UI_GLOSSARY).toHaveLength(160);
  });

  it("filters by category and search query, and shows empty state", async () => {
    const user = userEvent.setup();
    render(
      <UiGlossaryPicker
        customItems={[]}
        loading={false}
        errorMessage={null}
        mode="insert"
        onSelect={vi.fn()}
        onSaveCustom={vi.fn()}
        onDeleteCustom={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText("UI用語 (160)")).toBeInTheDocument();

    await user.type(screen.getByLabelText("UI用語検索"), "パンくず");
    expect(screen.getByText("パンくず")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("UI用語検索"));
    await user.type(screen.getByLabelText("UI用語検索"), "zzzz_not_found");
    expect(screen.getByTestId("ui-glossary-empty")).toBeInTheDocument();
  });

  it("validates custom UI registration form", async () => {
    const user = userEvent.setup();
    const onSaveCustom = vi.fn().mockResolvedValue(true);

    render(
      <UiGlossaryPicker
        customItems={[]}
        loading={false}
        errorMessage={null}
        mode="insert"
        onSelect={vi.fn()}
        onSaveCustom={onSaveCustom}
        onDeleteCustom={vi.fn()}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "独自UI登録" }));
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByTestId("ui-glossary-error-banner")).toHaveTextContent(
      "UI名を入力してください"
    );
    expect(onSaveCustom).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("独自UI名"), "カスタムモーダル");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(onSaveCustom).toHaveBeenCalledWith(
      null,
      "レイアウト",
      "カスタムモーダル",
      "",
      null
    );
  });

  it("places selected UI name onto ImageAnnotationModal canvas", async () => {
    const user = userEvent.setup();
    render(
      <ImageAnnotationModal
        image={sampleImage}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "UI用語を配置" }));
    expect(screen.getByTestId("ui-glossary-picker")).toBeInTheDocument();

    await user.type(screen.getByLabelText("UI用語検索"), "モーダル");
    await user.click(screen.getByText("モーダル"));

    expect(screen.queryByTestId("ui-glossary-picker")).not.toBeInTheDocument();
    expect(screen.getByText(/描画数: 1/)).toBeInTheDocument();
  });

  it("inserts selected UI term and description into PromptEditor", async () => {
    const user = userEvent.setup();
    render(<PromptEditor onPaste={vi.fn()} onHide={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "UI用語" }));
    await user.type(screen.getByLabelText("UI用語検索"), "パンくず");
    await user.click(screen.getByText("パンくず"));

    expect(screen.getByLabelText("プロンプト入力欄")).toHaveValue(
      "パンくず（現在地までの階層経路（ホーム > 商品）を示す）"
    );
  });
});
