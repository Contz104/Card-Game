# BIG TWO CLUB — Game Mode Registry Documentation

Reference: `src/game-modes/registry/game-mode-registry.js` and `src/game-modes/registry/game-mode-interface.js`.

## Purpose
Allows BIG TWO CLUB to launch exclusively with **Malaysian Big Two (Dai Di)** while keeping the platform shell modular enough to add future card games without touching core platform code.

## Game Mode Contract
Every mode registered via `registry.register(descriptor)` is validated for:
- `id` — unique lowercase kebab-case identifier (duplicate IDs are rejected)
- `name` & `description` — human-readable metadata
- `minPlayers` & `maxPlayers` — valid seat limits (`>= 2`)
- `status` — `"available"`, `"planned"`, or `"reserved"`
- `config` — independent mode configuration object
- `init(context)` & `cleanup()` — clean async lifecycle hooks

## Phase 1 Registered & Reserved Modes
- **Registered (`planned`):** `big-two` — **Malaysian Big Two (Dai Di)** (`4` players, 52-card deck, 13 cards/player, `3♦` opening card, `2♠` highest card). Gameplay engine is intentionally deferred to later phases.
- **Reserved Future Slots:** `future-slot-02`, `future-slot-03`, `future-slot-04`, `future-slot-05` (no gameplay implemented).
