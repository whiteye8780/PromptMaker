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

  Scenario: Draw line, arrow (with Ctrl 45-deg snap), rectangle, mosaic, and outlined multiline text with Undo
    Given the annotation editor is open
    When the user selects "line" or "arrow" and drags while holding "Ctrl"
    Then the endpoint snaps to horizontal, vertical, or 45-degree angles
    When the user selects "text" and clicks on the canvas
    Then a multiline text box appears directly at the clicked canvas position
    And pressing "Enter" inserts a newline while "Ctrl+Enter" commits outlined (white-bordered) multiline text
    When the user clicks "戻る" or presses "Ctrl+Z"
    Then the most recent annotation is removed

  Scenario: Apply annotated image and restore launcher window size
    Given the user has drawn annotations on the canvas
    When the user clicks "適用"
    Then the canvas composites the base image and annotations into a PNG data URL
    And updates the attached image thumbnail
    And restores the launcher window to 680x360

  Scenario: Select, move, resize, edit color/stroke/text, and delete any annotation with full Undo
    Given the annotation editor contains drawn annotations
    When the user switches to the "select" tool and clicks an annotation
    Then selection handles appear around that annotation
    When the user drags the annotation or its resize handles, edits text via double-click, changes color/stroke, or presses Delete
    Then the annotation updates or is removed accordingly
    When the user clicks "戻る" or presses "Ctrl+Z"
    Then every move, resize, edit, or delete step can be undone cleanly

  Scenario: Place selected UI glossary stamp (image + UI name) onto canvas and edit it
    Given the user opens the UI用語 picker from ImageAnnotationModal
    When the user selects a UI term
    Then a UI stamp object containing both the visual UI diagram image and the UI name is placed on the canvas
    And the user can move, resize with corner handles, delete, or undo the stamp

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
