# BIG TWO CLUB — Firebase Setup Guide (Realtime Database Only)

## Architectural Note
BIG TWO CLUB uses an **Anonymous Guest Session** model. **Firebase Authentication is intentionally NOT used.** Only **Firebase Realtime Database** is required on the client side, paired with trusted backend validation.

## Plan Cost Compatibility (Free Spark Plan)
- **Firebase Realtime Database** runs on the **free Spark Plan** (no credit card required).
- **Firebase Cloud Functions** require the paid Blaze plan. Because `backend/functions/src/` uses modular ES Modules, backend handlers can run either on Firebase Cloud Functions (Blaze) OR on any free-tier Node.js host using the Firebase Admin SDK.

## Setup Steps

1. **Create Firebase Project** in [Firebase Console](https://console.firebase.google.com/) and register a Web App.
2. **Enable Realtime Database** in **Locked Mode** (`".read": false, ".write": false`), selecting the region nearest to players (e.g., `asia-southeast1` Singapore).
3. **Create `.env.local`** from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_DATABASE_URL`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
4. **Keep Secrets Out of Git:** `.env.local` and Firebase Admin private keys are ignored in `.gitignore`.
5. **Deploy Deny-by-Default Rules:** Keep `database.rules.json` locked (`".read": false, ".write": false`) until trusted backend endpoints are active.
6. **Verify Locally:** Run `npm run dev` and confirm the header pill reports **RTDB Configured** (`initialized`).
