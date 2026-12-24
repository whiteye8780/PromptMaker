import React, { useEffect, useRef, useState } from "react";
import {
  Code2,
  ImagePlus,
  List,
  Quote,
  Redo2,
  Scissors,
  Settings,
  Undo2,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  SettingsPanel,
  UpdateStatus,
} from "@/features/app-settings/SettingsPanel";
import {
  AttachedImage,
  ImageActionResult,
  ImageStrip,
  MAX_ATTACHED_IMAGES,
} from "@/features/image-attach/ImageStrip";
import { ImageAnnotationModal } from "@/features/image-annotation/ImageAnnotationModal";
import { renderUiGlossaryItemToPng } from "@/features/ui-glossary/uiDiagramSvg";
import { UiGlossaryPicker } from "@/features/ui-glossary/UiGlossaryPicker";
import { UiGlossaryItem } from "@/features/ui-glossary/uiPresets";
import { useI18n } from "@/i18n/LocaleContext";
import {
  HistoryPanel,
  PromptHistoryItem,
} from "@/features/prompt-history/HistoryPanel";
import {
  PromptTemplate,
  TemplatePanel,
} from "@/features/prompt-templates/TemplatePanel";
import {
  applyTextFormat,
  pushStack,
  TextFormatAction,
} from "@/features/text-helpers/formatters";
import { cn } from "@/lib/utils";

export const MAX_PROMPT_CHARS = 100_000;

export interface PasteResult {
  success: boolean;
  clipboard_copied: boolean;
  error_message?: string | null;
}

export interface PromptEditorProps {
  onPaste: (text: string, images?: string[]) => Promise<PasteResult>;
  onHide: () => Promise<void>;
  hotkeyError?: string | null;
  focusTrigger?: number;
  historyItems?: PromptHistoryItem[];
  historyLoading?: boolean;
  historyError?: string | null;
  onOpenHistory?: () => Promise<void> | void;
  onDeleteHistoryItem?: (id: string) => Promise<void> | void;
  onClearHistory?: () => Promise<void> | void;
  templateItems?: PromptTemplate[];
  templateLoading?: boolean;
  templateError?: string | null;
  onOpenTemplates?: () => Promise<void> | void;
  onSaveTemplate?: (
    id: string | null,
    title: string,
    content: string
  ) => Promise<boolean> | boolean;
  onDeleteTemplate?: (id: string) => Promise<void> | void;
  appSettings?: AppSettings;
  settingsSaving?: boolean;
  settingsError?: string | null;
  openSettingsTrigger?: number;
  onOpenSettings?: () => Promise<void> | void;
  onSaveSettings?: (settings: AppSettings) => Promise<boolean> | boolean;
  onPasteImage?: () => Promise<ImageActionResult>;
  onCaptureScreenshot?: () => Promise<ImageActionResult>;
  capturedImageEvent?: { image: AttachedImage; seq: number } | null;
  capturedErrorEvent?: { message: string; seq: number } | null;
  customUiItems?: UiGlossaryItem[];
  uiGlossaryLoading?: boolean;
  uiGlossaryError?: string | null;
  onOpenUiGlossary?: () => Promise<void> | void;
  onSaveCustomUi?: (
    id: string | null,
    category: string,
    name: string,
    description: string,
    customImageUrl: string | null
  ) => Promise<boolean> | boolean;
  onDeleteCustomUi?: (id: string) => Promise<void> | void;
  updateStatus?: UpdateStatus;
  availableUpdateVersion?: string | null;
  updateError?: string | null;
  onCheckForUpdate?: () => Promise<void> | void;
  onInstallUpdate?: () => Promise<void> | void;
  onDismissUpdate?: () => void;
}

