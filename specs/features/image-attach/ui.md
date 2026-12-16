---
id: feat-image-attach-ui
status: draft
profile: standard
---

# UI Specification: image-attach

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Paste Image Icon Button | - | Header icon, tooltip `"クリップボード画像を添付"`; disabled when `images.length >= 4` or pasting/capturing | Reads image from OS clipboard and appends to `images` |
| Capture Screenshot Icon Button | ImageAttachmentState.capturing | Header icon, tooltip `"スクリーンショット撮影"`; disabled when `images.length >= 4` or pasting/capturing | Hides launcher, opens `ms-screenclip:`, captures new image, re-shows launcher |
| Image Thumbnail Strip | ImageAttachmentState.images | Visible only when `images.length > 0`; displays up to 4 thumbnails (`48x48`) with resolution badge | Lists attached images |
| Remove Image Button | - | Small `×` button on each thumbnail | Removes that image from `images` |
| Image Error Banner | ImageAttachmentState.error_message | Visible when clipboard has no image, >4 images, or capture fails | Displays inline error alert |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Attached thumbnails (1–4) appear in a compact horizontal strip below the textarea with `×` remove buttons; `入力確定 (Ctrl+Enter)` is enabled when text or >=1 image exists |
| Empty | When 0 images are attached, the thumbnail strip is hidden so textarea keeps maximum height |
| Loading | While capturing screenshot (`capturing == true`), launcher is hidden during OS snipping and re-shows upon completion or cancel |
| Error | If clipboard has no image, >4 images are attempted, or `ms-screenclip:` fails to launch, displays inline error banner while preserving current text and attachments |
| Boundary | Enforces max 4 attached images; disables image attach/capture buttons once 4 images are attached |
