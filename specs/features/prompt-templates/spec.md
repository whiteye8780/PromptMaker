---
id: feat-prompt-templates
status: draft
profile: standard
---

# Feature: prompt-templates

## Behavior
```gherkin
Feature: prompt-templates

  Scenario: Initialize default preset templates on first run
    Given templates.json does not exist yet
    When PromptMaker loads templates
    Then 3 practical preset templates ("コードレビュー", "エラー調査", "文章要約") are created and persisted

  Scenario: Insert template without variables directly at cursor position
    Given a template without "{{...}}" placeholders
    When the user selects that template
    Then the template content is inserted at the editor cursor position
    And the previous editor text is pushed onto the undo stack

  Scenario: Fill variables when template contains {{variable}} placeholders
    Given a template containing "{{language}}" and "{{code}}"
    When the user selects that template
    Then a variable input form prompts for "language" and "code"
    When the user submits the values
    Then the expanded text is inserted at the editor cursor position

  Scenario: Create, edit, and delete templates persistently
    Given the template panel is open
    When the user creates, updates, or deletes a template with valid title and content
    Then templates.json is updated and persisted across restarts

  @error
  Scenario: Reject invalid template input or storage/overflow error gracefully
    Given the user submits an empty title or content, or insertion would exceed 100,000 chars, or templates.json fails to read/write
    When the operation runs
    Then an inline error message is displayed without losing the user's current draft
```

## State Transitions

| Current \ Event | OpenPanel | ClosePanel | StartCreateOrEdit | SelectWithVars | SelectNoVars | SaveOrApply | ValidationOrStorageError |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Closed | List | N/A | N/A | N/A | N/A | N/A | Error |
| List | N/A | Closed | EditForm | VarFillForm | Closed (Inserted) | List | Error |
| EditForm | N/A | List | N/A | N/A | N/A | List (Saved) | Error |
| VarFillForm | N/A | List | N/A | N/A | N/A | Closed (Inserted) | Error |
| Error | List | Closed | EditForm | VarFillForm | Closed (Inserted) | List | Error |
