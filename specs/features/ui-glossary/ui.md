---
id: feat-ui-glossary-ui
status: draft
profile: standard
---

# UI Specification: ui-glossary

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| UI Picker Trigger Button | - | Toolbar button `"UI用語"` in both ImageAnnotationModal and PromptEditor | Opens visual UI glossary picker |
| Search Input | - | Placeholder `"UI名・特徴で検索..."` | Filters displayed UI cards in real time |
| Category Filter Tabs | UiGlossaryItem.category | `すべて` + 8 categories (`レイアウト`, `ナビゲーション`, `カード`, `ボタン`, `フォーム`, `状態表示`, `マイクロインタラクション`, `スペーシング`) | Filters items by category |
| Visual UI Card | UiGlossaryItem.name | Displays visual UI wireframe SVG (or `custom_image_url`), `name`, and `description` | Places UI name on canvas or inserts into prompt editor |
| Register Custom UI Button | - | Label: "独自UI登録"; disabled while saving | Opens custom UI term registration form |
| Custom UI Form Fields | UiGlossaryItem.name | Name required (1–60 chars), description optional (max 200 chars), optional reference image | Saves custom UI item to `ui_glossary.json` |
| Glossary Error Banner | UiGlossaryStore.error_message | Visible on validation, overflow, or storage error | Displays inline error alert |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Grid of visual UI cards showing wireframe/image preview, UI name, and short description; clicking a card places the UI name on the annotation canvas or inserts into the editor |
| Empty | When search/filter yields 0 items, displays `"該当するUIが見つかりません"` with a button to clear search or register a custom UI |
| Loading | While loading or saving custom UI terms in `ui_glossary.json`, disables Save and Delete buttons |
| Error | If custom UI name is empty/too long, prompt exceeds 100,000 chars, or storage fails, shows inline error banner while keeping built-in 160 UI items available |
| Boundary | Supports all 160 built-in items plus custom entries; enforces name max 60 chars and description max 200 chars |
