---
id: feat-app-settings
status: draft
profile: standard
---

# Feature: app-settings

## Behavior
```gherkin
Feature: app-settings

  Scenario: Open settings from tray menu or editor header gear icon
    Given PromptMaker is running
    When the user clicks "設定" in the tray menu or the gear icon in the editor header
    Then the launcher displays the settings panel with current saved values

  Scenario: Update shortcuts, history limit, and Windows auto-start dynamically
    Given the settings panel is open
    When the user captures a new summon shortcut "Ctrl+Alt+P" and paste shortcut "Ctrl+Shift+Y"
    And sets history_max_items to 50 and auto_start to true
    And clicks "保存"
    Then PromptMaker re-registers global shortcuts without restarting
    And persists settings to settings.json and updates history max_items to 50
    And updates the Windows HKCU Run registry entry

  Scenario: Reset settings to defaults
    Given the user modified settings in the panel
    When the user clicks "初期値に戻す"
    Then fields reset to "Ctrl+Shift+Space", "Ctrl+Alt+V", 20, and false

  @error
  Scenario: Reject invalid shortcuts, out-of-range limits, or OS registration failure
    Given the user sets identical summon and paste shortcuts or history_max_items outside 1..500
    Or OS shortcut re-registration fails
    When the user clicks "保存"
    Then an inline error message is displayed
    And the settings panel stays open without losing form inputs
```

## State Transitions

| Current \ Event | OpenSettings | CloseSettings | EditField | ResetDefaults | SaveSettings | SaveSucceeded | SaveFailed |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Closed | Editing | N/A | N/A | N/A | N/A | N/A | Error |
| Editing | N/A | Closed | Editing | Editing (Defaults) | Saving | N/A | Error |
| Saving | N/A | Forbidden | Forbidden | Forbidden | N/A | Closed (Applied) | Error |
| Error | Editing | Closed | Editing | Editing (Defaults) | Saving | N/A | Error |
