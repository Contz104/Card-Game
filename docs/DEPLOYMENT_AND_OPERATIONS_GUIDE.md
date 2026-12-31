# BIG TWO CLUB — Production Configuration, Deployment & Troubleshooting Guide (Phase 8)

## 1. Cost & Hosting Architecture (100% Free Tier Friendly)
- **Frontend Static Site:** Deploy `dist/` to **GitHub Pages** (already automated via `.github/workflows/static.yml` at `https://contz104.github.io/Card-Game/#home`) OR **Firebase Hosting** (Free Spark Plan).
- **Firebase Realtime Database (`big-two-club`, `asia-southeast1`):** Stays on the **Free Spark Plan** in Locked Mode (`database.rules.json`: `.read: false, .write: false`) — **\$0/month**.
- **Authoritative Multiplayer Backend (`backend/functions/src/server.js`):** Zero-dependency Node.js `>=20` HTTP + SSE server. Runs locally via `npm run server` (port `8787`) or deploys cleanly to any free-tier Node.js host (Render, Railway, Fly.io, Koyeb, etc.) without requiring paid Firebase Blaze Cloud Functions.

## 2. Production Environment Variables
Copy `.env.example` and configure your deployment environment (NEVER commit real values):
- **Frontend Build Vars:**
  - `VITE_APP_ENV=production`
  - `VITE_LOG_LEVEL=warn`
  - `VITE_ROOM_API_URL=https://your-node-backend.example.com` (leave blank for local Vite `/api` proxy)
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
- **Backend Runtime Vars:**
  - `NODE_ENV=production`
  - `ROOM_SERVER_PORT=8787` (or host-provided `PORT`)
  - `CORS_ALLOWED_ORIGINS=https://contz104.github.io,https://big-two-club.web.app`

## 3. Deployment Checklist
1. Run `npm ci` (or `npm install`).
2. Run `npm run verify` (`npm test` + `npm run build`) and confirm **0 failures, 0 build errors**.
3. Deploy Node.js backend (`node backend/functions/src/server.js`) with `CORS_ALLOWED_ORIGINS` set to your production frontend origin(s).
4. Set `VITE_ROOM_API_URL` in frontend build environment and rebuild `dist/`.
5. Deploy frontend:
   - **GitHub Pages:** Push to `main` (auto-deploys `dist/` via `.github/workflows/static.yml`).
   - **Firebase Hosting (if Firebase CLI is authenticated):** `firebase deploy --only hosting,database`.
6. Smoke-test `/api/health`, create a Solo AI room, finish a match, verify Results & Match History, and test Room Chat.

## 4. Rollback Instructions
- **GitHub Pages:** `git revert <bad-commit> && git push origin main` (workflow automatically rebuilds and publishes the previous version).
- **Firebase Hosting:** Open Firebase Console → Hosting → Release History → click **Rollback** on the previous release.
- **Backend Node Host:** Redeploy the previous Git commit / release tag.

## 5. Troubleshooting Guide
| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| *"Unable to reach the multiplayer room server"* | Local `npm run server` not running, or `VITE_ROOM_API_URL` unset on static host | Run `npm run server` locally, or configure `VITE_ROOM_API_URL` to your deployed backend URL |
| `403 CORS_FORBIDDEN` from backend | Frontend origin not in `CORS_ALLOWED_ORIGINS` | Add exact origin (`https://...` without trailing slash) to backend `CORS_ALLOWED_ORIGINS` |
| `429 RATE_LIMITED` in chat or API | Rapid spam clicks exceeded sliding window | Wait 5–10 seconds and retry |
| Match History cleared after refresh | Browser storage blocked (Private Mode) or guest session expired | Expected behavior under Anonymous Guest policy (no permanent accounts) |
| PowerShell blocks `npm` on Windows | Windows ExecutionPolicy blocks `npm.ps1` | Use `npm.cmd run dev` / `npm.cmd run server` / `npm.cmd test` |
