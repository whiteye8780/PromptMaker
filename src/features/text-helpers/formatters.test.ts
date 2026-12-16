import { describe, expect, it } from "vitest";
import { applyTextFormat, MAX_UNDO_STEPS, pushStack } from "./formatters";

describe("text-helpers formatters", () => {
  it("toggles fenced code block on entire text when no selection", () => {
    const wrapped = applyTextFormat("line1\nline2", 0, 0, "code_block", 100_000);
    expect(wrapped).toEqual({
      ok: true,
      text: "```\nline1\nline2\n```",
      selectionStart: 0,
      selectionEnd: 19,
    });

    if (!wrapped.ok) return;
    const unwrapped = applyTextFormat(wrapped.text, 0, 0, "code_block", 100_000);
    expect(unwrapped).toEqual({
      ok: true,
      text: "line1\nline2",
      selectionStart: 0,
      selectionEnd: 11,
    });
  });

  it("toggles quote prefix only on selected range", () => {
    const quoted = applyTextFormat("hello world", 6, 11, "quote", 100_000);
    expect(quoted).toEqual({
      ok: true,
      text: "hello > world",
      selectionStart: 6,
      selectionEnd: 13,
    });

    if (!quoted.ok) return;
    const unquoted = applyTextFormat(
      quoted.text,
      quoted.selectionStart,
      quoted.selectionEnd,
      "quote",
      100_000
    );
    expect(unquoted).toEqual({
      ok: true,
      text: "hello world",
      selectionStart: 6,
      selectionEnd: 11,
    });
  });

  it("toggles bullet list skipping empty lines", () => {
    const listed = applyTextFormat("one\n\ntwo", 0, 0, "bullet_list", 100_000);
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.text).toBe("- one\n\n- two");
      const unlisted = applyTextFormat(listed.text, 0, 0, "bullet_list", 100_000);
      expect(unlisted.ok && unlisted.text).toBe("one\n\ntwo");
    }
  });

  it("rejects format when exceeding maxChars", () => {
    const nearLimit = "a".repeat(99_998);
    const res = applyTextFormat(nearLimit, 0, 0, "code_block", 100_000);
    expect(res.ok).toBe(false);
  });

  it("caps undo/redo stack at MAX_UNDO_STEPS", () => {
    let stack: string[] = [];
    for (let i = 0; i < MAX_UNDO_STEPS + 10; i++) {
      stack = pushStack(stack, `v${i}`);
    }
    expect(stack).toHaveLength(MAX_UNDO_STEPS);
    expect(stack[0]).toBe("v10");
  });
});
