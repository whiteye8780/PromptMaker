---
id: feat-prompt-templates-ui
status: draft
profile: standard
---

# UI Specification: prompt-templates

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Template Toggle Button | PromptTemplateStore.items | Header button; label "テンプレート"; disabled while pasting | Opens template overlay panel |
| Template List Row | PromptTemplate.title | Shows title, variable badges if any, edit & delete buttons | Inserts immediately if no vars, or opens variable fill form |
| New Template Button | - | Label: "新規作成"; disabled while loading | Opens create/edit form |
| Template Title Input | PromptTemplate.title | Required, 1–80 chars | Updates draft title |
| Template Content Input | PromptTemplate.content | Required, 1–20,000 chars; supports `{{変数名}}` | Updates draft content |
| Variable Fill Inputs | - | One input/textarea per unique `{{変数名}}` in template | Captures values to expand placeholders |
| Template Error Banner | PromptTemplateStore.error_message | Visible on validation, overflow, or storage errors | Displays inline error alert |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Lists saved templates with title, preview, variable count, and Edit/Delete actions; selecting a template inserts directly or opens the variable fill form |
| Empty | When all templates have been deleted (`items` is empty), displays `"テンプレートはありません"` and offers "新規作成" button |
| Loading | While reading or saving `templates.json`, disables Save/Delete/Create buttons to prevent concurrent writes |
| Error | When title/content validation fails, insertion exceeds 100,000 chars, or file read/write fails, displays inline error banner while preserving form/editor input |
| Boundary | Enforces title max 80 chars and content max 20,000 chars; deduplicates repeated `{{var}}` placeholders in the fill form while replacing all occurrences |
