import { useEffect } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/LocaleContext";

export interface PromptHistoryItem {
  id: string;
  text: string;
  preview: string;
  created_at_ms: number;
}

export interface HistoryPanelProps {
  items: PromptHistoryItem[];
  loading: boolean;
  errorMessage: string | null;
  onSelect: (text: string) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export function HistoryPanel({
  items,
  loading,
  errorMessage,
  onSelect,
  onDelete,
  onClear,
  onClose,
}: HistoryPanelProps) {
  const { locale, t } = useI18n();
  const dateLocale = locale === "zh" ? "zh-CN" : locale === "en" ? "en-US" : "ja-JP";
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
      data-testid="history-panel"
    >
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-sm font-semibold tracking-tight">
          {t("historyTitle")} ({items.length})
        </h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={items.length === 0 || loading}
            onClick={onClear}
          >
            {t("clearAll")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            {t("backEsc")}
          </Button>
        </div>
      </header>

      {errorMessage && (
        <Alert variant="destructive" data-testid="history-error-banner">
          {errorMessage}
        </Alert>
      )}

      {loading ? (
        <div
          className="flex flex-1 items-center justify-center text-xs text-muted-foreground"
          data-testid="history-loading"
        >
          {t("loadingHistory")}
        </div>
      ) : items.length === 0 ? (
        <div
          className="flex flex-1 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground"
          data-testid="history-empty"
        >
          {t("emptyHistory")}
        </div>
      ) : (
        <ul className="flex-1 divide-y overflow-y-auto rounded-md border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-secondary/50"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => onSelect(item.text)}
              >
                <p className="truncate text-xs font-medium text-foreground">
                  {item.preview || item.text}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {new Date(item.created_at_ms).toLocaleString(dateLocale)}
                </p>
              </button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={loading}
                aria-label={t("deleteHistoryItemAria")}
                onClick={() => onDelete(item.id)}
              >
                {t("delete")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
