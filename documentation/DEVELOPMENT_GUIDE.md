# BIG TWO CLUB — Development Guide

## Coding Conventions

1. **ES Modules Only:** All frontend and backend JavaScript uses standard ESM (`import` / `export`) with explicit `.js` extensions.
2. **Naming Conventions:**
   - Files & CSS classes: `kebab-case` (`game-mode-registry.js`, `.pixel-panel`)
   - Classes: `PascalCase` (`StateManager`, `GameModeRegistry`)
   - Functions & variables: `camelCase`
   - Immutable constants: `UPPER_SNAKE_CASE` (`THEME_COLORS`, `APP_ROUTES`)
3. **Strict Layer Boundaries:**
   - `src/core/` and `src/utils/` must stay framework-free and DOM-independent where possible.
   - `src/game-modes/*/` must never hardcode references into `src/app/`.
   - Never simulate real multiplayer with local-only state.

## How to Add a Future Game Mode

1. Create a new directory under `src/game-modes/<mode-id>/` with `config/`, `rules/`, `engine/`, `ui/`, and `index.js`.
2. Export a descriptor satisfying `validateGameModeDescriptor()` in `src/game-modes/shared/game-mode-interface.js`:
   - `id` (lowercase kebab-case)
   - `name`, `description`
   - `minPlayers`, `maxPlayers`
   - `status` (`available` | `planned` | `coming_soon` | `maintenance`)
   - `config` (mode-specific settings object)
   - `init(context)` and `cleanup()` async lifecycle methods
3. Register the mode via `gameModeRegistry.register(YOUR_MODE)` during application startup in `src/app/app.js`.
4. Add matching authoritative validation handlers under `backend/functions/src/game-engine/`.

## Testing & Building

```bash
# Run automated unit & architecture tests
npm test

# Start local Vite dev server
npm run dev

# Verify production bundle
npm run build

# Preview compiled production bundle
npm run preview
```
