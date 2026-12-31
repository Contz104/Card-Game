# BIG TWO CLUB — Security Audit & Data Privacy Report (Phase 8)

**Project:** BIG TWO CLUB (Malaysian Big Two / Dai Di)  
**Developer:** CONTZ104 · **Studio:** Starless Studio  
**Architecture:** Strict Anonymous Guest System (zero accounts, zero login/registration, zero `firebase/auth`)

---

## 1. Security Hardening Summary

| Domain | Controls Verified | Status |
| --- | --- | --- |
| **Anonymous Guest Sessions** | Server-issued opaque `sessionToken` (`rtok_...`) hashed with SHA-256 + timing-safe comparison; client `sessionId` alone is never trusted for room/game/history writes or reads. | `[COMPLETED]` |
| **Room & Host Authorization** | Server verifies membership, seat ownership, host identity (`assertRoomHost`), scrypt private room passcode hashes, duplicate-seat prevention, and host-only AI seat control (AI seats can never become room host). | `[COMPLETED]` |
| **Gameplay Anti-Cheat** | 100% server-authoritative `BigTwoEngine` + `MoveValidator`: Node `crypto.randomInt` shuffle, turn ownership, card ownership, combination validity, Malaysian beat rules, idempotent `actionId` replay protection (`409`). | `[COMPLETED]` |
| **Data Privacy & Fairness** | `privateHands` never appear in public room snapshots, game SSE streams, match results, match history, or logs. Each human player receives ONLY their own 13 cards via authenticated `/api/games/:gameId/state`. AI receives ONLY its own hand + `publicState`. | `[COMPLETED]` |
| **Communication Security** | Room membership check (`verifyRoomMember`), server-derived `senderName` (anti-impersonation), client `system` messages blocked (`403`), XSS HTML escaping (`escapeHtml`), 160-char cap, sliding-window chat rate limit (`429`), local Mute & server Report. | `[COMPLETED]` |
| **HTTP & Hosting Hardening** | Configurable `CORS_ALLOWED_ORIGINS` allowlist (`403` on disallowed origin), API write rate limiter (`429`), 16 KB body cap (`413`), malformed JSON rejection (`400`), HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), and Firebase Hosting CSP header. | `[COMPLETED]` |
| **Firebase Realtime Database Rules** | `database.rules.json` enforces Locked Mode (`.read: false, .write: false`) across root and all 7 collections (`sessions`, `roomCodes`, `rooms`, `games`, `privateHands`, `matchHistory`, `roomMessages`) with strict field validation rules. | `[COMPLETED]` |
| **Secret Hygiene** | `.env` / `.env.local` / service account keys excluded in `.gitignore`. Zero Firebase Admin credentials or `firebase/auth` imports anywhere in `src/` or compiled `dist/`. | `[COMPLETED]` |

## 2. Data Privacy Guarantees
- No email addresses, passwords, phone numbers, real names, or permanent profiles are collected.
- Match history is scoped strictly to the temporary guest session (max 50 completed matches), excludes cancelled games, contains zero private hands, and clears automatically on guest session expiry.
