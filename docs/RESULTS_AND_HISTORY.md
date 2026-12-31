# BIG TWO CLUB — Results System & Anonymous Match History (Phase 7)

## 1. Authoritative Match Results (`GameResultsScreen`)
When a Malaysian Big Two match finishes (`GAME_STATES.FINISHED`), `AuthoritativeGameService._buildAuthoritativeMatchResult()` constructs the trusted post-game summary directly from `BigTwoEngine` state and exposes it via `GET /api/games/:gameId/result?sessionId=...&token=...`.

### Displayed Information
- **WinnerDisplay:** BIG TWO CLUB branding, local outcome badge (`VICTORY` / `MATCH COMPLETE`), winner name, Human vs AI (`AI · EASY/NORMAL/HARD`) type, and local player placement.
- **PlayerStandings:** 1st Place Winner (0 cards remaining) followed by remaining players ordered by fewest cards remaining (honest competition ranking where tied card counts share rank — no invented tie-breakers).
- **MatchSummary:** Game mode, Room code, Match duration, Total cards played, Human player count, AI player count, and Completion date/time.
- **Post-Match Actions:**
  - **Play Again (Rematch):** Host calls `POST /api/rooms/rematch`, preserving valid human & AI seats and starting a brand-new authoritative Big Two match.
  - **Return to Lobby:** Calls `POST /api/rooms/return-lobby`, safely clearing match state while preserving seats (humans reset to unready; AIs stay ready).
  - **Share Result:** Copies a clean, public-only match summary to the clipboard (zero private hands or tokens).
  - **Leave Room / Back to Main Menu:** Releases seat cleanly or returns to `#home` while preserving the guest session.

## 2. Anonymous Guest Match History Architecture
- **Temporary Guest-Session Scope:** Match history is tied ONLY to the active anonymous guest `sessionId` (`big-two-club:guest-history:v1:{sessionId}` locally + authorized `/api/history` on the server). There is **no** permanent account, login, or cross-device sync.
- **Strict Completion Filter:** Only matches with `resultStatus === 'COMPLETED'` are stored. Cancelled or abandoned games are never recorded as completed.
- **Deduplication & 50-Match Cap:** Duplicate `matchId` entries are rejected. Each guest session retains at most **50** most recent completed matches; older records are automatically pruned.
- **Session Expiry Policy:** When `SESSION_EXPIRED` or `SESSION_CLEARED` fires on `EventBus`, local guest history for the expired session is purged automatically. Players can also clear history manually on `#history`.
- **Match History Interface (`#history`):** Supports filters (**All Matches**, **Human Matches**, **AI Matches**, **Wins**, **Losses**), sorting (**Most Recent**, **Oldest**), and a **MatchDetailsModal** displaying full public standings and configuration without ever exposing private hands.

## 3. Match Record Data Structure (Firebase RTDB Schema Compatible)
```text
matchHistory/
  {sessionId}/
    {matchId}/
      gameMode          # "big-two"
      completedAt       # server timestamp (ms)
      duration          # durationMs
      winner            # { seatNumber, displayName, type: "Human" | "AI" }
      playerSummaries   # [{ seatNumber, playerName, isAI, aiDifficulty, remainingCards, placement, isWinner, finalStatus }]
      standings         # ordered player summaries
```
All direct client reads/writes to `matchHistory/` are denied by default in `database.rules.json` (`.read: false, .write: false`).