export function PromptEditor({
  onPaste,
  onHide,
  hotkeyError = null,
  focusTrigger = 0,
  historyItems = [],
  historyLoading = false,
  historyError = null,
  onOpenHistory,
  onDeleteHistoryItem,
  onClearHistory,
  templateItems = [],
  templateLoading = false,
  templateError = null,
  onOpenTemplates,
  onSaveTemplate,
  onDeleteTemplate,
  appSettings = DEFAULT_APP_SETTINGS,
  settingsSaving = false,
  settingsError = null,
  openSettingsTrigger = 0,
  onOpenSettings,
  onSaveSettings,
  onPasteImage,
  onCaptureScreenshot,
  capturedImageEvent = null,
  capturedErrorEvent = null,
  customUiItems = [],
  uiGlossaryLoading = false,
  uiGlossaryError = null,
  onOpenUiGlossary,
  onSaveCustomUi,
  onDeleteCustomUi,
  updateStatus = "idle",
  availableUpdateVersion = null,
  updateError = null,
  onCheckForUpdate,
  onInstallUpdate,
  onDismissUpdate,
}: PromptEditorProps) {
  const [text, setText] = useState("");
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const { t } = useI18n();
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [capturingImage, setCapturingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "pasting" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formatError, setFormatError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<AttachedImage | null>(null);
  const [cursorRange, setCursorRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const attachedImagesRef = useRef<AttachedImage[]>([]);
  const lastCapturedSeqRef = useRef<number>(0);
  const lastCaptureErrorSeqRef = useRef<number>(0);

  useEffect(() => {
    attachedImagesRef.current = attachedImages;
  }, [attachedImages]);

  useEffect(() => {
    if (
      !capturedImageEvent ||
      capturedImageEvent.seq === 0 ||
      capturedImageEvent.seq === lastCapturedSeqRef.current
    ) {
      return;
    }
    lastCapturedSeqRef.current = capturedImageEvent.seq;
    setCapturingImage(false);
    setHistoryOpen(false);
    setTemplatesOpen(false);
    setGlossaryOpen(false);
    setSettingsOpen(false);
    setEditingImage(null);
    if (attachedImagesRef.current.length >= MAX_ATTACHED_IMAGES) {
      setImageError(`画像は最大${MAX_ATTACHED_IMAGES}枚まで添付できます。`);
    } else {
      const nextImg = capturedImageEvent.image;
      setImageError(null);
      setAttachedImages((prev) =>
        prev.length >= MAX_ATTACHED_IMAGES ? prev : [...prev, nextImg]
      );
    }
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, [capturedImageEvent]);

  useEffect(() => {
    if (
      !capturedErrorEvent ||
      capturedErrorEvent.seq === 0 ||
      capturedErrorEvent.seq === lastCaptureErrorSeqRef.current
    ) {
      return;
    }
    lastCaptureErrorSeqRef.current = capturedErrorEvent.seq;
    setCapturingImage(false);
    setHistoryOpen(false);
    setTemplatesOpen(false);
    setGlossaryOpen(false);
    setSettingsOpen(false);
    setEditingImage(null);
    setImageError(capturedErrorEvent.message);
  }, [capturedErrorEvent]);

  useEffect(() => {
    if (openSettingsTrigger > 0) {
      setHistoryOpen(false);
      setTemplatesOpen(false);
      setSettingsOpen(true);
    }
  }, [openSettingsTrigger]);

  useEffect(() => {
    if (focusTrigger > 0) {
      setCapturingImage(false);
    }
  }, [focusTrigger]);

  useEffect(() => {
    if (!historyOpen && !templatesOpen && !glossaryOpen && !settingsOpen && !editingImage) {
      textareaRef.current?.focus();
    }
  }, [focusTrigger, historyOpen, templatesOpen, glossaryOpen, settingsOpen, editingImage]);

  useEffect(() => {
    let active = true;
    const resizeWindow = async () => {
      try {
        const { getCurrentWindow, LogicalSize } = await import(
          "@tauri-apps/api/window"
        );
        if (!active) return;
        const win = getCurrentWindow();
        if (editingImage) {
          await win.setSize(new LogicalSize(920, 620));
        } else {
          await win.setSize(new LogicalSize(680, 360));
        }
        await win.center();
      } catch {
        // Ignore outside Tauri runtime (e.g. unit tests / browser preview)
      }
    };
    void resizeWindow();
    return () => {
      active = false;
    };
  }, [editingImage]);

  const charCount = text.length;
  const isEmpty = text.trim().length === 0;
  const isOverLimit = charCount > MAX_PROMPT_CHARS;
  const isPasting = status === "pasting";
  const isBusy = isPasting || capturingImage;
  const canConfirm =
    (!isEmpty || attachedImages.length > 0) && !isOverLimit && !isBusy;
  const canFormat = !isEmpty && !isBusy;
  const canUndo = undoStack.length > 0 && !isBusy;
  const canRedo = redoStack.length > 0 && !isBusy;
  const canAttachImage =
    attachedImages.length < MAX_ATTACHED_IMAGES && !isBusy;

  const commitTextChange = (nextText: string) => {
    if (nextText === text) return;
    setUndoStack((prev) => pushStack(prev, text));
    setRedoStack([]);
    setText(nextText);
    setFormatError(null);
    if (status === "error") {
      setStatus("idle");
      setErrorMessage(null);
    }
  };

  const handleUndo = () => {
    if (!canUndo) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => pushStack(prev, text));
    setText(previous);
    setFormatError(null);
    textareaRef.current?.focus();
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => pushStack(prev, text));
    setText(next);
    setFormatError(null);
    textareaRef.current?.focus();
  };

  const handleFormat = (action: TextFormatAction) => {
    if (!canFormat) return;
    const el = textareaRef.current;
    const selStart = el?.selectionStart ?? 0;
    const selEnd = el?.selectionEnd ?? 0;
    const outcome = applyTextFormat(
      text,
      selStart,
      selEnd,
      action,
      MAX_PROMPT_CHARS
    );

    if (!outcome.ok) {
      setFormatError(outcome.error);
      return;
    }

    commitTextChange(outcome.text);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        if (selStart !== selEnd) {
          textareaRef.current.setSelectionRange(
            outcome.selectionStart,
            outcome.selectionEnd
          );
        }
      }
    });
  };

  const handlePasteImageAction = async () => {
    if (!canAttachImage || !onPasteImage) {
      if (attachedImages.length >= MAX_ATTACHED_IMAGES) {
        setImageError(`画像は最大${MAX_ATTACHED_IMAGES}枚まで添付できます。`);
      }
      return;
    }
    setImageError(null);
    const res = await onPasteImage();
    if (res.error_message) {
      setImageError(res.error_message);
      return;
    }
    if (res.image) {
      const capturedImg = res.image;
      setAttachedImages((prev) =>
        prev.length >= MAX_ATTACHED_IMAGES ? prev : [...prev, capturedImg]
      );
    }
  };

  const handleCaptureScreenshotAction = async () => {
    if (!canAttachImage || !onCaptureScreenshot) {
      if (attachedImages.length >= MAX_ATTACHED_IMAGES) {
        setImageError(`画像は最大${MAX_ATTACHED_IMAGES}枚まで添付できます。`);
      }
      return;
    }
    setImageError(null);
    setCapturingImage(true);
    try {
      const res = await onCaptureScreenshot();
      if (res.error_message) {
        setImageError(res.error_message);
        return;
      }
      if (res.image) {
        const capturedImg = res.image;
        setAttachedImages((prev) =>
          prev.length >= MAX_ATTACHED_IMAGES ? prev : [...prev, capturedImg]
        );
      }
    } finally {
      setCapturingImage(false);
    }
  };

  const handleRemoveImage = (id: string) => {
    if (isBusy) return;
    setAttachedImages((prev) => prev.filter((img) => img.id !== id));
    setImageError(null);
  };

  const handleApplyAnnotation = (updatedDataUrl: string) => {
    if (!editingImage) return;
    const targetId = editingImage.id;
    setAttachedImages((prev) =>
      prev.map((img) =>
        img.id === targetId ? { ...img, data_url: updatedDataUrl } : img
      )
    );
    setEditingImage(null);
  };

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items || !onPasteImage) return;
    const hasImage = Array.from(items).some((item) =>
      item.type.startsWith("image/")
    );
    if (hasImage) {
      e.preventDefault();
      void handlePasteImageAction();
    }
  };

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setStatus("pasting");
    setErrorMessage(null);
    setFormatError(null);
    setImageError(null);
    try {
      const imageUrls = attachedImages.map((img) => img.data_url);
      const result =
        imageUrls.length > 0
          ? await onPaste(text, imageUrls)
          : await onPaste(text);
      if (result.success) {
        setText("");
        setAttachedImages([]);
        setUndoStack([]);
        setRedoStack([]);
        setStatus("idle");
      } else {
        setStatus("error");
        setErrorMessage(
          result.error_message ??
            "確定処理に失敗しました。入力内容は保持されています。"
        );
      }
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "確定処理中に予期しないエラーが発生しました。"
      );
    }
  };

  const handleCancel = async () => {
    if (isBusy) return;
    await onHide();
  };

  const handleClear = () => {
    if (isBusy || (text.length === 0 && attachedImages.length === 0)) return;
    commitTextChange("");
    setAttachedImages([]);
    setImageError(null);
    textareaRef.current?.focus();
  };

  const handleOpenHistory = () => {
    setHistoryOpen(true);
    void onOpenHistory?.();
  };

  const handleOpenTemplates = () => {
    const el = textareaRef.current;
    setCursorRange({
      start: el?.selectionStart ?? text.length,
      end: el?.selectionEnd ?? text.length,
    });
    setTemplatesOpen(true);
    void onOpenTemplates?.();
  };

  const handleOpenGlossary = () => {
    const el = textareaRef.current;
    setCursorRange({
      start: el?.selectionStart ?? text.length,
      end: el?.selectionEnd ?? text.length,
    });
    setGlossaryOpen(true);
    void onOpenUiGlossary?.();
  };

  const handleOpenSettings = () => {
    setSettingsOpen(true);
    void onOpenSettings?.();
  };

  const handleInsertTemplate = (insertedText: string): string | null => {
    const start = Math.min(cursorRange.start, text.length);
    const end = Math.min(cursorRange.end, text.length);
    const before = text.slice(0, start);
    const after = text.slice(end);
    const nextText = `${before}${insertedText}${after}`;

    if (nextText.length > MAX_PROMPT_CHARS) {
      return `挿入後の文字数が上限（${MAX_PROMPT_CHARS.toLocaleString()}文字）を超えるため挿入できません。`;
    }

    commitTextChange(nextText);
    setTemplatesOpen(false);
    const nextCaret = before.length + insertedText.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
    return null;
  };

  const handleSelectHistory = (selectedText: string) => {
    commitTextChange(selectedText);
    setHistoryOpen(false);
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
      return;
    }
    if (e.ctrlKey && !e.altKey) {
      const key = e.key.toLowerCase();
      if (e.shiftKey && key === "k") {
        e.preventDefault();
        handleFormat("code_block");
        return;
      }
      if (e.shiftKey && key === "q") {
        e.preventDefault();
        handleFormat("quote");
        return;
      }
      if (e.shiftKey && key === "l") {
        e.preventDefault();
        handleFormat("bullet_list");
        return;
      }
      if (!e.shiftKey && key === "z") {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((!e.shiftKey && key === "y") || (e.shiftKey && key === "z")) {
        e.preventDefault();
        handleRedo();
      }
    }
  };

  if (editingImage) {
    return (
      <ImageAnnotationModal
        image={editingImage}
        onApply={handleApplyAnnotation}
        onCancel={() => setEditingImage(null)}
        customUiItems={customUiItems}
        uiGlossaryLoading={uiGlossaryLoading}
        uiGlossaryError={uiGlossaryError}
        onSaveCustomUi={onSaveCustomUi}
        onDeleteCustomUi={onDeleteCustomUi}
      />
    );
  }

  if (glossaryOpen) {
    return (
      <UiGlossaryPicker
        customItems={customUiItems}
        loading={uiGlossaryLoading}
        errorMessage={uiGlossaryError}
        mode="insert"
        onSelect={(item) => {
          const formatted = item.description
            ? `${item.name}（${item.description}）`
            : item.name;
          const err = handleInsertTemplate(formatted);
          if (!err) {
            setGlossaryOpen(false);
            if (attachedImages.length < MAX_ATTACHED_IMAGES) {
              void renderUiGlossaryItemToPng(
                item.visual_key,
                item.category,
                item.name,
                item.custom_image_url
              ).then((png) => {
                if (!png) return;
                setAttachedImages((prev) =>
                  prev.length >= MAX_ATTACHED_IMAGES
                    ? prev
                    : [
                        ...prev,
                        {
                          id: `ui-img-${Date.now()}`,
                          width: png.width,
                          height: png.height,
                          data_url: png.data_url,
                          byte_size: png.data_url.length,
                        },
                      ]
                );
              });
            }
          }
        }}
        onSaveCustom={onSaveCustomUi ?? (() => false)}
        onDeleteCustom={onDeleteCustomUi ?? (() => {})}
        onClose={() => setGlossaryOpen(false)}
      />
    );
  }

  if (settingsOpen) {
    return (
      <SettingsPanel
        initialSettings={appSettings}
        saving={settingsSaving}
        errorMessage={settingsError}
        onSave={onSaveSettings ?? (() => true)}
        onClose={() => setSettingsOpen(false)}
        updateStatus={updateStatus}
        availableUpdateVersion={availableUpdateVersion}
        updateError={updateError}
        onCheckForUpdate={onCheckForUpdate}
        onInstallUpdate={onInstallUpdate}
      />
    );
  }

  if (templatesOpen) {
    return (
      <TemplatePanel
        items={templateItems}
        loading={templateLoading}
        errorMessage={templateError}
        onInsert={handleInsertTemplate}
        onSave={onSaveTemplate ?? (() => false)}
        onDelete={onDeleteTemplate ?? (() => {})}
        onClose={() => setTemplatesOpen(false)}
      />
    );
  }

  if (historyOpen) {
    return (
      <HistoryPanel
        items={historyItems}
        loading={historyLoading}
        errorMessage={historyError}
        onSelect={handleSelectHistory}
        onDelete={(id) => void onDeleteHistoryItem?.(id)}
        onClear={() => void onClearHistory?.()}
        onClose={() => setHistoryOpen(false)}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col gap-2.5 bg-background p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight">{t("appTitle")}</h1>
          <div className="flex items-center gap-0.5 border-l pl-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canFormat}
              aria-label={t("codeBlockTooltip")}
              title={t("codeBlockTooltip")}
              onClick={() => handleFormat("code_block")}
            >
              <Code2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canFormat}
              aria-label={t("quoteTooltip")}
              title={t("quoteTooltip")}
              onClick={() => handleFormat("quote")}
            >
              <Quote className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canFormat}
              aria-label={t("bulletListTooltip")}
              title={t("bulletListTooltip")}
              onClick={() => handleFormat("bullet_list")}
            >
              <List className="h-3.5 w-3.5" />
            </Button>
            <span className="mx-1 h-4 w-px bg-border" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canUndo}
              aria-label={t("undoTooltip")}
              title={t("undoTooltip")}
              onClick={handleUndo}
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canRedo}
              aria-label={t("redoTooltip")}
              title={t("redoTooltip")}
              onClick={handleRedo}
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
            <span className="mx-1 h-4 w-px bg-border" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canAttachImage}
              aria-label={t("attachImageTooltip")}
              title={t("attachImageTooltip")}
              onClick={() => void handlePasteImageAction()}
            >
              <ImagePlus className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 px-0"
              disabled={!canAttachImage}
              aria-label={t("captureScreenshotTooltip")}
              title={t("captureScreenshotTooltip")}
              onClick={() => void handleCaptureScreenshotAction()}
            >
              <Scissors className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isPasting}
            onClick={handleOpenGlossary}
          >
            {t("uiGlossaryBtn")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isPasting}
            onClick={handleOpenTemplates}
          >
            {t("templatesBtn")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isPasting}
            onClick={handleOpenHistory}
          >
            {t("historyBtn")} ({historyItems.length})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 px-0"
            disabled={isPasting}
            aria-label={t("settingsBtn")}
            title={t("settingsBtn")}
            onClick={handleOpenSettings}
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {hotkeyError && (
        <Alert variant="destructive" data-testid="hotkey-error-banner">
          {hotkeyError}
        </Alert>
      )}

      {availableUpdateVersion &&
        (updateStatus === "available" || updateStatus === "installing") && (
          <div
            className="flex items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-1.5 text-xs"
            data-testid="update-available-banner"
          >
            <span className="truncate">
              {t("updateAvailablePrefix")} v{availableUpdateVersion}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {onInstallUpdate && (
                <Button
                  type="button"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  disabled={updateStatus === "installing"}
                  onClick={() => void onInstallUpdate()}
                >
                  {updateStatus === "installing"
                    ? t("updateInstalling")
                    : t("updateInstallBtn")}
                </Button>
              )}
              {onDismissUpdate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  disabled={updateStatus === "installing"}
                  onClick={onDismissUpdate}
                >
                  {t("updateLaterBtn")}
                </Button>
              )}
            </div>
          </div>
        )}

      {status === "error" && errorMessage && (
        <Alert variant="destructive" data-testid="paste-error-banner">
          {errorMessage}
        </Alert>
      )}

      {formatError && (
        <Alert variant="destructive" data-testid="format-error-banner">
          {formatError}
        </Alert>
      )}

      {imageError && (
        <Alert variant="destructive" data-testid="image-error-banner">
          {imageError}
        </Alert>
      )}

      {isOverLimit && (
        <Alert variant="destructive" data-testid="boundary-warning-banner">
          {t("charLimitExceeded")}
        </Alert>
      )}

      <Textarea
        ref={textareaRef}
        aria-label={t("editorAriaLabel")}
        className="flex-1 resize-none text-sm leading-relaxed"
        placeholder={t("editorPlaceholder")}
        value={text}
        readOnly={isBusy}
        onChange={(e) => commitTextChange(e.target.value)}
        onPaste={handleTextareaPaste}
        onKeyDown={handleKeyDown}
      />

      <ImageStrip
        images={attachedImages}
        disabled={isBusy}
        onRemove={handleRemoveImage}
        onEdit={(img) => setEditingImage(img)}
      />

      <footer className="flex items-center justify-between gap-2">
        <span
          data-testid="char-counter"
          className={cn(
            "text-xs tabular-nums",
            isOverLimit ? "font-semibold text-destructive" : "text-muted-foreground"
          )}
        >
          {charCount.toLocaleString()} / {MAX_PROMPT_CHARS.toLocaleString()} {t("charCountUnit")}
        </span>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={(text.length === 0 && attachedImages.length === 0) || isBusy}
            onClick={handleClear}
          >
            {t("clear")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={() => void handleCancel()}
          >
            {t("cancelEsc")}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canConfirm}
            onClick={() => void handleConfirm()}
          >
            {isPasting ? t("confirming") : t("confirmCtrlEnter")}
          </Button>
        </div>
      </footer>
    </div>
  );
}
