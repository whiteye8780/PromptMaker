---
id: feat-i18n-ui
status: draft
profile: standard
---

# UI Specification: i18n

## Screen Items & Actions

| Item | DataRef | Constraints | Action |
| :--- | :--- | :--- | :--- |
| Language Selector | LocaleState.preference | Options: `自動 (OS言語)` (`auto`), `日本語` (`ja`), `English` (`en`), `简体中文` (`zh`) | Changes active display language |
| Localized Tray Menu | LocaleState.resolved_locale | Updates Open / Settings / Quit labels dynamically | Reflects active locale in OS tray |
| Localized UI Glossary Cards | LocaleState.resolved_locale | Shows localized category, UI name, and description for all 160 built-in items | Places/inserts localized UI term |

## UI States

| State | Display / Behavior |
| :--- | :--- |
| Normal | Settings panel shows language dropdown (`auto` / `ja` / `en` / `zh`); switching and saving immediately updates all UI labels, placeholders, error messages, tray menu, and 160 UI glossary terms |
| Empty | When no custom language setting is stored yet, defaults cleanly to `auto` (OS language detection) |
| Loading | While saving language setting and updating tray menu labels, Save/Reset buttons are disabled |
| Error | If an unsupported language code is loaded or tray update fails, falls back safely to default locale without blocking app usage |
| Boundary | Handles long English/Chinese translated labels gracefully inside `680x360` and `920x620` layouts without overflowing buttons or headers |
