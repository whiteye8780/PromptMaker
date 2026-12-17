---
id: feat-i18n
status: draft
profile: standard
---

# Feature: i18n

## Behavior
```gherkin
Feature: i18n

  Scenario: Auto-detect OS language on first run when preference is "auto"
    Given AppSettings.language is "auto"
    When the OS locale starts with "ja", "zh", or "en"
    Then PromptMaker resolves the active locale to "ja", "zh", or "en" respectively
    And renders all UI panels, tooltips, and 160 UI glossary terms in that locale

  Scenario: Switch language manually in Settings and update tray menu immediately
    Given the Settings panel is open
    When the user selects "English" or "简体中文" and clicks Save
    Then AppSettings.language is persisted to settings.json
    And all frontend views, UI glossary items, and system tray menu items update immediately without restart

  Scenario: Insert localized UI glossary term and diagram stamp
    Given active locale is "en" or "zh"
    When the user opens the UI用語 picker and selects an item
    Then the localized UI name and description are used for both canvas stamps and prompt insertion

  @error
  Scenario: Fall back safely when an unsupported locale or missing translation key occurs
    Given an unsupported locale string is encountered in settings.json
    When PromptMaker resolves the locale
    Then it safely falls back to "en" (or "ja" if OS is Japanese) without crashing
```

## State Transitions

| Current \ Event | ResolveAuto | SelectLanguage | SaveSucceeded | UnsupportedLocale |
| :--- | :--- | :--- | :--- | :--- |
| Auto | Ja / En / Zh | Manual | Ja / En / Zh | Fallback (En) |
| Manual | N/A | Manual | Ja / En / Zh | Fallback (En) |
