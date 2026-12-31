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
