---
id: feat-text-helpers-ui
status: draft
profile: standard
---

# UI Specification: text-helpers

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Code Block Icon Button | - | Header compact icon (`</>`), tooltip `"コードブロック (Ctrl+Shift+K)"`; disabled when empty or pasting | Toggles fenced code block on selection or full text |
| Quote Icon Button | - | Header compact icon (`>`), tooltip `"引用 (Ctrl+Shift+Q)"`; disabled when empty or pasting | Toggles `> ` line prefix on selection or full text |
| Bullet List Icon Button | - | Header compact icon (`•`), tooltip `"箇条書き (Ctrl+Shift+L)"`; disabled when empty or pasting | Toggles `- ` line prefix on non-empty lines |
| Undo Icon Button | EditorHistoryState.can_undo | Header compact icon (`↶`), tooltip `"戻る (Ctrl+Z)"`; disabled when `!can_undo` or pasting | Restores previous editor text |
| Redo Icon Button | EditorHistoryState.can_redo | Header compact icon (`↷`), tooltip `"先へ (Ctrl+Y)"`; disabled when `!can_redo` or pasting | Re-applies undone editor text |
| Format Error Banner | EditorHistoryState.error_message | Visible only when formatting would exceed 100,000 chars | Displays max-length warning |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Header integrates compact icon buttons (`</>`, `>`, `•`, `↶`, `↷`) with tooltips beside `履歴` button, preserving full textarea height; format buttons toggle formatting on selection or full text |
| Empty | When textarea is empty/whitespace-only, format icon buttons are disabled; `戻る` remains enabled if an undo entry exists (e.g. after clicking `クリア`) |
| Loading | While `status == pasting`, all format and Undo/Redo icon buttons are disabled |
| Error | If formatting would push length past 100,000 chars, text is preserved unchanged and `error_message` alert is shown |
| Boundary | Undo/Redo stacks keep up to 50 steps; toggling off on already-formatted multi-line blocks cleanly strips fences/prefixes without corrupting selection |
