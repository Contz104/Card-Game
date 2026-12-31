# BIG TWO CLUB — Game Engine Architecture

All engine modules live under `src/game-modes/big-two/engine/` as pure, DOM-free ES Modules shared identically between tests and the trusted backend (`backend/functions/src/game-engine/game-service.js`).

## Module Breakdown
- **`RuleConfiguration`** — Centralized ruleset constants and house-rule flags.
- **`DeckManager`** — Generates & validates the 52-card standard deck.
- **`ShuffleManager`** — Unbiased Fisher-Yates shuffle backed by `crypto.randomInt` on the server.
- **`DealManager`** — Distributes 13 unique cards per seat and identifies the `3♦` opener.
- **`CombinationValidator`** — Classifies Single/Pair/Triple/5-card combos and compares challengers deterministically.
- **`HandManager`** — Holds private per-seat hands and exposes only sanitized public card counts.
- **`MoveValidator`** — Single validation authority shared by both human players and AI players.
- **`TurnManager` / `TrickManager` / `PassManager`** — Clockwise turn advancement, trick tracking, and 3-pass trick reset.
- **`WinnerDetector`** — Immediate win detection when any seat reaches `0` cards.
- **`GameStateManager`** — Strict 8-state finite state machine (`WAITING_FOR_PLAYERS`, `READY_TO_START`, `DEALING`, `PLAYING`, `TRICK_COMPLETED`, `NEXT_TRICK`, `FINISHED`, `CANCELLED`).
- **`BigTwoEngine`** — Facade exposing all 16 lifecycle/query operations and 10 `GAME_EVENTS`.
