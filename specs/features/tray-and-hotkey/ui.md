---
id: feat-tray-and-hotkey-ui
status: draft
profile: standard
---

# UI Specification: tray-and-hotkey

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Tray Icon | TrayAndHotkeyState.hotkey_registered | Always visible while resident | Opens tray context menu |
| Tray Menu Open | - | Label: "開く" | Shows centered 680x360 Always on Top launcher |
| Tray Menu Quit | - | Label: "終了" | Unregisters hotkey and terminates app |
| Hotkey Error Banner | TrayAndHotkeyState.error_message | Visible only when `hotkey_registered == false` | Displays shortcut conflict notice |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Tray icon active with tooltip `PromptMaker (Ctrl+Shift+Space)`; tray menu exposes "開く" and "終了"; launcher opens centered (680x360, Always on Top) on shortcut press |
| Empty | When opened via tray without a prior target window (`previous_window_handle` is null), launcher opens normally and falls back to clipboard-only notice if pasted without target |
| Loading | During startup initialization, tray icon initializes and global shortcut registration runs asynchronously before accepting hotkeys |
| Error | If `Ctrl+Shift+Space` registration fails (409/OS conflict), `hotkey_registered` is false, tooltip indicates conflict, and launcher displays `error_message` banner while tray "開く" still works |
| Boundary | Rapid repeated `Ctrl+Shift+Space` presses do not spawn duplicate windows; an already-visible launcher is brought to front and focused |
