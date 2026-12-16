---
id: feat-app-settings-ui
status: draft
profile: standard
---

# UI Specification: app-settings

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Settings Gear Icon Button | - | Header icon (`⚙`), tooltip `"設定"`; disabled while pasting | Opens settings overlay panel |
| Tray Menu Settings | - | Label: "設定" | Shows launcher and opens settings panel |
| Summon Shortcut Capture | AppSettings.summon_shortcut | Requires modifier (`Ctrl`/`Alt`/`Shift`) + key; must differ from `paste_shortcut` | Captures key combination on keydown |
| Paste Shortcut Capture | AppSettings.paste_shortcut | Requires modifier (`Ctrl`/`Alt`/`Shift`) + key; must differ from `summon_shortcut` | Captures key combination on keydown |
| History Max Items Input | AppSettings.history_max_items | Integer `1–500` (default `20`) | Updates history retention limit |
| Auto Start Checkbox | AppSettings.auto_start | Boolean toggle (`Windows起動時に自動起動`) | Enables/disables HKCU Run entry |
| Reset Defaults Button | - | Label: "初期値に戻す"; disabled while saving | Resets draft fields to defaults |
| Save Settings Button | - | Label: "保存"; disabled while saving | Validates, saves, and applies settings |
| Settings Error Banner | AppSettings.error_message | Visible on validation, hotkey conflict, or storage/registry error | Displays inline error alert |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Displays current shortcuts, `history_max_items` (`20`), and `auto_start` toggle; clicking a capture field prompts `"キーを押してください..."` and records the pressed combo |
| Empty | When `settings.json` does not exist yet, initializes cleanly with defaults (`Ctrl+Shift+Space`, `Ctrl+Alt+V`, `20`, `false`) |
| Loading | While saving settings and re-registering global shortcuts, disables Save, Reset, and Cancel buttons |
| Error | If shortcuts collide, lack modifiers, `history_max_items` is outside `1–500`, or OS registration/registry fails, displays inline error alert and keeps form open |
| Boundary | Enforces `history_max_items` strictly within `1..500`; rejects modifier-only presses (`Ctrl` alone) in shortcut capture |
