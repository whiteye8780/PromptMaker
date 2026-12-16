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
| Tray Menu Quit | - | Label: "終了" | Unregisters hotkeys and terminates app |
| Hotkey Error Banner | TrayAndHotkeyState.error_message | Visible only when `hotkey_registered == false` or `paste_hotkey_registered == false` | Displays shortcut conflict notice |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Tray icon active with tooltip `PromptMaker (開く: Ctrl+Shift+Space / 貼付: Ctrl+Alt+V)`; tray menu exposes "開く" and "終了"; launcher opens centered (680x360, Always on Top) |
| Empty | Pressing `Ctrl+Alt+V` when no prompt is staged does nothing and leaves current focus/clipboard untouched |
| Loading | During startup initialization, tray icon initializes and global shortcuts (`Ctrl+Shift+Space`, `Ctrl+Alt+V`) register asynchronously |
| Error | If shortcut registration fails (409/OS conflict), the corresponding flag is false and launcher displays `error_message` banner while tray "開く" still works |
| Boundary | Rapid repeated `Ctrl+Shift+Space` presses do not spawn duplicate windows; an already-visible launcher is brought to front and focused |
