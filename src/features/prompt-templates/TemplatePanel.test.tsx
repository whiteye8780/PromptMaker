import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { PromptTemplate, TemplatePanel } from "./TemplatePanel";
import {
  expandTemplateContent,
  extractTemplateVariables,
} from "./templateVars";

const sampleTemplates: PromptTemplate[] = [
  {
    id: "tpl-1",
    title: "挨拶",
    content: "こんにちは、よろしくお願いいたします。",
    updated_at_ms: 1700000000000,
  },
  {
    id: "tpl-2",
    title: "コードレビュー",
    content: "{{language}}のコード:\n{{code}}\n言語={{language}}",
    updated_at_ms: 1700000000000,
  },
];

describe("PromptTemplates & variable expansion", () => {
  it("extracts deduplicated variables in order and expands all occurrences", () => {
    const vars = extractTemplateVariables(
      "{{language}} and {{ code }} and {{language}}"
    );
    expect(vars).toEqual(["language", "code"]);

    const expanded = expandTemplateContent(
      "{{language}}:\n{{ code }}\n({{language}})",
      { language: "Rust", code: "fn main() {}" }
    );
    expect(expanded).toBe("Rust:\nfn main() {}\n(Rust)");
  });

  it("Empty and Error states render properly", () => {
    render(
      <TemplatePanel
        items={[]}
        loading={false}
        errorMessage="読み込みエラー"
        onInsert={vi.fn()}
        onSave={vi.fn()}
        onDelete={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByTestId("template-error-banner")).toHaveTextContent(
      "読み込みエラー"
    );
    expect(screen.getByTestId("template-empty")).toHaveTextContent(
      "テンプレートはありません"
    );
  });

  it("inserts template without variables directly into PromptEditor", async () => {
    const user = userEvent.setup();
    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        templateItems={sampleTemplates}
      />
    );

    await user.click(screen.getByRole("button", { name: "テンプレート" }));
    await user.click(screen.getByText("挨拶"));

    expect(screen.queryByTestId("template-panel")).not.toBeInTheDocument();
    expect(screen.getByLabelText("プロンプト入力欄")).toHaveValue(
      "こんにちは、よろしくお願いいたします。"
    );
  });

  it("opens variable fill form for templates with {{vars}} and inserts expanded text", async () => {
    const user = userEvent.setup();
    render(
      <PromptEditor
        onPaste={vi.fn()}
        onHide={vi.fn()}
        templateItems={sampleTemplates}
      />
    );

    await user.click(screen.getByRole("button", { name: "テンプレート" }));
    await user.click(screen.getByText("コードレビュー"));

    expect(screen.getByTestId("template-fill-form")).toBeInTheDocument();
    await user.type(screen.getByLabelText("変数 language"), "TS");
    await user.type(screen.getByLabelText("変数 code"), "const x = 1;");
    await user.click(screen.getByRole("button", { name: "挿入する" }));

    expect(screen.getByLabelText("プロンプト入力欄")).toHaveValue(
      "TSのコード:\nconst x = 1;\n言語=TS"
    );
  });

  it("validates empty title/content on create form", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(
      <TemplatePanel
        items={[]}
        loading={false}
        errorMessage={null}
        onInsert={vi.fn()}
        onSave={onSave}
        onDelete={vi.fn()}
        onClose={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: "新規作成" }));
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(screen.getByTestId("template-error-banner")).toHaveTextContent(
      "タイトルを入力してください"
    );
    expect(onSave).not.toHaveBeenCalled();
  });
});
