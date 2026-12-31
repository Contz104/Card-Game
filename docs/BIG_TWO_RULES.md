# Malaysian Big Two (Dai Di) — Official BIG TWO CLUB Ruleset

Centralized configuration: `src/game-modes/big-two/engine/rule-configuration.js`.

## Core Match Rules
- **Players:** 4 seats (supports 4 humans or mixed Human + 1–3 AI opponents, including Solo 1 Human vs 3 AI).
- **Deck & Deal:** 52 cards (no Jokers), 13 cards dealt privately to each player by the authoritative backend.
- **Opening Play:** The holder of `3♦` goes first and their opening play **must** include `3♦`.
- **Objective:** First player to empty all 13 cards wins immediately.

## Valid Combinations & Comparison Policy
1. **Single (1 card):** Compare rank (`3..2`), then suit (`♦ < ♣ < ♥ < ♠`).
2. **Pair (2 equal ranks):** Compare rank, then highest suit in the pair.
3. **Three of a Kind (3 equal ranks):** Compare triple rank.
4. **Five-Card Hierarchy:** `Straight < Flush < Full House < Four of a Kind < Straight Flush`.
   - **Straight:** 5 consecutive ranks (`3-4-5-6-7` through `10-J-Q-K-A`), tie-break by highest card's suit.
   - **Flush:** 5 cards of the same suit. **Default GDD policy:** compare suit first, then ranks highest to lowest.
   - **Full House:** 3 of one rank + 2 of another; compare triple rank.
   - **Four of a Kind:** 4 matching cards + 1 kicker; compare quad rank.
   - **Straight Flush:** 5 consecutive cards of same suit; compare highest rank, then suit.

## Documented Malaysian House-Rule Variations (Configurable)
- **`flushCompareSuitFirst`** *(default `true`)* — Some groups compare highest rank before suit on Flushes.
- **`allowA2345Straight` / `allow23456Straight`** *(default `false`)* — Special Ace-2 wrap straights are disabled by default per GDD and kept configurable in `RuleConfiguration`.
- **`allowPassOnLead`** *(default `false`)* — Players cannot pass when leading a fresh trick.
- **`passesToResetTrick`** *(default `3`)* — 3 consecutive passes clear the trick and return the lead to the last valid player.
