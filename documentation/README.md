# BIG TWO CLUB

**Developer:** CONTZ104  
**Studio:** Starless Studio  
**Current Phase:** Phase 01 / 08 — Project Foundation + Architecture + Firebase Setup  
**Platform:** PC & Mobile Web Browsers  
**Art Direction:** 2D Pixel Art (Black `#0B0B0B`, Gold `#D6AD55`, Mystic Purple `#7137A8`)

## Overview

BIG TWO CLUB is an online multiplayer playing card platform designed for Malaysian Big Two (Dai Di) at launch, built on a modular multi-game architecture so future card games can plug into the platform without restructuring core systems.

## Technology Stack

- **Frontend:** HTML5, CSS3 (modular variables & responsive grid), Modern JavaScript (ES Modules)
- **Build & Dev Server:** Vite (`npm run dev`, `npm run build`, `npm run preview`)
- **Backend / Realtime:** Firebase Authentication, Firebase Realtime Database, and modular trusted backend handlers (`backend/functions/`)
- **Testing:** Node.js built-in test runner (`npm test`)

## Installation & Development Commands

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template (optional for local Phase 1 testing; required for live Firebase)
cp .env.example .env.local

# 3. Start local development server
npm run dev

# 4. Run automated architecture & security tests
npm test

# 5. Build production bundle
npm run build

# 6. Preview production bundle locally
npm run preview
```

## Project Structure

```text
BIG-TWO-CLUB/
├── public/                 # Static pixel-art assets and favicon
├── src/
│   ├── main.js             # Entry point
│   ├── app/                # Startup orchestrator, navigation, lifecycle
│   ├── core/               # EventBus, StateManager, ErrorHandler, Logger
│   ├── config/             # Environment, app config, Firebase env reader
│   ├── services/           # Firebase SDK wrappers + Auth/Room/Match boundaries
│   ├── game-modes/         # GameModeRegistry, interface, Malaysian Big Two module
│   ├── components/         # Notifications (Toast) & Modals
│   ├── pages/              # Modular page shells (Home, Lobby, Game, Profile, History, Settings, Help)
│   ├── styles/             # Reset, variables, typography, components, responsive CSS
│   ├── assets/             # AssetManager & manifest
│   └── utils/              # ID generator, validators, formatters, device detection
├── backend/functions/      # Trusted server handler boundaries
├── documentation/          # Technical docs (Architecture, DB, Firebase Setup, Dev Guide, Assets)
├── tests/                  # Automated Phase 1 verification suite
├── database.rules.json     # Deny-by-default Firebase RTDB security rules
├── firebase.json           # Firebase Hosting, Database & Functions configuration
└── .env.example            # Documented Vite Firebase environment variables
```

## Current Development Status

- **Phase 1 (Complete):** Project foundation, Vite toolchain, modular architecture, core systems, Game Mode Registry (`big-two` registered as `planned`), Firebase client integration structure, deny-by-default RTDB security rules, responsive shell, and documentation.
- **Not Yet Implemented:** Full Main Menu pixel UI (Phase 2), Firebase Auth login flow (Phase 3), 4-player online rooms (Phase 4), Malaysian Big Two card engine & gameplay table (later phases).
