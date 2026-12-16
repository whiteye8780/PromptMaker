---
id: feat-prompt-editor-paste-ui
status: draft
profile: standard
---

# UI Specification: prompt-editor-paste

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Prompt Textarea | PromptDraft.text | Multi-line (`Enter` inserts newline), max 100,000 chars, auto-focused on show | Updates `PromptDraft.text` and `char_count` |
| Character Counter | PromptDraft.char_count | Displays `{char_count} / 100,000`; highlighted red when `> 100,000` | Read-only status display |
| Clear Button | - | Label: "クリア"; disabled when `text` is empty or `status == pasting` | Clears `PromptDraft.text` to `""` |
| Cancel Button | - | Label: "キャンセル (Esc)"; disabled when `status == pasting` | Hides window while preserving `PromptDraft.text` |
| Confirm Button | PromptDraft.status | Label: "入力確定 (Ctrl+Enter)"; disabled when `text.trim()` is empty, `char_count > 100000`, or `status == pasting` | Triggers `PasteRequest` |
| Error Alert | PromptDraft.error_message | Visible only when `status == error` | Displays manual `Ctrl+V` fallback notice |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Textarea focused with `1 <= text.trim().length <= 100000`; footer shows `{char_count} / 100,000`; "クリア", "キャンセル (Esc)", and "入力確定 (Ctrl+Enter)" buttons are all enabled |
| Empty | Textarea is empty (`""`) or whitespace-only; placeholder guides `Enterで改行 / Ctrl+Enterで確定`; "入力確定" is disabled (and "クリア" is disabled when `text == ""`) |
| Loading | `status == pasting` during focus restoration and `Ctrl+V` synthesis; textarea is read-only and all footer buttons are disabled with loading indicator on "入力確定" |
| Error | `status == error` when auto-paste or focus restoration fails; launcher remains visible with draft preserved, prompt stays in clipboard, and error alert instructs manual `Ctrl+V` |
| Boundary | When `char_count > 100000`, character counter turns destructive/warning color, boundary warning message appears, and "入力確定" (`Ctrl+Enter`) is disabled until length is within `100,000` |
