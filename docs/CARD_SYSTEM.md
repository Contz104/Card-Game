# BIG TWO CLUB — 2D Pixel-Art Card System Documentation

## Card Data Model (`src/game-modes/big-two/cards/card-model.js`)
- **Deck:** Standard 52-card deck (`STANDARD_52_CARDS`), no Jokers.
- **Official Rank Order (`0..12`):** `3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2`
- **Official Suit Order (`0..3`):** `Diamonds (D) < Clubs (C) < Hearts (H) < Spades (S)`
- **Card Object Fields:** `id`, `rank`, `suit`, `rankValue`, `suitValue`, `displayName`, `shortLabel`, `suitSymbol`, `suitName`, `color`, `assetRef`.
- **Utilities:** `createCard`, `getCardById`, `isValidCardId`, `isValidCard`, `compareRanks`, `compareSuits`, `compareCards`, `sortCards(cards, 'rank'|'suit')`, `serializeCard`, `deserializeCard`, `serializeHand`, `deserializeHand`.

## Reusable UI Components (`src/components/cards/` + `src/styles/cards.css`)
- `PlayingCard` (`playing-card.js`) — Face-up/face-down card button with selection elevation, hover lift, disabled state, and ARIA attributes.
- `CardFace` (`card-face.js`) & `CardBack` (`card-back.js`) — Original pixel-art front face (high contrast ivory `#F5F2EA` with red/black indices + gold crown accent on `2♠`) and Black/Gold/Mystic Purple card back.
- `CardRank` (`card-rank.js`) & `CardSuit` (`card-suit.js`) — Pixel rank glyph and pixel-art SVG suit icons (`suitDiamond`, `suitClub`, `suitHeart`, `suitSpade`).
- `CardSelection` (`card-selection.js`) — Duplicate-free multi-card selection controller (`maxSelection: 5`).
- `CardHand` (`card-hand.js`) — Responsive horizontal hand with Rank/Suit sort toggles and touch-friendly mobile sizing (`60×88px` on `<= 480px`, `74×106px` on desktop).
- `CardCollection` (`card-collection.js`) — Played combination preview & `renderAIPlayerBadge`.
