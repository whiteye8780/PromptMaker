import React, { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/LocaleContext";
import { LanguagePreference } from "@/i18n/translations";

export interface AppSettings {
  summon_shortcut: string;
  paste_shortcut: string;
  capture_shortcut?: string;
  history_max_items: number;
  auto_start: boolean;
  language?: LanguagePreference | string;
  error_message?: string | null;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  summon_shortcut: "Ctrl+Shift+Space",
  paste_shortcut: "Ctrl+Alt+V",
  capture_shortcut: "Ctrl+Shift+S",
  history_max_items: 20,
  auto_start: false,
  language: "auto",
  error_message: null,
};

const MODIFIER_KEYS = new Set(["Control", "Shift", "Alt", "Meta"]);

function normalizeKeyToken(key: string): string | null {
  if (key === " ") return "Space";
  if (key === "Enter") return "Enter";
  if (key === "Tab") return "Tab";
  if (key === "Backspace") return "Backspace";
  if (/^[a-zA-Z0-9]$/.test(key)) return key.toUpperCase();
  if (/^F([1-9]|1[0-2])$/i.test(key)) return key.toUpperCase();
  return null;
}

export function formatShortcutFromEvent(
  e: Pick<React.KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey">
): { ok: true; value: string } | { ok: false; error: string } | null {
  if (MODIFIER_KEYS.has(e.key)) {
    return null;
  }
  if (!e.ctrlKey && !e.shiftKey && !e.altKey) {
    return {
      ok: false,
      error: "修飾キー（Ctrl / Alt / Shift）と組み合わせて押してください。",
    };
  }
  const token = normalizeKeyToken(e.key);
  if (!token) {
    return {
      ok: false,
      error: `サポートされていないキーです: ${e.key}`,
    };
  }

  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  parts.push(token);
  return { ok: true, value: parts.join("+") };
}

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "up-to-date"
  | "installing"
  | "error";

export interface SettingsPanelProps {
  initialSettings: AppSettings;
  saving: boolean;
  errorMessage: string | null;
  onSave: (settings: AppSettings) => Promise<boolean> | boolean;
  onClose: () => void;
  updateStatus?: UpdateStatus;
  availableUpdateVersion?: string | null;
  updateError?: string | null;
  onCheckForUpdate?: () => Promise<void> | void;
  onInstallUpdate?: () => Promise<void> | void;
}

export function SettingsPanel({
  initialSettings,
  saving,
  errorMessage,
  onSave,
  onClose,
  updateStatus = "idle",
  availableUpdateVersion = null,
  updateError = null,
  onCheckForUpdate,
  onInstallUpdate,
}: SettingsPanelProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<AppSettings>({
    ...DEFAULT_APP_SETTINGS,
    ...initialSettings,
    capture_shortcut:
      initialSettings.capture_shortcut ?? DEFAULT_APP_SETTINGS.capture_shortcut,
  });
  const [capturing, setCapturing] = useState<"summon" | "paste" | "capture" | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setDraft({
      ...DEFAULT_APP_SETTINGS,
      ...initialSettings,
      capture_shortcut:
        initialSettings.capture_shortcut ?? DEFAULT_APP_SETTINGS.capture_shortcut,
    });
  }, [initialSettings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (capturing) {
          setCapturing(null);
        } else if (!saving) {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [capturing, saving, onClose]);

  const activeError = localError ?? errorMessage;

  const handleShortcutKeyDown = (
    target: "summon" | "paste" | "capture",
    e: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") {
      setCapturing(null);
      return;
    }
    const parsed = formatShortcutFromEvent(e);
    if (!parsed) return;
    if (!parsed.ok) {
      setLocalError(parsed.error);
      return;
    }

    const field =
      target === "summon"
        ? "summon_shortcut"
        : target === "paste"
          ? "paste_shortcut"
          : "capture_shortcut";
    setLocalError(null);
    setDraft((prev) => ({
      ...prev,
      [field]: parsed.value,
    }));
    setCapturing(null);
  };

  const handleReset = () => {
    setDraft(DEFAULT_APP_SETTINGS);
    setCapturing(null);
    setLocalError(null);
  };

  const handleSave = async () => {
    const summon = draft.summon_shortcut.trim().toLowerCase();
    const paste = draft.paste_shortcut.trim().toLowerCase();
    const capture = (
      draft.capture_shortcut ?? DEFAULT_APP_SETTINGS.capture_shortcut ?? ""
    )
      .trim()
      .toLowerCase();
    if (summon === paste || summon === capture || paste === capture) {
      setLocalError(
        "起動・貼付・撮影ショートカットにはすべて別のキーを設定してください。"
      );
      return;
    }
    if (
      !Number.isInteger(draft.history_max_items) ||
      draft.history_max_items < 1 ||
      draft.history_max_items > 500
    ) {
      setLocalError("履歴の保存上限件数は 1〜500 の整数で指定してください。");
      return;
    }

    setLocalError(null);
    const ok = await onSave(draft);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="flex h-screen w-screen flex-col gap-3 bg-background p-4"
      data-testid="settings-panel"
    >
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-sm font-semibold tracking-tight">
          {t("settingsTitle")}
        </h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={handleReset}
          >
            {t("resetDefaults")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={onClose}
          >
            {t("backEsc")}
          </Button>
        </div>
      </header>

      {activeError && (
        <Alert variant="destructive" data-testid="settings-error-banner">
          {activeError}
        </Alert>
      )}

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto text-xs">
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="app-language" className="font-medium text-foreground">
            {t("languageLabel")}
          </label>
          <select
            id="app-language"
            aria-label={t("languageLabel")}
            disabled={saving}
            value={draft.language ?? "auto"}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, language: e.target.value }))
            }
            className="h-8 w-56 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="auto">{t("languageAuto")}</option>
            <option value="ja">日本語</option>
            <option value="en">English</option>
            <option value="zh">简体中文</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-foreground">
            {t("summonShortcutLabel")}
          </span>
          <button
            type="button"
            aria-label="起動ショートカット設定"
            disabled={saving}
            onClick={() => {
              setLocalError(null);
              setCapturing("summon");
            }}
            onKeyDown={(e) => handleShortcutKeyDown("summon", e)}
            className="h-8 w-56 rounded-md border border-input bg-background px-3 text-left font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {capturing === "summon"
              ? t("pressKeyPrompt")
              : draft.summon_shortcut}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-foreground">
            {t("pasteShortcutLabel")}
          </span>
          <button
            type="button"
            aria-label="貼付ショートカット設定"
            disabled={saving}
            onClick={() => {
              setLocalError(null);
              setCapturing("paste");
            }}
            onKeyDown={(e) => handleShortcutKeyDown("paste", e)}
            className="h-8 w-56 rounded-md border border-input bg-background px-3 text-left font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {capturing === "paste"
              ? t("pressKeyPrompt")
              : draft.paste_shortcut}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-foreground">
            {t("captureShortcutLabel")}
          </span>
          <button
            type="button"
            aria-label="撮影ショートカット設定"
            disabled={saving}
            onClick={() => {
              setLocalError(null);
              setCapturing("capture");
            }}
            onKeyDown={(e) => handleShortcutKeyDown("capture", e)}
            className="h-8 w-56 rounded-md border border-input bg-background px-3 text-left font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {capturing === "capture"
              ? t("pressKeyPrompt")
              : draft.capture_shortcut ?? DEFAULT_APP_SETTINGS.capture_shortcut}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <label
            htmlFor="history-max-items"
            className="font-medium text-foreground"
          >
            {t("historyMaxLabel")}
          </label>
          <input
            id="history-max-items"
            type="number"
            min={1}
            max={500}
            disabled={saving}
            value={draft.history_max_items}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                history_max_items: Number(e.target.value),
              }))
            }
            className="h-8 w-56 rounded-md border border-input bg-background px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <label className="flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            disabled={saving}
            checked={draft.auto_start}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, auto_start: e.target.checked }))
            }
            className="h-4 w-4 rounded border-input"
          />
          <span className="font-medium text-foreground">
            {t("autoStartLabel")}
          </span>
        </label>

        {onCheckForUpdate && (
          <div className="flex items-center justify-between gap-4 border-t pt-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-foreground">
                {t("updateSectionLabel")}
              </span>
              {updateStatus === "up-to-date" && (
                <span
                  className="text-muted-foreground"
                  data-testid="settings-update-status"
                >
                  {t("updateUpToDate")}
                </span>
              )}
              {updateStatus === "available" && availableUpdateVersion && (
                <span
                  className="text-foreground"
                  data-testid="settings-update-status"
                >
                  {t("updateAvailablePrefix")} v{availableUpdateVersion}
                </span>
              )}
              {updateStatus === "error" && (
                <span
                  className="text-destructive"
                  data-testid="settings-update-error"
                >
                  {updateError ?? t("updateCheckFailed")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {updateStatus === "available" && onInstallUpdate && (
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={() => void onInstallUpdate()}
                >
                  {t("updateInstallBtn")}
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={
                  saving ||
                  updateStatus === "checking" ||
                  updateStatus === "installing"
                }
                onClick={() => void onCheckForUpdate()}
              >
                {updateStatus === "checking"
                  ? t("checkingUpdate")
                  : updateStatus === "installing"
                    ? t("updateInstalling")
                    : t("checkUpdateBtn")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <footer className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          {saving ? t("saving") : t("save")}
        </Button>
      </footer>
    </div>
  );
}
