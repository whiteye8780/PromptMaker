---
id: feat-ui-glossary
status: draft
profile: standard
---

# Feature: ui-glossary

## Behavior
```gherkin
Feature: ui-glossary

  Scenario: Browse 160 UI patterns with visual previews, category tabs, and keyword search
    Given PromptMaker has loaded the built-in 160 UI glossary items across 8 categories
    When the user opens the UI用語 picker from ImageAnnotationModal or PromptEditor
    And filters by category "ナビゲーション" or searches "パンくず"
    Then matching UI cards display a visual UI diagram thumbnail, UI name, and short description

  Scenario: Place selected UI name onto annotation canvas
    Given the user opened the UI用語 picker from ImageAnnotationModal
    When the user clicks the "モーダル" card
    Then the picker closes and places an outlined text annotation "モーダル" on the canvas
    And selects it so the user can immediately drag it to the target position

  Scenario: Insert selected UI term into prompt text editor
    Given the user opened the UI用語 picker from PromptEditor
    When the user clicks a UI glossary card
    Then the UI name and short description are inserted at the editor cursor position

  Scenario: Register, edit, and delete custom UI terms persistently
    Given the user clicks "独自UIを登録" in the UI用語 picker
    When the user submits a valid category, UI name, description, and optional reference image
    Then the custom UI term is persisted in ui_glossary.json and appears in the picker

  @error
  Scenario: Handle empty search results, invalid custom input, or storage failure gracefully
    Given no items match the search query or the user submits an empty UI name or storage fails
    Then an appropriate empty message or inline error alert is displayed without losing built-in 160 presets
```

## State Transitions

| Current \ Event | OpenPicker | FilterOrSearch | SelectItem | OpenCustomForm | SaveCustom | StorageOrValidationError |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Closed | Browsing | N/A | N/A | N/A | N/A | Error |
| Browsing | N/A | Browsing / EmptyResult | Closed (PlacedOrInserted) | CustomForm | N/A | Error |
| EmptyResult | N/A | Browsing | N/A | CustomForm | N/A | Error |
| CustomForm | Browsing | N/A | N/A | N/A | Browsing (Saved) | Error |
| Error | Browsing | Browsing | Closed (PlacedOrInserted) | CustomForm | Browsing (Saved) | Error |
