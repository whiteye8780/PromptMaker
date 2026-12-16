---
id: feat-image-annotation
status: draft
profile: standard
---

# Feature: image-annotation

## Behavior
```gherkin
Feature: image-annotation

  Scenario: Open annotation editor by clicking an attached thumbnail and expand window
    Given 1 or more images are attached in PromptEditor
    When the user clicks an image thumbnail
    Then the launcher window temporarily expands to 920x620 and centers on screen
    And the annotation editor displays the image on a canvas

  Scenario: Draw line, arrow, rectangle, mosaic, and text annotations with Undo
    Given the annotation editor is open
    When the user selects a tool ("line", "arrow", "rect", "mosaic", or "text") with color and stroke width
    And draws on the canvas
    Then the shape is added to the shapes stack
    When the user clicks "戻る" or presses "Ctrl+Z"
    Then the most recent annotation is removed

  Scenario: Apply annotated image and restore launcher window size
    Given the user has drawn annotations on the canvas
    When the user clicks "適用"
    Then the canvas composites the base image and annotations into a PNG data URL
    And updates the attached image thumbnail
    And restores the launcher window to 680x360

  Scenario: Cancel annotation without altering the original image
    Given the annotation editor is open
    When the user clicks "キャンセル (Esc)" or presses "Esc"
    Then the original attached image remains unchanged
    And the launcher window restores to 680x360

  @error
  Scenario: Handle image load failure or empty text annotation gracefully
    Given the user submits empty text for a text annotation or image decoding fails
    Then an inline error message is displayed without crashing or losing existing annotations
```

## State Transitions

| Current \ Event | OpenEditor | DrawShape | UndoShape | ApplyChanges | CancelEsc | ImageOrExportError |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Closed | Editing (920x620) | N/A | N/A | N/A | N/A | Error |
| Editing | N/A | Editing (HasShapes) | Editing | Closed (680x360, Updated) | Closed (680x360, Unchanged) | Error |
| Error | Editing | Editing | Editing | Closed (680x360, Updated) | Closed (680x360, Unchanged) | Error |
