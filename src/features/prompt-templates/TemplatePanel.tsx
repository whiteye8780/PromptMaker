import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  expandTemplateContent,
  extractTemplateVariables,
} from "@/features/prompt-templates/templateVars";
import { useI18n } from "@/i18n/LocaleContext";

export const MAX_TEMPLATE_TITLE_CHARS = 80;
export const MAX_TEMPLATE_CONTENT_CHARS = 20_000;

export interface PromptTemplate {
  id: string;
  title: string;
  content: string;
  updated_at_ms: number;
}

export interface TemplatePanelProps {
  items: PromptTemplate[];
  loading: boolean;
  errorMessage: string | null;
  onInsert: (expandedText: string) => string | null;
  onSave: (
    id: string | null,
    title: string,
    content: string
  ) => Promise<boolean> | boolean;
  onDelete: (id: string) => Promise<void> | void;
  onClose: () => void;
}

type PanelMode = "list" | "edit" | "fill";

export function TemplatePanel({
  items,
  loading,
  errorMessage,
  onInsert,
  onSave,
  onDelete,
  onClose,
}: TemplatePanelProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<PanelMode>("list");
  const [localError, setLocalError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");

  const [fillingTemplate, setFillingTemplate] = useState<PromptTemplate | null>(
    null
  );
  const [varNames, setVarNames] = useState<string[]>([]);
  const [varValues, setVarValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (mode === "list") {
          onClose();
        } else {
          setMode("list");
          setLocalError(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, onClose]);

  const activeError = localError ?? errorMessage;

  const startCreate = () => {
    setEditingId(null);
    setDraftTitle("");
    setDraftContent("");
    setLocalError(null);
    setMode("edit");
  };

  const startEdit = (tpl: PromptTemplate) => {
    setEditingId(tpl.id);
    setDraftTitle(tpl.title);
    setDraftContent(tpl.content);
    setLocalError(null);
    setMode("edit");
  };

  const handleSelectTemplate = (tpl: PromptTemplate) => {
    setLocalError(null);
    const vars = extractTemplateVariables(tpl.content);
    if (vars.length === 0) {
      const insertErr = onInsert(tpl.content);
      if (insertErr) {
        setLocalError(insertErr);
      }
      return;
    }

    const initial: Record<string, string> = {};
    for (const v of vars) {
      initial[v] = "";
    }
    setFillingTemplate(tpl);
    setVarNames(vars);
    setVarValues(initial);
    setMode("fill");
  };

  const handleSubmitFill = () => {
    if (!fillingTemplate) return;
    const expanded = expandTemplateContent(fillingTemplate.content, varValues);
    const insertErr = onInsert(expanded);
    if (insertErr) {
      setLocalError(insertErr);
    }
  };

  const handleSaveTemplate = async () => {
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) {
      setLocalError("テンプレートのタイトルを入力してください。");
      return;
    }
    if (trimmedTitle.length > MAX_TEMPLATE_TITLE_CHARS) {
      setLocalError(
        `タイトルは${MAX_TEMPLATE_TITLE_CHARS}文字以内で入力してください。`
      );
      return;
    }
    if (!draftContent.trim()) {
      setLocalError("テンプレートの本文を入力してください。");
      return;
    }
    if (draftContent.length > MAX_TEMPLATE_CONTENT_CHARS) {
      setLocalError(
        `本文は${MAX_TEMPLATE_CONTENT_CHARS.toLocaleString()}文字以内で入力してください。`
      );
      return;
    }

    setLocalError(null);
    const ok = await onSave(editingId, trimmedTitle, draftContent);
    if (ok) {
      setMode("list");
    }
  };

  if (mode === "edit") {
    return (
      <div
        className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
        data-testid="template-edit-form"
      >
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-sm font-semibold tracking-tight">
            {editingId ? t("templateEditTitle") : t("templateNewTitle")}
          </h1>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              onClick={() => {
                setMode("list");
                setLocalError(null);
              }}
            >
              {t("cancelEsc")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={loading}
              onClick={() => void handleSaveTemplate()}
            >
              {t("save")}
            </Button>
          </div>
        </header>

        {activeError && (
          <Alert variant="destructive" data-testid="template-error-banner">
            {activeError}
          </Alert>
        )}

        <input
          type="text"
          aria-label={t("templateTitleAria")}
          placeholder={t("templateTitlePlaceholder")}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={draftTitle}
          onChange={(e) => setDraftTitle(e.target.value)}
        />

        <Textarea
          aria-label={t("templateContentAria")}
          placeholder={t("templateContentPlaceholder")}
          className="flex-1 resize-none text-sm"
          value={draftContent}
          onChange={(e) => setDraftContent(e.target.value)}
        />
      </div>
    );
  }

  if (mode === "fill" && fillingTemplate) {
    return (
      <div
        className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
        data-testid="template-fill-form"
      >
        <header className="flex items-center justify-between gap-2">
          <h1 className="truncate text-sm font-semibold tracking-tight">
            {t("varFillTitle")}: {fillingTemplate.title}
          </h1>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setMode("list");
                setLocalError(null);
              }}
            >
              {t("backEsc")}
            </Button>
            <Button type="button" size="sm" onClick={handleSubmitFill}>
              {t("insertBtn")}
            </Button>
          </div>
        </header>

        {activeError && (
          <Alert variant="destructive" data-testid="template-error-banner">
            {activeError}
          </Alert>
        )}

        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
          {varNames.map((name) => (
            <label key={name} className="flex flex-col gap-1">
              <span className="text-xs font-medium text-foreground">{name}</span>
              <Textarea
                rows={2}
                aria-label={`変数 ${name}`}
                className="min-h-[54px] resize-y text-xs"
                value={varValues[name] ?? ""}
                onChange={(e) =>
                  setVarValues((prev) => ({ ...prev, [name]: e.target.value }))
                }
              />
            </label>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4"
      data-testid="template-panel"
    >
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-sm font-semibold tracking-tight">
          {t("templatesTitle")} ({items.length})
        </h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={loading}
            onClick={startCreate}
          >
            {t("newCreate")}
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

      {activeError && (
        <Alert variant="destructive" data-testid="template-error-banner">
          {activeError}
        </Alert>
      )}

      {loading ? (
        <div
          className="flex flex-1 items-center justify-center text-xs text-muted-foreground"
          data-testid="template-loading"
        >
          {t("loadingTemplates")}
        </div>
      ) : items.length === 0 ? (
        <div
          className="flex flex-1 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground"
          data-testid="template-empty"
        >
          {t("emptyTemplates")}
        </div>
      ) : (
        <ul className="flex-1 divide-y overflow-y-auto rounded-md border">
          {items.map((tpl) => {
            const varCount = extractTemplateVariables(tpl.content).length;
            return (
              <li
                key={tpl.id}
                className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-secondary/50"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => handleSelectTemplate(tpl)}
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-xs font-medium text-foreground">
                      {tpl.title}
                    </span>
                    {varCount > 0 && (
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground">
                        {t("varBadge")}: {varCount}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {tpl.content}
                  </p>
                </button>

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={loading}
                    onClick={() => startEdit(tpl)}
                  >
                    {t("edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={loading}
                    onClick={() => void onDelete(tpl.id)}
                  >
                    {t("delete")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
