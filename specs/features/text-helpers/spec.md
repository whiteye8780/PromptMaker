---
id: feat-text-helpers
status: draft
profile: standard
---

# Feature: text-helpers

## Behavior
```gherkin
Feature: text-helpers

  Scenario: Toggle code block, quote, or bullet list on selected text or entire text
    Given the prompt editor contains "line1\nline2"
    When the user triggers Code Block ("Ctrl+Shift+K" or icon button) with no selection
    Then the editor text becomes "```\nline1\nline2\n```"
    When the user triggers Code Block again on the wrapped text
    Then the code block fences are removed and text returns to "line1\nline2"

  Scenario: Format and toggle only selected range when selection exists
    Given the prompt editor contains "hello world" with "world" selected
    When the user triggers Quote ("Ctrl+Shift+Q" or icon button)
    Then only "world" is formatted to "> world"
    When the user triggers Quote again on "> world"
    Then the "> " prefix is removed

  Scenario: Undo and Redo via icon buttons or Ctrl+Z / Ctrl+Y
    Given the user edited or formatted text in the editor
    When the user clicks Undo or presses "Ctrl+Z"
    Then the editor restores the previous text and enables Redo
    When the user clicks Redo or presses "Ctrl+Y"
    Then the editor re-applies the undone text

  @error
  Scenario: Reject formatting that would exceed 100,000 characters
    Given the editor text is near 100,000 characters
    When applying a format wrapper would exceed 100,000 characters
    Then the text remains unchanged
    And an error message is displayed
```

## State Transitions

| Current \ Event | ToggleFormat | Undo | Redo | ClearHistory | FormatOverflow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| EmptyStack | HasUndo | N/A | N/A | EmptyStack | Error |
| HasUndo | HasUndo | HasBoth / EmptyStack | N/A | EmptyStack | Error |
| HasBoth | HasUndo | HasBoth / HasRedo | HasBoth / HasUndo | EmptyStack | Error |
| HasRedo | HasUndo | N/A | HasBoth / HasUndo | EmptyStack | Error |
| Error | HasUndo | HasBoth / EmptyStack | HasBoth / HasUndo | EmptyStack | Error |
