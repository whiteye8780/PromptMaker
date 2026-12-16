# ADR 0001: Initial Tech Stack

## Status
Accepted

## Context
Define the baseline frontend/backend stack before feature specifications are written.

## Decision
- Desktop Shell & OS Integration: Tauri v2 (Rust) for system tray, global shortcut (`Ctrl+Shift+Space`), previous window handle capture/focus restoration, clipboard backup/restore, and `Ctrl+V` key synthesis via Win32 API
- Frontend UI: React + TypeScript + Tailwind CSS + shadcn/ui
- UI Library: shadcn
- API Contract: OpenAPI 3.1 / JSON Schema per feature slice (defining Tauri IPC command payloads and state models)

## Consequences
- All feature UI specs must adhere to `ui-conventions.md`.
- Windows-specific OS APIs (`SendInput`, `GetForegroundWindow`, `SetForegroundWindow`) are isolated in the Rust backend behind typed Tauri IPC commands.
