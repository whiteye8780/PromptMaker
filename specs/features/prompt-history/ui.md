---
id: feat-prompt-history-ui
status: draft
profile: standard
---

# UI Specification: prompt-history

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| History Toggle Button | PromptHistoryStore.items | Header button; label "履歴 ({count})"; `Esc` closes panel when open | Toggles history overlay panel |
| History Item Row | PromptHistoryItem.preview | Single/two-line truncated preview + timestamp | Loads `PromptHistoryItem.text` into editor and closes panel |
| Delete Item Button | - | Per-row icon/button; disabled while loading | Removes single item from history |
| Clear History Button | - | Label: "全消去"; disabled when `items` is empty or loading | Clears all saved history items |
| History Error Banner | PromptHistoryStore.error_message | Visible only when storage read/write fails | Displays storage error notice |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | History overlay lists saved entries newest-first with preview text and timestamp; clicking an entry loads it into the editor and focuses the textarea |
| Empty | When `items` is empty, displays `"履歴はまだありません"` message and disables "全消去" button |
| Loading | While reading or updating the local history store, disables delete/clear actions until operation completes |
| Error | When local history file read/write fails, displays inline error alert inside the history panel without blocking core prompt editing |
| Boundary | Enforces configurable `max_items` (default 20, range 1–500) by evicting oldest items; long multi-line prompts are truncated cleanly in the list preview |
