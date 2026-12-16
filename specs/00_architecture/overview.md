---
id: arch-overview
status: draft
profile: standard
---

# System Overview

## Purpose
PromptMaker is a lightweight Windows resident desktop application that prevents accidental prompt submission (premature `Enter` key press) when interacting with AI chat interfaces. Users summon a dedicated multi-line editor via a global shortcut (`Ctrl+Shift+Space`), compose their prompt safely (`Enter` inserts a newline), and confirm (`Ctrl+Enter`) to stage the prompt and hide the launcher. When the user focuses the target AI input field and presses the dedicated paste shortcut (`Ctrl+Alt+V`), PromptMaker pastes the staged prompt once via `Ctrl+V`, restores the original clipboard contents, and clears the staged buffer.

## Non-Goals
- Image pasting, image editing, or screenshot capture (excluded from MVP)
- Prompt template registration, management, or history persistence (excluded from MVP)
- Custom shortcut key configuration UI (MVP uses fixed `Ctrl+Shift+Space`)
- Direct LLM API integration (PromptMaker pastes into the user's active AI window)

## System Boundary
```mermaid
C4Context
  Person(user, "End User", "User composing prompts for AI tools on Windows")
  System(app, "PromptMaker", "Tauri v2 Windows resident app (Rust + React/shadcn)")
  System_Ext(target, "Target AI Window", "Browser or desktop AI chat input field")
  Rel(user, app, "Summons via Ctrl+Shift+Space and composes prompt")
  Rel(app, target, "Restores focus and pastes prompt via Ctrl+V")
```
