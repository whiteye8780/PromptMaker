---
id: feat-image-attach
status: draft
profile: standard
---

# Feature: image-attach

## Behavior
```gherkin
Feature: image-attach

  Scenario: Attach image from clipboard via Ctrl+V or toolbar button
    Given the clipboard currently holds an image
    And attached images count is less than 4
    When the user presses "Ctrl+V" in the editor or clicks the paste-image button
    Then the image is converted to a PNG thumbnail and added to the attachment list

  Scenario: Capture screenshot via Windows Snipping overlay while hiding launcher
    Given attached images count is less than 4
    When the user clicks the screenshot capture button
    Then the launcher hides and launches "ms-screenclip:" (full-screen, window, or rectangle)
    When the user completes the capture
    Then PromptMaker detects the new clipboard image, attaches it, and re-shows the launcher

  Scenario: Stage text and up to 4 images on Ctrl+Enter and paste sequentially on Ctrl+Alt+V
    Given the user has entered prompt text and/or attached 1 to 4 images
    When the user confirms with "Ctrl+Enter"
    Then text and images are staged and the launcher hides
    When the user focuses an AI chat input and presses "Ctrl+Alt+V"
    Then PromptMaker pastes text (if non-empty) and each attached image via sequential Ctrl+V
    And restores the original clipboard and clears all staged data

  Scenario: Remove an attached image
    Given 2 images are attached
    When the user clicks the remove button on one thumbnail
    Then only the remaining image stays attached

  @error
  Scenario: Handle empty clipboard, max 4 images limit, or capture launch failure
    Given 4 images are already attached or the clipboard contains no image or ms-screenclip fails
    When the user attempts to attach or capture an image
    Then an inline error message is displayed without losing existing text or images
```

## State Transitions

| Current \ Event | PasteClipboardImage | StartCapture | CaptureCompleted | CaptureCanceled | RemoveImage | LimitExceededOrError |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Empty | HasImages | Capturing | N/A | N/A | N/A | Error |
| HasImages | HasImages (up to 4) | Capturing | N/A | N/A | HasImages / Empty | Error |
| Capturing | Forbidden | N/A | HasImages | Empty / HasImages | Forbidden | Error |
| Error | HasImages | Capturing | N/A | N/A | HasImages / Empty | Error |
