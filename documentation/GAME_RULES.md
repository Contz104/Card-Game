# Malaysian Big Two (Dai Di) — Official BIG TWO CLUB Ruleset

Reference: Master GDD Sections 9–13.

## Match Setup
- **Players:** 4 players per match.
- **Deck:** Standard 52-card deck (no Jokers).
- **Deal:** 13 cards dealt privately to each player by the authoritative server.
- **Objective:** Be the first player to play all 13 cards.

## Card & Suit Rankings
- **Ranks (Lowest → Highest):** `3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2`
- **Suits (Lowest → Highest):** `♦ Diamonds < ♣ Clubs < ♥ Hearts < ♠ Spades`
- **Lowest Card:** `3♦` (3 of Diamonds)
- **Highest Card:** `2♠` (2 of Spades)

## Opening Play
- The player holding `3♦` leads the first trick.
- The opening play **must** include `3♦` (either as a single or as part of a valid combination).
- Passing is forbidden on the opening turn.

## Valid Card Combinations
1. **Single** (1 card) — Compare rank, then suit.
2. **Pair** (2 cards of equal rank) — Compare rank, then highest suit in the pair.
3. **Three of a Kind** (3 cards of equal rank) — Compare triple rank.
4. **Five-Card Combinations** (Hierarchy from lowest to highest):
   1. **Straight** — 5 consecutive ranks (compare highest rank, then suit of highest card).
   2. **Flush** — 5 cards of the same suit (compare suit first, then ranks highest → lowest).
   3. **Full House** — 3 of one rank + 2 of another (compare triple rank).
   4. **Four of a Kind** — 4 of one rank + 1 kicker (compare quad rank).
   5. **Straight Flush** — 5 consecutive cards of the same suit (compare highest rank, then suit).

> All comparison policies are stored in `config/game-config.js` (`DEFAULT_BIG_TWO_RULESET`) so optional Malaysian house-rule variations can be added cleanly in future updates.

## Turn Flow & Trick Reset
- Play proceeds clockwise.
- A player may either play a higher valid combination of the same card count (or higher 5-card category) or **Pass**.
- After **3 consecutive passes** following a valid play, the table clears and the player who made the last valid play receives the lead to start a new trick.
- A player cannot pass when leading a fresh trick under the default ruleset.
