---
id: feat-prompt-history
status: draft
profile: standard
---

# Feature: prompt-history

## Behavior
```gherkin
Feature: prompt-history

  Scenario: Record confirmed prompt into persistent history
    Given PromptMaker has max_items set to 20
    When the user confirms a valid prompt "Summarize this code"
    Then the prompt is saved at the top of the local history store
    And the history persists across application restarts

  Scenario: Open history panel and load an item into the editor
    Given the history store contains saved prompts
    When the user clicks "履歴" in the editor header
    And selects a history item
    Then the history panel closes
    And the selected prompt text is loaded into the editor for editing

  Scenario: Evict oldest items when exceeding configurable max_items
    Given the history store already holds max_items entries
    When the user confirms a new prompt
    Then the new prompt is placed first and the oldest entry is evicted so total count stays within max_items

  Scenario: Delete an item or clear all history
    Given the history panel is open with saved entries
    When the user deletes a single entry or clicks "履歴を全消去"
    Then the local history store is updated accordingly

  @error
  Scenario: Handle corrupted or unwritable history storage gracefully
    Given the local history file is corrupted or cannot be written
    When PromptMaker loads or saves history
    Then an error_message is surfaced in the history panel
    And the core prompt editor and Ctrl+Alt+V paste remain unaffected
```

## State Transitions

| Current \ Event | OpenPanel | ClosePanel | LoadHistory | SelectItem | DeleteOrClear | StorageFailed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Closed | Open | N/A | Loading | N/A | N/A | Error |
| Loading | N/A | Closed | N/A | N/A | N/A | Error |
| Open | N/A | Closed | Loading | Closed (LoadedToEditor) | Open (Updated) | Error |
| Error | Open | Closed | Loading | Closed (LoadedToEditor) | Open (Updated) | N/A |
