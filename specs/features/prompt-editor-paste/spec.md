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
    And the launcher remains visible without staging or pasting

  Scenario: Confirm prompt stages text for dedicated paste and hides launcher
    Given the launcher window is visible with valid non-empty prompt text
    When the user presses "Ctrl+Enter" or clicks "入力確定 (Ctrl+Enter)"
    Then the prompt text is stored in the staged paste buffer
    And the editor draft text is cleared
    And the launcher hides without immediately sending Ctrl+V

  Scenario: Paste staged prompt once via Ctrl+Alt+V into currently focused input
    Given a staged prompt "Hello\nWorld" is waiting
    And the user has switched windows and focused a target AI input field
    And the user previously had "original-clip" in the clipboard
    When the user presses "Ctrl+Alt+V"
    Then the staged prompt is pasted via Ctrl+V into the currently focused field
    And the original clipboard content "original-clip" is restored
    And the staged paste buffer is cleared after one paste

  Scenario: Cancel with Esc preserves draft text
    Given the user has typed "draft prompt" in the editor
    When the user presses "Esc" or clicks "キャンセル"
    Then the launcher hides without staging or pasting
    And reopening the launcher still displays "draft prompt"

  Scenario: Clear draft text explicitly
    Given the user has typed "draft prompt" in the editor
    When the user clicks "クリア"
    Then the editor text becomes empty

  @error
  Scenario: Handle staging or paste failure gracefully
    Given the launcher window is visible with valid prompt text
    When staging fails or sending Ctrl+V via Ctrl+Alt+V fails
    Then the prompt text remains copied in the clipboard when available
    And an error message is shown when the launcher is displayed
```

## State Transitions

| Current \ Event | EditText | StagePrompt | CancelEsc | ClearDraft | StageSucceeded | StageFailed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Idle | Idle | Pasting | Hidden (KeepDraft) | Idle (Empty) | N/A | N/A |
| Pasting | Forbidden | N/A | Forbidden | Forbidden | Hidden (Cleared) | Error |
| Error | Idle | Pasting | Hidden (KeepDraft) | Idle (Empty) | N/A | N/A |
