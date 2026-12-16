import React, { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const MAX_PROMPT_CHARS = 100_000;

export interface PasteResult {
  success: boolean;
  clipboard_copied: boolean;
  error_message?: string | null;
}

export interface PromptEditorProps {
  onPaste: (text: string) => Promise<PasteResult>;
  onHide: () => Promise<void>;
  hotkeyError?: string | null;
  focusTrigger?: number;
}

export function PromptEditor({
  onPaste,
  onHide,
  hotkeyError = null,
  focusTrigger = 0,
}: PromptEditorProps) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"idle" | "pasting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [focusTrigger]);

  const charCount = text.length;
  const isEmpty = text.trim().length === 0;
  const isOverLimit = charCount > MAX_PROMPT_CHARS;
  const isPasting = status === "pasting";
  const canConfirm = !isEmpty && !isOverLimit && !isPasting;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setStatus("pasting");
    setErrorMessage(null);
    try {
      const result = await onPaste(text);
      if (result.success) {
        setText("");
        setStatus("idle");
      } else {
        setStatus("error");
        setErrorMessage(
          result.error_message ??
            "自動貼り付けに失敗しました。クリップボードにコピー済みです（手動で Ctrl+V してください）"
        );
      }
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "自動貼り付け中に予期しないエラーが発生しました。"
      );
    }
  };

  const handleCancel = async () => {
    if (isPasting) return;
    await onHide();
  };

  const handleClear = () => {
    if (isPasting || text.length === 0) return;
    setText("");
    if (status === "error") {
      setStatus("idle");
      setErrorMessage(null);
    }
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && e.ctrlKey) {
      e.preventDefault();
      void handleConfirm();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      void handleCancel();
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-sm font-semibold tracking-tight">PromptMaker</h1>
        <span className="text-xs text-muted-foreground">
          Enter: 改行 / Ctrl+Enter: 確定 / Ctrl+Alt+V: 貼付
        </span>
      </header>

      {hotkeyError && (
        <Alert variant="destructive" data-testid="hotkey-error-banner">
          {hotkeyError}
        </Alert>
      )}

      {status === "error" && errorMessage && (
        <Alert variant="destructive" data-testid="paste-error-banner">
          {errorMessage}
        </Alert>
      )}

      {isOverLimit && (
        <Alert variant="destructive" data-testid="boundary-warning-banner">
          文字数上限（{MAX_PROMPT_CHARS.toLocaleString()}文字）を超えています。
        </Alert>
      )}

      <Textarea
        ref={textareaRef}
        aria-label="プロンプト入力欄"
        className="flex-1 resize-none text-sm leading-relaxed"
        placeholder={
          "ここにプロンプトを入力してください...\n（Enter で改行 / Ctrl+Enter で確定 → 貼付先で Ctrl+Alt+V で貼付）"
        }
        value={text}
        readOnly={isPasting}
        onChange={(e) => {
          setText(e.target.value);
          if (status === "error") {
            setStatus("idle");
            setErrorMessage(null);
          }
        }}
        onKeyDown={handleKeyDown}
      />

      <footer className="flex items-center justify-between gap-2">
        <span
          data-testid="char-counter"
          className={cn(
            "text-xs tabular-nums",
            isOverLimit ? "font-semibold text-destructive" : "text-muted-foreground"
          )}
        >
          {charCount.toLocaleString()} / {MAX_PROMPT_CHARS.toLocaleString()} 文字
        </span>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={text.length === 0 || isPasting}
            onClick={handleClear}
          >
            クリア
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isPasting}
            onClick={() => void handleCancel()}
          >
            キャンセル (Esc)
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canConfirm}
            onClick={() => void handleConfirm()}
          >
            {isPasting ? "確定中..." : "入力確定 (Ctrl+Enter)"}
          </Button>
        </div>
      </footer>
    </div>
  );
}
