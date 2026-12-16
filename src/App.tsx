import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { PasteResult, PromptEditor } from "@/features/prompt-editor/PromptEditor";

interface TrayAndHotkeyState {
  shortcut: string;
  is_window_visible: boolean;
  previous_window_handle: number | null;
  hotkey_registered: boolean;
  error_message: string | null;
}

export function App() {
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  useEffect(() => {
    invoke<TrayAndHotkeyState>("get_hotkey_status")
      .then((state) => {
        if (!state.hotkey_registered && state.error_message) {
          setHotkeyError(state.error_message);
        }
      })
      .catch(() => {
        // Ignore outside Tauri runtime (e.g. browser preview)
      });

    const unlistenPromise = listen("launcher-shown", () => {
      setFocusTrigger((prev) => prev + 1);
    });

    return () => {
      void unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  const handlePaste = (text: string) =>
    invoke<PasteResult>("paste_prompt", { text });

  const handleHide = () => invoke<void>("hide_launcher");

  return (
    <PromptEditor
      onPaste={handlePaste}
      onHide={handleHide}
      hotkeyError={hotkeyError}
      focusTrigger={focusTrigger}
    />
  );
}

export default App;
