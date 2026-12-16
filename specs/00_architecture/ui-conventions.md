---
id: arch-ui-conventions
status: draft
profile: standard
---

# UI Conventions

## Component Library
- Library: shadcn
- Avoid inventing custom primitive components when a library component exists.

## Common Layout & Responsive Targets
- Launcher Window (MVP): `680px x 360px` fixed size, Always on Top, centered on screen, frameless or minimal titlebar
- Minimum Window Size: `480px x 280px`
- Theme: High-contrast light/dark mode compatible with shadcn/ui tokens

## Visual & Craft Guardrails
- **Color Discipline**: Use semantic shadcn/ui tokens (`background`, `foreground`, `primary`, `secondary`, `destructive`, `muted`, `border`) consistently; reserve `destructive` for errors and boundary warnings.
- **Typography & Spacing**: Compact launcher density (`14px` editor body, `12px` footer/metadata, `16px` outer padding, `8px–12px` section gaps).
- **Anti-Patterns**: Avoid nested scroll containers inside the `680x360` launcher, avoid modal-on-modal stacking, and avoid decorative gradients or non-functional chrome.
