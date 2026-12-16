---
id: feat-tray-and-hotkey
status: draft
profile: standard
---

# Feature: tray-and-hotkey

## Behavior
```gherkin
Feature: tray-and-hotkey

  Scenario: Start resident in system tray without showing launcher
    Given the user launches PromptMaker on Windows
    When initialization completes
    Then the app resides in the system tray with menu items "開く" and "終了"
    And the launcher window remains hidden
    And the global shortcut "Ctrl+Shift+Space" is registered

  Scenario: Summon launcher window via global shortcut
    Given PromptMaker is resident in the system tray
    And another application window is currently focused
    When the user presses "Ctrl+Shift+Space"
    Then PromptMaker captures the previous foreground window handle
    And the 680x360 Always on Top launcher window appears centered on screen

  Scenario: Open launcher window from tray menu and quit
    Given PromptMaker is resident in the system tray
    When the user clicks "開く" in the tray menu
    Then the launcher window appears centered on screen
    When the user clicks "終了" in the tray menu
    Then the global shortcut is unregistered and the application exits

  @error
  Scenario: Handle global shortcut registration conflict
    Given another application already holds "Ctrl+Shift+Space"
    When PromptMaker starts up
    Then hotkey_registered is false and an error_message is recorded
    And the tray menu "開く" remains functional
```

## State Transitions

| Current \ Event | SummonHotkey | TrayOpen | Hide | Quit |
| :--- | :--- | :--- | :--- | :--- |
| Hidden | Visible | Visible | N/A | Terminated |
| Visible | Visible (Refocus) | Visible (Refocus) | Hidden | Terminated |
| Terminated | Forbidden | Forbidden | Forbidden | N/A |
