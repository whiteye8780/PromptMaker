import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { PasteResult, PromptEditor } from "@/features/prompt-editor/PromptEditor";
import { PromptHistoryItem } from "@/features/prompt-history/HistoryPanel";
import { PromptTemplate } from "@/features/prompt-templates/TemplatePanel";

interface TrayAndHotkeyState {
  shortcut: string;
  paste_shortcut: string;
  is_window_visible: boolean;
  hotkey_registered: boolean;
  paste_hotkey_registered: boolean;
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

export function App() {
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [historyItems, setHistoryItems] = useState<PromptHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [templateItems, setTemplateItems] = useState<PromptTemplate[]>([]);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const store = await invoke<PromptHistoryStore>("get_prompt_history");
      setHistoryItems(store.items);
      setHistoryError(store.error_message);
    } catch {
      // Ignore outside Tauri runtime (e.g. browser preview)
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

  useEffect(() => {
    invoke<TrayAndHotkeyState>("get_hotkey_status")
      .then((state) => {
        if (
          (!state.hotkey_registered || !state.paste_hotkey_registered) &&
          state.error_message
        ) {
          setHotkeyError(state.error_message);
        }
      })
      .catch(() => {
        // Ignore outside Tauri runtime
      });

    void refreshHistory();
    void refreshTemplates();

    const unlistenPromise = listen("launcher-shown", () => {
      setFocusTrigger((prev) => prev + 1);
      void refreshHistory();
    });

    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, [refreshHistory, refreshTemplates]);

  const handlePaste = async (text: string) => {
    const result = await invoke<PasteResult>("paste_prompt", { text });
    if (result.success) {
      void refreshHistory();
    }
    return result;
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

  return (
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
    />
  );
}

export default App;
