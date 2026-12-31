# BIG TWO CLUB — Pixel Art Asset Foundation

## Directory Structure

All static art and audio assets live under `public/`:

```text
public/
├── favicon/
│   └── favicon.svg
└── assets/
    ├── images/     # Logos, banners, table textures
    ├── sprites/    # Sprite sheets & animations (future phases)
    ├── cards/      # Pixel-art playing card fronts & backs
    ├── avatars/    # Pixel-art player avatars
    ├── icons/      # Pixel-art UI & suit icons (16x16 grid)
    └── sounds/     # Lightweight retro SFX
```

## Naming Conventions

- Lowercase `kebab-case` only: `<category>-<name>[-<variant>].<ext>`
- Examples:
  - `suit-diamond.svg`, `suit-spade.svg`
  - `card-back-classic.svg`, `card-face-2s.svg`
  - `avatar-knight-gold.png`
  - `sfx-card-place.wav`

## Visual Palette & Rendering Rules

- **Primary Black:** `#0B0B0B`
- **Dark Background:** `#121018`
- **Gold:** `#D6AD55`
- **Mystic Purple:** `#7137A8`
- **Dark Purple:** `#241535`
- **White:** `#F5F2EA`
- **Secondary Grey:** `#85818C`
- Always apply `.pixel-art` (`image-rendering: pixelated; image-rendering: crisp-edges;`) to pixel-art assets and `shape-rendering="crispEdges"` inside pixel SVGs.
- Register every asset path inside `ASSET_MANIFEST` in `src/assets/asset-manager.js` so broken paths are caught centrally.
