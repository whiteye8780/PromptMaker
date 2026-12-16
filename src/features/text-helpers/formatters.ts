export type TextFormatAction = "code_block" | "quote" | "bullet_list";

export const MAX_UNDO_STEPS = 50;

export type FormatOutcome =
  | {
      ok: true;
      text: string;
      selectionStart: number;
      selectionEnd: number;
    }
  | {
      ok: false;
      error: string;
    };

function toggleCodeBlock(target: string): string {
  const lines = target.split("\n");
  if (
    lines.length >= 2 &&
    lines[0].trimStart().startsWith("```") &&
    lines[lines.length - 1].trim() === "```"
  ) {
    return lines.slice(1, -1).join("\n");
  }
  return `\`\`\`\n${target}\n\`\`\``;
}

function toggleLinePrefix(
  target: string,
  prefix: string,
  includeEmptyLines: boolean
): string {
  const lines = target.split("\n");
  const targetLines = lines.filter(
    (line) => includeEmptyLines || line.trim().length > 0
  );
  if (targetLines.length === 0) {
    return target;
  }

  const allPrefixed = targetLines.every((line) => line.startsWith(prefix));
  return lines
    .map((line) => {
      if (!includeEmptyLines && line.trim().length === 0) {
        return line;
      }
      return allPrefixed ? line.slice(prefix.length) : `${prefix}${line}`;
    })
    .join("\n");
}

export function applyTextFormat(
  fullText: string,
  selectionStart: number,
  selectionEnd: number,
  action: TextFormatAction,
  maxChars: number
): FormatOutcome {
  const hasSelection = selectionStart !== selectionEnd;
  const start = hasSelection ? Math.min(selectionStart, selectionEnd) : 0;
  const end = hasSelection ? Math.max(selectionStart, selectionEnd) : fullText.length;

  const before = fullText.slice(0, start);
  const target = fullText.slice(start, end);
  const after = fullText.slice(end);

  let formatted: string;
  switch (action) {
    case "code_block":
      formatted = toggleCodeBlock(target);
      break;
    case "quote":
      formatted = toggleLinePrefix(target, "> ", true);
      break;
    case "bullet_list":
      formatted = toggleLinePrefix(target, "- ", false);
      break;
  }

  const nextText = `${before}${formatted}${after}`;
  if (nextText.length > maxChars) {
    return {
      ok: false,
      error: `整形後の文字数が上限（${maxChars.toLocaleString()}文字）を超えるため適用できません。`,
    };
  }

  return {
    ok: true,
    text: nextText,
    selectionStart: hasSelection ? before.length : 0,
    selectionEnd: hasSelection ? before.length + formatted.length : nextText.length,
  };
}

export function pushStack(stack: string[], value: string): string[] {
  const next = [...stack, value];
  if (next.length > MAX_UNDO_STEPS) {
    return next.slice(next.length - MAX_UNDO_STEPS);
  }
  return next;
}
