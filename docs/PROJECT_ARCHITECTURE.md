# BIG TWO CLUB — Project Architecture Documentation

**Developer:** CONTZ104 | **Studio:** Starless Studio  
**Architecture Model:** Anonymous Guest System (No Login, No Registration, No Accounts, No Firebase Auth)

## Modular Directory Structure

```text
BIG-TWO-CLUB/
├── src/
│   ├── main.js                # Entry point (loads main.css then responsive.css)
│   ├── app/                   # App orchestrator & browser lifecycle
│   ├── components/            # NotificationManager & shared UI components
│   ├── pages/                 # Phase 1 foundation shell (future screens plug in here)
│   ├── styles/                # Reset, variables, typography, main, responsive CSS
│   ├── config/                # Environment, ConfigManager, Firebase RTDB config
│   ├── services/
│   │   ├── firebase/          # FirebaseAppService & FirebaseDatabaseService (RTDB only)
│   │   ├── session/           # Anonymous Guest SessionManager
│   │   └── room/              # RoomServiceBoundary (future phase)
│   ├── core/                  # EventBus, StateManager, ErrorHandler, Logger
│   ├── game-modes/
│   │   ├── registry/          # GameModeRegistry & interface validator
│   │   └── big-two/           # Malaysian Big Two descriptor & config
│   ├── utils/                 # ID generator, validators, formatters, device detection
│   └── assets/                # AssetManager + images/, pixel-art/, cards/, icons/, sounds/
├── backend/functions/         # Trusted backend validation boundaries
├── docs/                      # Phase 1 technical documentation
├── tests/                     # Automated verification tests
├── database.rules.json        # Deny-by-default Firebase RTDB rules
├── firebase.json              # Firebase Hosting / Database / Functions config
└── .env.example               # Documented Vite Firebase env template
```

## Separation of Concerns

1. **Core Systems (`src/core/`, `src/config/`, `src/utils/`):** Framework-free foundational utilities (`EventBus`, `StateManager`, `ErrorHandler`, `Logger`, `ConfigManager`, `id-generator`).
2. **Services (`src/services/`):** Encapsulates Firebase Realtime Database (`firebase/`), Anonymous Guest sessions (`session/`), and room transport boundaries (`room/`). Zero authentication dependencies.
3. **Game Modes (`src/game-modes/`):** Decouples card game definitions from the platform shell via `GameModeRegistry`.
4. **UI Shell (`src/pages/`, `src/components/`, `src/styles/`):** Responsive Black, Gold & Mystic Purple pixel-art interface.
5. **Trusted Backend (`backend/functions/`):** Authoritative session-token verification, room validation, and private hand isolation.
