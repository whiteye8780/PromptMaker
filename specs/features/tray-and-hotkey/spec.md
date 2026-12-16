---
id: feat-tray-and-hotkey
status: draft
profile: standard
---

# Feature: tray-and-hotkey

## Behavior
```gherkin
Feature: tray-and-hotkey

  Scenario: Start resident in system tray and register summon and paste hotkeys
    Given the user launches PromptMaker on Windows
    When initialization completes
    Then the app resides in the system tray with menu items "開く" and "終了"
    And the launcher window remains hidden
    And the global shortcut "Ctrl+Shift+Space" and paste shortcut "Ctrl+Alt+V" are registered

  Scenario: Summon launcher window via global shortcut
    Given PromptMaker is resident in the system tray
    When the user presses "Ctrl+Shift+Space"
    Then the 680x360 Always on Top launcher window appears centered on screen

  Scenario: Trigger dedicated paste via Ctrl+Alt+V
    Given a confirmed prompt is staged in PromptMaker
    And the user focuses a target input field in any window
    When the user presses "Ctrl+Alt+V"
    Then PromptMaker pastes the staged prompt into the currently focused field and clears the staged buffer

  Scenario: Open launcher window from tray menu and quit
    Given PromptMaker is resident in the system tray
    When the user clicks "開く" in the tray menu
    Then the launcher window appears centered on screen
    When the user clicks "終了" in the tray menu
    Then all global shortcuts are unregistered and the application exits

  @error
  Scenario: Handle global shortcut registration conflict
    Given another application already holds "Ctrl+Shift+Space" or "Ctrl+Alt+V"
    When PromptMaker starts up
    Then the conflicting shortcut flag is false and an error_message is recorded
    And the tray menu "開く" remains functional
```

## State Transitions

| Current \ Event | SummonHotkey | TrayOpen | Hide | Quit |
| :--- | :--- | :--- | :--- | :--- |
| Hidden | Visible | Visible | N/A | Terminated |
| Visible | Visible (Refocus) | Visible (Refocus) | Hidden | Terminated |
| Terminated | Forbidden | Forbidden | Forbidden | N/A |
