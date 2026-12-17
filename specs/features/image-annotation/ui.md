---
id: feat-image-annotation-ui
status: draft
profile: standard
---

# UI Specification: image-annotation

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Tool Selector Buttons | AnnotationEditorState.active_tool | Tools: `選択`, `直線`, `矢印`, `枠線`, `テキスト`, `モザイク`, `UI用語スタンプ` | Switches active tool or inserts visual UI stamp |
| Color Picker Swatches | AnnotationEditorState.color | Preset high-contrast colors (red, yellow, blue, green, black, white) | Sets stroke/text color |
| Stroke Width Selector | AnnotationEditorState.stroke_width | `2px`, `4px`, `8px` | Sets stroke width / font size scale |
| Undo Button | AnnotationEditorState.shapes | Disabled when `shapes.length == 0` | Removes last drawn shape |
| Annotation Canvas | AnnotationEditorState.image_id | Scales image cleanly to fit `920x620` viewport while exporting at original pixel resolution; `Ctrl` snaps line/arrow to 0/45/90 deg; click opens inline multiline textbox for `text` tool | Captures pointer drag or inline multiline text placement |
| Cancel Button | - | Label: "キャンセル (Esc)" | Discards edits and restores `680x360` |
| Apply Button | - | Label: "適用" | Exports composited PNG, updates attachment, restores `680x360` |
| Annotation Error Banner | AnnotationEditorState.error_message | Visible on image load or export failure | Displays inline error alert |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Expanded `920x620` editor shows top ShareX-style toolbar (tools, colors, stroke widths, Undo) and centered interactive canvas with Cancel/Apply actions |
| Empty | Newly opened image has `shapes == []`; Undo button is disabled until at least one annotation is drawn |
| Loading | While loading base image onto canvas or exporting composited PNG, Apply/Cancel buttons are briefly disabled |
| Error | If base image fails to load/decode or canvas export fails, displays inline error alert and keeps Cancel accessible to return safely |
| Boundary | Exports at original image pixel dimensions regardless of viewport zoom; clamps drag coordinates strictly within canvas bounds and ignores zero-size drags |
