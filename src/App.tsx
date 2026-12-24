import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  UpdateStatus,
} from "@/features/app-settings/SettingsPanel";
import {
  AttachedImage,
  ImageActionResult,
} from "@/features/image-attach/ImageStrip";
import { PasteResult, PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { PromptHistoryItem } from "@/features/prompt-history/HistoryPanel";
import { PromptTemplate } from "@/features/prompt-templates/TemplatePanel";
import { UiGlossaryItem } from "@/features/ui-glossary/uiPresets";
import { LocaleProvider } from "@/i18n/LocaleContext";

interface TrayAndHotkeyState {
  shortcut: string;
  paste_shortcut: string;
  capture_shortcut: string;
  is_window_visible: boolean;
  hotkey_registered: boolean;
  paste_hotkey_registered: boolean;
  capture_hotkey_registered: boolean;
  error_message: string | null;
}

interface PromptHistoryStore {
  max_items: number;
  items: PromptHistoryItem[];
  error_message: string | null;
}

interface PromptTemplateStore {
  items: PromptTemplate[];
  error_message: string | null;
}

interface CustomUiGlossaryStore {
  items: UiGlossaryItem[];
  error_message: string | null;
}

export function App() {
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [openSettingsTrigger, setOpenSettingsTrigger] = useState(0);

  const [historyItems, setHistoryItems] = useState<PromptHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [templateItems, setTemplateItems] = useState<PromptTemplate[]>([]);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const [appSettings, setAppSettings] =
    useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const [customUiItems, setCustomUiItems] = useState<UiGlossaryItem[]>([]);
  const [uiGlossaryLoading, setUiGlossaryLoading] = useState(false);
  const [uiGlossaryError, setUiGlossaryError] = useState<string | null>(null);
  const [capturedImageEvent, setCapturedImageEvent] = useState<{
    image: AttachedImage;
    seq: number;
  } | null>(null);
  const [capturedErrorEvent, setCapturedErrorEvent] = useState<{
    message: string;
    seq: number;
  } | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
  const [availableUpdateVersion, setAvailableUpdateVersion] = useState<
    string | null
  >(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const pendingUpdateRef = useRef<{
    version: string;
    downloadAndInstall: () => Promise<void>;
  } | null>(null);

  const checkForUpdate = useCallback(async (manual: boolean) => {
    if (manual) {
      setUpdateStatus("checking");
      setUpdateError(null);
    }
    try {
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (update) {
        pendingUpdateRef.current = update;
        setAvailableUpdateVersion(update.version);
        setUpdateStatus("available");
      } else {
        pendingUpdateRef.current = null;
        setAvailableUpdateVersion(null);
        if (manual) {
          setUpdateStatus("up-to-date");
        }
      }
    } catch (err) {
      if (manual) {
        setUpdateStatus("error");
        setUpdateError(
          err instanceof Error ? err.message : "アップデートの確認に失敗しました。"
        );
      }
    }
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    const update = pendingUpdateRef.current;
    if (!update || updateStatus === "installing") return;
    setUpdateStatus("installing");
    setUpdateError(null);
    try {
      await update.downloadAndInstall();
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (err) {
      setUpdateStatus("error");
      setUpdateError(
        err instanceof Error ? err.message : "アップデートの適用に失敗しました。"
      );
    }
  }, [updateStatus]);

  const handleDismissUpdate = useCallback(() => {
    setAvailableUpdateVersion(null);
    setUpdateStatus("idle");
  }, []);

  const refreshHotkeyStatus = useCallback(async () => {
    try {
      const state = await invoke<TrayAndHotkeyState>("get_hotkey_status");
      if (
        (!state.hotkey_registered ||
          !state.paste_hotkey_registered ||
          !state.capture_hotkey_registered) &&
        state.error_message
      ) {
        setHotkeyError(state.error_message);
      } else {
        setHotkeyError(null);
      }
    } catch {
      // Ignore outside Tauri runtime
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const store = await invoke<PromptHistoryStore>("get_prompt_history");
      setHistoryItems(store.items);
      setHistoryError(store.error_message);
    } catch {
      // Ignore outside Tauri runtime
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const refreshTemplates = useCallback(async () => {
    setTemplateLoading(true);
    try {
      const store = await invoke<PromptTemplateStore>("get_prompt_templates");
      setTemplateItems(store.items);
      setTemplateError(store.error_message);
    } catch {
      // Ignore outside Tauri runtime
    } finally {
      setTemplateLoading(false);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const loaded = await invoke<AppSettings>("get_app_settings");
      setAppSettings(loaded);
      setSettingsError(loaded.error_message ?? null);
    } catch {
      // Ignore outside Tauri runtime
    }
  }, []);

  const refreshUiGlossary = useCallback(async () => {
    setUiGlossaryLoading(true);
    try {
      const store = await invoke<CustomUiGlossaryStore>(
        "get_custom_ui_glossary"
      );
      setCustomUiItems(store.items);
      setUiGlossaryError(store.error_message);
    } catch {
      // Ignore outside Tauri runtime
    } finally {
      setUiGlossaryLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHotkeyStatus();
    void refreshHistory();
    void refreshTemplates();
    void refreshSettings();
    void refreshUiGlossary();
    void checkForUpdate(false);

    const unlistenShown = listen("launcher-shown", () => {
      setFocusTrigger((prev) => prev + 1);
      void refreshHistory();
    });

    const unlistenOpenSettings = listen("open-settings", () => {
      void refreshSettings();
      setOpenSettingsTrigger((prev) => prev + 1);
    });

    const unlistenCaptured = listen<AttachedImage>(
      "screenshot-captured",
      (event) => {
        setCapturedImageEvent((prev) => ({
          image: event.payload,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    );

    const unlistenCaptureError = listen<string>(
      "screenshot-capture-error",
      (event) => {
        setCapturedErrorEvent((prev) => ({
          message: event.payload,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    );

    return () => {
      void unlistenShown.then((u) => u());
      void unlistenOpenSettings.then((u) => u());
      void unlistenCaptured.then((u) => u());
      void unlistenCaptureError.then((u) => u());
    };
  }, [
    refreshHotkeyStatus,
    refreshHistory,
    refreshTemplates,
    refreshSettings,
    refreshUiGlossary,
    checkForUpdate,
  ]);

  const handlePaste = async (text: string, images?: string[]) => {
    const result = await invoke<PasteResult>("paste_prompt", {
      text,
      images: images ?? [],
    });
    if (result.success) {
      void refreshHistory();
    }
    return result;
  };

  const handlePasteImage = () =>
    invoke<ImageActionResult>("paste_clipboard_image");

  const handleCaptureScreenshot = () =>
    invoke<ImageActionResult>("capture_screenshot_image");

  const handleSaveCustomUi = async (
    id: string | null,
    category: string,
    name: string,
    description: string,
    customImageUrl: string | null
  ): Promise<boolean> => {
    setUiGlossaryLoading(true);
    try {
      const store = await invoke<CustomUiGlossaryStore>(
        "upsert_custom_ui_glossary",
        {
          id,
          category,
          name,
          description,
          customImageUrl,
        }
      );
      setCustomUiItems(store.items);
      setUiGlossaryError(store.error_message);
      return !store.error_message;
    } catch (err) {
      setUiGlossaryError(
        err instanceof Error ? err.message : "独自UIの保存に失敗しました。"
      );
      return false;
    } finally {
      setUiGlossaryLoading(false);
    }
  };

  const handleDeleteCustomUi = async (id: string) => {
    setUiGlossaryLoading(true);
    try {
      const store = await invoke<CustomUiGlossaryStore>(
        "delete_custom_ui_glossary",
        { id }
      );
      setCustomUiItems(store.items);
      setUiGlossaryError(store.error_message);
    } finally {
      setUiGlossaryLoading(false);
    }
  };

  const handleHide = () => invoke<void>("hide_launcher");

  const handleDeleteHistoryItem = async (id: string) => {
    setHistoryLoading(true);
    try {
      const store = await invoke<PromptHistoryStore>(
        "delete_prompt_history_item",
        { id }
      );
      setHistoryItems(store.items);
      setHistoryError(store.error_message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleClearHistory = async () => {
    setHistoryLoading(true);
    try {
      const store = await invoke<PromptHistoryStore>("clear_prompt_history");
      setHistoryItems(store.items);
      setHistoryError(store.error_message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSaveTemplate = async (
    id: string | null,
    title: string,
    content: string
  ): Promise<boolean> => {
    setTemplateLoading(true);
    try {
      const store = await invoke<PromptTemplateStore>(
        "upsert_prompt_template",
        { id, title, content }
      );
      setTemplateItems(store.items);
      setTemplateError(store.error_message);
      return !store.error_message;
    } catch (err) {
      setTemplateError(
        err instanceof Error ? err.message : "テンプレート保存に失敗しました。"
      );
      return false;
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    setTemplateLoading(true);
    try {
      const store = await invoke<PromptTemplateStore>(
        "delete_prompt_template",
        { id }
      );
      setTemplateItems(store.items);
      setTemplateError(store.error_message);
    } finally {
      setTemplateLoading(false);
    }
  };

  const handleSaveSettings = async (
    nextSettings: AppSettings
  ): Promise<boolean> => {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      const saved = await invoke<AppSettings>("save_app_settings", {
        settings: nextSettings,
      });
      if (saved.error_message) {
        setSettingsError(saved.error_message);
        return false;
      }
      setAppSettings(saved);
      void refreshHotkeyStatus();
      void refreshHistory();
      return true;
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : "設定の保存に失敗しました。"
      );
      return false;
    } finally {
      setSettingsSaving(false);
    }
  };

  return (
    <LocaleProvider preference={appSettings.language ?? "auto"}>
      <PromptEditor
        onPaste={handlePaste}
        onHide={handleHide}
        hotkeyError={hotkeyError}
        focusTrigger={focusTrigger}
        historyItems={historyItems}
        historyLoading={historyLoading}
        historyError={historyError}
        onOpenHistory={refreshHistory}
        onDeleteHistoryItem={handleDeleteHistoryItem}
        onClearHistory={handleClearHistory}
        templateItems={templateItems}
        templateLoading={templateLoading}
        templateError={templateError}
        onOpenTemplates={refreshTemplates}
        onSaveTemplate={handleSaveTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        appSettings={appSettings}
        settingsSaving={settingsSaving}
        settingsError={settingsError}
        openSettingsTrigger={openSettingsTrigger}
        onOpenSettings={refreshSettings}
        onSaveSettings={handleSaveSettings}
        onPasteImage={handlePasteImage}
        onCaptureScreenshot={handleCaptureScreenshot}
        capturedImageEvent={capturedImageEvent}
        capturedErrorEvent={capturedErrorEvent}
        customUiItems={customUiItems}
        uiGlossaryLoading={uiGlossaryLoading}
        uiGlossaryError={uiGlossaryError}
        onOpenUiGlossary={refreshUiGlossary}
        onSaveCustomUi={handleSaveCustomUi}
        onDeleteCustomUi={handleDeleteCustomUi}
        updateStatus={updateStatus}
        availableUpdateVersion={availableUpdateVersion}
        updateError={updateError}
        onCheckForUpdate={() => checkForUpdate(true)}
        onInstallUpdate={handleInstallUpdate}
        onDismissUpdate={handleDismissUpdate}
      />
    </LocaleProvider>
  );
}

export default App;
