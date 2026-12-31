# BIG TWO CLUB — Game Table & Responsive UI Architecture (Phase 6)

## 1. Visual Theme
The Game Table preserves the official **BIG TWO CLUB** 2D pixel-art dark-fantasy aesthetic:
- **Primary Black:** `#0B0B0B`
- **Dark Background:** `#121018`
- **Surface:** `#1A1721`
- **Gold Accent:** `#D6AD55` / `#F1D48A`
- **Mystic Purple:** `#7137A8` / Dark Purple `#241535`
- **High-Contrast Text:** `#F5F2EA`

## 2. Modular Table Components (`src/components/game-table/`)
| Component | File | Responsibility |
| --- | --- | --- |
| `GameTable` | `game-table.js` | Relative 4-seat orchestrator (local player always Bottom; opponents mapped clockwise Left, Top, Right) + Finish transition panel |
| `GameHeader` | `game-header.js` | Room code, game mode, live sync indicator, Settings modal button, Leave Table action |
| `GameStatusPanel` | `game-status-panel.js` | Compact bar displaying Trick #, Trick Leader, Consecutive Passes (`0–3`), and Turn # |
| `GameNotification` | `game-notification.js` | Inline non-blocking banner showing latest play, pass, trick completion, AI thinking, or connection event |
| `PlayerSeat` | `player-seat.js` | Seat header, Human/AI badge (`AI · EASY/NORMAL/HARD`), Online/Offline status, card counter, pass badge, last action |
| `PlayerAvatar` | `player-avatar.js` | Pixel-art seat emblem (`seat-1..4.svg`) + AI tag (strictly anonymous guest — zero permanent profiles) |
| `PlayerCardCounter` | `player-card-counter.js` | Remaining card counter with low-card alert (`≤ 2`) and winner state (`0`) |
| `OpponentHand` | `opponent-hand.js` | Face-down pixel card backs representing opponent remaining cards — never renders opponent card faces |
| `CardPlayArea` | `card-play-area.js` | Felt center container pairing `TurnIndicator` and `CurrentTrickDisplay` |
| `CurrentTrickDisplay` | `current-trick-display.js` | Renders publicly played cards via Phase 5 `renderCardCollection`, player name, combination type, and passed seats |
| `TurnIndicator` | `turn-indicator.js` | Highlights active player turn, `"YOUR TURN"`, `"AI is thinking..."`, or `"3♦ Opening"` |
| `PassIndicator` | `pass-indicator.js` | Displays `PASS` badge beside passed seats |
| `PlayerHand` | `player-hand.js` | Wraps Phase 5 `createCardHand` + `CardSelection` with hand-signature diffing so opponent updates never clear local selection |
| `GameActionPanel` | `game-action-panel.js` | Play button (disabled when 0 selected / not turn / submitting), Pass button (enabled only when `canPass`), and non-authoritative live combo preview via Phase 5 `CombinationValidator` |

## 3. Responsive Layout Breakpoints (`src/styles/game-table.css` + `src/styles/responsive.css`)
- **Desktop (`1920px`, `1440px`, `1366px`, `1024px`):** Classic 3-column felt table with Top opponent above, Left/Right opponents flanking the center play area, and Local Player's hand & action panel anchored below.
- **Tablet (`768px`):** 3 opponents arranged in a compact top row above a full-width central trick zone; full-width 2-column Play/Pass buttons.
- **Mobile Portrait (`430px`, `390px`, `360px`):** 2-column status strip, Top opponent full-width + Left/Right side-by-side above the center trick zone, compact card dimensions (`60×88px`), zero horizontal overflow.
- **Mobile Landscape (`max-height: 520px`):** Compact side seats flanking center play area with opponent card-back fans hidden to preserve vertical room for the local hand.

## 4. Gameplay Settings Integration
The `Settings` button in `GameHeader` opens the existing Phase 2 `SettingsModal` (`SettingsManager`). Toggling animations (`reducedMotion`, `animationPreference`), sound volumes, or mute applies immediately via CSS custom properties/storage without ever affecting authoritative gameplay rules.
