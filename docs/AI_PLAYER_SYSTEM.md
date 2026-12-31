# BIG TWO CLUB — AI Player System & Difficulty Architecture

All AI modules live under `src/game-modes/big-two/ai/`.

## Strict Fair-Play & Privacy Guarantees
- AI players **never** access opponents' private hands or deck order.
- AI receives ONLY its own private hand (`ownHand`) + permitted `publicGameState` (active trick, remaining card counts).
- Every AI decision passes through the **exact same `MoveValidator`** used by human players.
- `AITurnController` enforces server-side turn ownership, a concurrency lock (`_inFlight`), and terminal-game guards so AI can never act out of turn, double-act, or play after `FINISHED`.

## AI Modules
- **`AIPersonalityManager`** — 6 cosmetic personalities: `Shadow`, `Phantom`, `Raven`, `Eclipse`, `Specter`, `Viper`.
- **`AIDifficultyManager`** — `EASY`, `NORMAL`, and `HARD` heuristic profiles.
- **`AIHandAnalyzer`** — Analyzes rank clusters, singletons, high control cards (`A`, `2`), and `2♠` ownership in AI's own hand.
- **`AICombinationGenerator`** — Generates all legal singles, pairs, triples, and 5-card combinations matching the active trick and `3♦` rule.
- **`AIMoveEvaluator` & `AIStrategyManager`** — Scores plays/passes according to difficulty:
  - **EASY:** Straightforward legal play selection with occasional suboptimal choices; never illegal.
  - **NORMAL:** Conserves high cards (`A`/`2`), avoids breaking pairs/triples unnecessarily, passes tactically on wasteful responses.
  - **HARD:** Strong structural preservation, reacts to opponents' public remaining card counts (pressing hard when an opponent has 1–2 cards left), strategic leading & passing to finish efficiently.
- **`AIPlayer`** & **`AITurnController`** — Seat representation (`isAI: true`) and server-side turn execution.

## Mixed Player Configurations Supported
- `1 Human + 3 AI` (Solo Mode via `AuthoritativeGameService.createSoloGame()` or Room AI seats)
- `2 Humans + 2 AI`
- `3 Humans + 1 AI`
- `4 Humans`
