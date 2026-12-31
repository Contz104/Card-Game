# BIG TWO CLUB — Security Architecture Documentation

## Core Security Principles

1. **Deny-by-Default Database Rules (`database.rules.json`):**
   - Root `.read` and `.write` are both `false`.
   - `sessions/`, `rooms/`, and `privateHands/` all deny direct unauthorized client reads/writes by default.
   - Because Firebase Authentication is intentionally omitted under the Anonymous Guest model, client-side RTDB rules cannot rely on `auth.uid`; therefore, authoritative writes and private card delivery MUST pass through the trusted backend.
2. **Never Trust Client Session IDs:**
   - `backend/functions/src/shared/session-validator.js` rejects requests lacking a verified server-issued opaque session token.
   - Host-only room actions verify `roomRecord.hostSessionId === verifiedSessionId` on the server (`assertRoomHost`).
3. **Private Player Hand Isolation:**
   - `privateHands/{roomId}/{sessionId}/cards` is separated from `rooms/{roomId}`.
   - `backend/functions/src/matches/private-hands-handler.js` verifies session token ownership (`assertHandOwner`) so no player can inspect another player's hidden cards.
4. **Input Validation & Sanitization:**
   - Client validators (`src/utils/validators.js`) and server sanitizers (`session-validator.js`) both validate player names (2–20 safe chars), 6-character room codes, and session ID formats.
5. **Credential & Environment Hygiene:**
   - `.env`, `.env.local`, and Firebase Admin service account JSON files are excluded via `.gitignore`.
   - Firebase Admin private keys must NEVER be imported or bundled into `src/`.
6. **Authoritative Gameplay & Anti-Cheat Enforcement (Phase 6):**
   - Every `/api/games/:gameId/*` HTTP and SSE request validates both `sessionId` and server-issued `sessionToken` against `tokenHash`.
   - SSE streams (`/api/games/:gameId/events`) emit strictly public state — never private hands or deck state.
   - `AuthoritativeGameService` validates turn ownership, card ownership, combination legality (`MoveValidator`), and idempotent `actionId` replay protection (`409 DUPLICATE_ACTION`).
   - Disconnected human players retain exclusive ownership of their seat and private hand; spoofed reconnection attempts are rejected with `403`, and disconnected humans are never silently replaced by AI.
