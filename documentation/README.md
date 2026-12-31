# BIG TWO CLUB

**Developer:** CONTZ104  
**Studio:** Starless Studio  
**Launch Game Mode:** Malaysian Big Two (Dai Di)  
**Visual Theme:** 2D Pixel Art — Black (`#0B0B0B`), Gold (`#D6AD55`), Mystic Purple (`#7137A8`)  
**Current Phase:** Phase 1 — Project Foundation & Architecture (`v0.1.0`)

## Architecture Overview

BIG TWO CLUB uses a zero-bloat native ES Module frontend paired with a modular backend architecture designed to stay free-tier compatible:

- **`config/`**: Centralized platform metadata, theme palette, configurable Malaysian Big Two ruleset (`game-config.js`), and Firebase/server configuration (`firebase-config.js`).
- **`css/`**: Four modular stylesheets (`main.css`, `components.css`, `game-table.css`, `responsive.css`) with built-in accessibility modes (`Larger Text`, `High Contrast`, `Reduced Motion`).
- **`js/`**: Shared platform modules (`app.js`, `navigation.js`, `game-mode-manager.js`, `settings.js`, `profile.js`, `room-manager.js`, `multiplayer-manager.js`, `connection-manager.js`) completely decoupled from individual card game rules.
- **`game-modes/big-two/`**: Self-contained Malaysian Big Two rules, combinations, comparison, validation, turn manager, state contract, engine, and UI adapter. The rules/engine modules are pure JS so they can be shared directly with the authoritative Node.js backend.
- **`backend/`**: Authoritative server modules (`authentication/`, `rooms/`, `matches/`, `game-engine/`) and strict Firebase Realtime Database security rules (`security/database.rules.json`).
- **`assets/`**: Original 2D pixel-art SVG assets (`images/`, `icons/`, `cards/`, `avatars/`, `sprites/`, `sounds/`).

## Free-Tier / Spark Plan Hosting Strategy

Per Master GDD Section 21 and Rule 23:
- **Static Frontend:** GitHub Pages or Firebase Hosting (free tier).
- **Identity & Real-Time State:** Firebase Authentication (Anonymous + optional future linking) and Firebase Realtime Database (free Spark plan).
- **Authoritative Game Service:** Because Cloud Functions for Firebase require the paid Blaze plan, the authoritative Node.js multiplayer game service is designed to run independently (locally during development, or on a free-tier Node.js host such as Render / Railway / Fly.io in production) and verify Firebase Auth ID tokens.

## Coding Conventions

1. **ES Modules (`type: "module"`):** Explicit `.js` extensions on all relative imports so code runs natively in both browsers and Node.js without build steps.
2. **Strict Separation of Concerns:**
   - Never import DOM APIs inside `game-modes/*/big-two-engine.js`, `*-rules.js`, `*-combinations.js`, `*-comparison.js`, `*-validator.js`, `*-turn-manager.js`, or `*-state.js`.
   - Never hardcode Big Two rules inside shared platform modules (`js/*`).
3. **Private Hand Security:** Never store or broadcast private player hands in publicly readable room or match records.
4. **Naming:** `kebab-case` for files and CSS classes, `PascalCase` for classes, `camelCase` for functions/variables, `UPPER_SNAKE_CASE` for frozen constants.

## Local Development & Verification

```bash
# Run local static server (http://127.0.0.1:4173)
node scripts/dev-server.js

# Run automated unit & architecture tests
node --test tests/*.test.js
```
