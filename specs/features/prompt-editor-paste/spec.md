---
id: feat-prompt-editor-paste
status: draft
profile: standard
---

# Feature: prompt-editor-paste

## Behavior
```gherkin
Feature: prompt-editor-paste

  Scenario: Insert newline safely with Enter without submitting
    Given the launcher window is visible and the prompt editor is focused
    When the user types "Hello" and presses "Enter" and types "World"
    Then the editor text contains "Hello\nWorld"
    And the launcher remains visible without pasting

  Scenario: Confirm prompt and auto-paste into previous window with clipboard restore
    Given the launcher window is visible with valid non-empty prompt text
    And a valid previous_window_handle was captured
    And the user previously had "original-clip" in the clipboard
    When the user presses "Ctrl+Enter" or clicks "入力確定"
    Then the launcher hides and restores focus to previous_window_handle
    And the prompt text is pasted via Ctrl+V
    And the original clipboard content "original-clip" is restored
    And the editor draft text is cleared

  Scenario: Cancel with Esc preserves draft text
    Given the user has typed "draft prompt" in the editor
    When the user presses "Esc" or clicks "キャンセル"
    Then the launcher hides without pasting
    And reopening the launcher still displays "draft prompt"

  Scenario: Clear draft text explicitly
    Given the user has typed "draft prompt" in the editor
    When the user clicks "クリア"
    Then the editor text becomes empty

  @error
  Scenario: Handle auto-paste failure gracefully while preserving text and clipboard
    Given the launcher window is visible with valid prompt text
    And restoring focus to previous_window_handle or sending Ctrl+V fails
    When the user triggers confirmation
    Then the prompt text remains copied in the clipboard
    And the launcher stays visible with the draft text preserved
    And an error message "自動貼り付けに失敗しました。クリップボードにコピー済みです（手動で Ctrl+V してください）" is displayed
```

## State Transitions

| Current \ Event | EditText | ConfirmPaste | CancelEsc | ClearDraft | PasteSucceeded | PasteFailed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Idle | Idle | Pasting | Hidden (KeepDraft) | Idle (Empty) | N/A | N/A |
| Pasting | Forbidden | N/A | Forbidden | Forbidden | Hidden (Cleared) | Error |
| Error | Idle | Pasting | Hidden (KeepDraft) | Idle (Empty) | N/A | N/A |
