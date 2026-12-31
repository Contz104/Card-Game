# BIG TWO CLUB — Firebase Setup Guide

## Important Note on Plan Compatibility

- **Firebase Authentication** and **Firebase Realtime Database** work on the **free Spark plan**.
- **Cloud Functions for Firebase** require upgrading to the **Blaze (pay-as-you-go)** plan.
- No paid services are enabled in Phase 1. Backend handlers in `backend/functions/src/` are intentionally kept modular so you can deploy them either to Firebase Functions (Blaze) or to a free-tier Node.js host using the Firebase Admin SDK.

## Step 1: Create a Firebase Project

1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Add project** and name it `big-two-club` (or your preferred ID).
3. Register a new **Web App** inside Project Settings to obtain your client SDK configuration values.

## Step 2: Enable Authentication

1. Open **Build → Authentication → Get started**.
2. Enable **Anonymous** sign-in (primary quick-access provider for Phase 3).
3. Optional: Enable Google or Email/Password later for account linking.

## Step 3: Create Realtime Database

1. Open **Build → Realtime Database → Create Database**.
2. Choose the region closest to Malaysia (e.g., `asia-southeast1` Singapore).
3. Start in **Locked Mode** (deny all reads/writes by default).

## Step 4: Configure Local Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Populate the Firebase web config values from Step 1:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_DATABASE_URL=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
3. Verify `.env.local` is ignored by Git (`.gitignore` already excludes `.env` and `.env.local`).
4. Remember: Firebase web config values identify your project; actual data security is enforced by **Authentication**, **`database.rules.json`**, and **trusted backend validation**.

## Step 5: Deploy Database Security Rules

Install the Firebase CLI (`npm install -g firebase-tools`), authenticate (`firebase login`), link your project (`firebase use --add`), and deploy rules:

```bash
firebase deploy --only database
```

## Step 6: Verify Locally

Run `npm run dev` and open the app. When valid `VITE_FIREBASE_*` values are present, the header status pill transitions from **Local Foundation** to **Firebase Ready** and `FirebaseAppService.getStatus().status` reports `initialized`.
