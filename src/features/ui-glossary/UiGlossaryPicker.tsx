import { useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  BUILTIN_UI_GLOSSARY,
  UI_CATEGORIES,
  UiGlossaryItem,
} from "@/features/ui-glossary/uiPresets";
import { UiVisualThumb } from "@/features/ui-glossary/UiVisualThumb";
import { cn } from "@/lib/utils";

export const MAX_UI_NAME_CHARS = 60;
export const MAX_UI_DESC_CHARS = 200;

export interface UiGlossaryPickerProps {
  customItems: UiGlossaryItem[];
  loading: boolean;
  errorMessage: string | null;
  mode: "annotate" | "insert";
  onSelect: (item: UiGlossaryItem) => void;
  onSaveCustom: (
    id: string | null,
    category: string,
    name: string,
    description: string,
    customImageUrl: string | null
  ) => Promise<boolean> | boolean;
  onDeleteCustom: (id: string) => Promise<void> | void;
  onClose: () => void;
}

export function UiGlossaryPicker({
  customItems,
  loading,
  errorMessage,
  mode,
  onSelect,
  onSaveCustom,
  onDeleteCustom,
  onClose,
}: UiGlossaryPickerProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("すべて");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [draftCategory, setDraftCategory] = useState<string>(UI_CATEGORIES[0]);
  const [draftName, setDraftName] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const allItems = useMemo(
    () => [...customItems, ...BUILTIN_UI_GLOSSARY],
    [customItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (selectedCategory !== "すべて" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [allItems, selectedCategory, searchQuery]);

  const activeError = localError ?? errorMessage;

  const handleSaveCustomForm = async () => {
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      setLocalError("UI名を入力してください。");
      return;
    }
    if (trimmedName.length > MAX_UI_NAME_CHARS) {
      setLocalError(`UI名は${MAX_UI_NAME_CHARS}文字以内で入力してください。`);
      return;
    }
    if (draftDesc.trim().length > MAX_UI_DESC_CHARS) {
      setLocalError(`説明は${MAX_UI_DESC_CHARS}文字以内で入力してください。`);
      return;
    }

    setLocalError(null);
    const ok = await onSaveCustom(
      null,
      draftCategory,
      trimmedName,
      draftDesc.trim(),
      null
    );
    if (ok) {
      setDraftName("");
      setDraftDesc("");
      setShowCustomForm(false);
    }
  };

  if (showCustomForm) {
    return (
      <div
        className="flex h-screen w-screen flex-col gap-3 bg-background p-4"
        data-testid="ui-glossary-custom-form"
      >
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-sm font-semibold tracking-tight">独自UIを登録</h1>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => {
                setShowCustomForm(false);
                setLocalError(null);
              }}
            >
              戻る
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={loading}
              onClick={() => void handleSaveCustomForm()}
            >
              保存
            </Button>
          </div>
        </header>

        {activeError && (
          <Alert variant="destructive" data-testid="ui-glossary-error-banner">
            {activeError}
          </Alert>
        )}

        <div className="flex flex-col gap-2.5 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-medium">カテゴリ</span>
            <select
              aria-label="UIカテゴリ"
              value={draftCategory}
              onChange={(e) => setDraftCategory(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {UI_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium">UI名 (必須)</span>
            <input
              type="text"
              aria-label="独自UI名"
              placeholder="例: スケルトンカード、フローティング検索バー"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-medium">特徴・説明</span>
            <Textarea
              rows={3}
              aria-label="独自UI説明"
              placeholder="AIに伝えたい見た目や振る舞いの説明..."
              value={draftDesc}
              onChange={(e) => setDraftDesc(e.target.value)}
              className="resize-none text-xs"
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
      data-testid="ui-glossary-picker"
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight">
            UI用語 ({allItems.length})
          </h1>
          <span className="text-[11px] text-muted-foreground">
            {mode === "annotate"
              ? "クリックで画像へUI名ラベルを配置"
              : "クリックで入力欄へUI名と説明を挿入"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              aria-label="UI用語検索"
              placeholder="UI名・特徴で検索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 w-44 rounded-md border border-input bg-background pl-7 pr-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <Button
            type="button"
            size="sm"
            disabled={loading}
            onClick={() => setShowCustomForm(true)}
          >
            独自UI登録
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
          >
            戻る (Esc)
          </Button>
        </div>
      </header>

      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {["すべて", ...UI_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
              selectedCategory === cat
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {activeError && (
        <Alert variant="destructive" data-testid="ui-glossary-error-banner">
          {activeError}
        </Alert>
      )}

      {filteredItems.length === 0 ? (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-dashed text-xs text-muted-foreground"
          data-testid="ui-glossary-empty"
        >
          <span>該当するUIが見つかりません</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("すべて");
            }}
          >
            検索条件をリセット
          </Button>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto pr-1">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="group relative flex flex-col gap-1.5 rounded-md border bg-background p-2 transition-colors hover:border-primary/60 hover:bg-secondary/30"
            >
              <button
                type="button"
                className="flex flex-col gap-1.5 text-left"
                onClick={() => onSelect(item)}
              >
                <UiVisualThumb
                  visualKey={item.visual_key}
                  category={item.category}
                  customImageUrl={item.custom_image_url}
                  name={item.name}
                />
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold text-foreground">
                    {item.name}
                  </span>
                  <span className="shrink-0 rounded bg-secondary px-1 py-0.5 text-[10px] text-muted-foreground">
                    {item.category}
                  </span>
                </div>
                <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                  {item.description}
                </p>
              </button>

              {item.is_custom && (
                <button
                  type="button"
                  disabled={loading}
                  aria-label={`独自UIを削除 ${item.name}`}
                  onClick={() => void onDeleteCustom(item.id)}
                  className="absolute right-1.5 top-1.5 rounded bg-background/90 p-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
