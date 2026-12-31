import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APP_META,
  DEFAULT_BIG_TWO_RULESET,
  FUTURE_GAME_MODE_SLOTS,
  ROUTES,
  THEME_PALETTE,
} from '../config/game-config.js';
import { isFirebaseConfigured } from '../config/firebase-config.js';
import { GameModeManager } from '../js/game-mode-manager.js';
import { SettingsManager, DEFAULT_SETTINGS } from '../js/settings.js';
import { NavigationManager } from '../js/navigation.js';
import { RoomManager } from '../js/room-manager.js';
import { MultiplayerManager } from '../js/multiplayer-manager.js';
import { MALAYSIAN_BIG_TWO_MODE } from '../game-modes/big-two/big-two-engine.js';
import { getRankValue, getSuitValue } from '../game-modes/big-two/big-two-rules.js';
import { createAuthoritativeEngine } from '../backend/game-engine/engine-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('GDD color palette and Malaysian Big Two default ruleset match specification', () => {
  assert.equal(APP_META.name, 'BIG TWO CLUB');
  assert.equal(THEME_PALETTE.black, '#0B0B0B');
  assert.equal(THEME_PALETTE.darkBackground, '#121018');
  assert.equal(THEME_PALETTE.gold, '#D6AD55');
  assert.equal(THEME_PALETTE.mysticPurple, '#7137A8');
  assert.equal(THEME_PALETTE.darkPurple, '#241535');
  assert.equal(THEME_PALETTE.white, '#F5F2EA');
  assert.equal(THEME_PALETTE.secondaryGrey, '#85818C');

  assert.equal(DEFAULT_BIG_TWO_RULESET.players, 4);
  assert.equal(DEFAULT_BIG_TWO_RULESET.cardsPerPlayer, 13);
  assert.equal(DEFAULT_BIG_TWO_RULESET.useJokers, false);
  assert.equal(DEFAULT_BIG_TWO_RULESET.openingCard, '3D');
  assert.equal(getRankValue('3'), 0);
  assert.equal(getRankValue('2'), 12);
  assert.equal(getSuitValue('D'), 0);
  assert.equal(getSuitValue('S'), 3);
});

test('GameModeManager registers Malaysian Big Two and exposes 4 future expansion slots', () => {
  const manager = new GameModeManager();
  manager.registerMode(MALAYSIAN_BIG_TWO_MODE);

  const active = manager.getActiveMode();
  assert.equal(active.id, 'malaysian-big-two');
  assert.equal(manager.getAvailableModes().length, 1);

  const allSlots = manager.getAllModesWithFutureSlots();
  assert.equal(allSlots.length, 1 + FUTURE_GAME_MODE_SLOTS.length);
  assert.equal(FUTURE_GAME_MODE_SLOTS.length, 4);

  assert.throws(() => manager.registerMode({ id: 'broken' }), /missing required field/);
  assert.throws(() => manager.setActiveMode('future-mode-02'), /not available/);
});

test('SettingsManager persists values to storage and validates keys', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  const settings = new SettingsManager(mockStorage);
  assert.equal(settings.get('soundEffects'), DEFAULT_SETTINGS.soundEffects);

  settings.set('highContrast', true);
  assert.equal(settings.get('highContrast'), true);

  const reloaded = new SettingsManager(mockStorage);
  assert.equal(reloaded.get('highContrast'), true);

  reloaded.reset();
  assert.equal(reloaded.get('highContrast'), false);

  assert.throws(() => reloaded.set('nonExistentOption', true), /Unknown setting key/);
});

test('NavigationManager resolves valid routes and safely falls back to home', () => {
  const nav = new NavigationManager();
  assert.equal(nav.resolveRoute('#game-modes'), ROUTES.GAME_MODES);
  assert.equal(nav.resolveRoute('#/SETTINGS?tab=a11y'), ROUTES.SETTINGS);
  assert.equal(nav.resolveRoute('#unknown-route-xyz'), ROUTES.HOME);
  assert.equal(nav.resolveRoute(''), ROUTES.HOME);
});

test('RoomManager validates room code format and initializes canonical room model', () => {
  const rooms = new RoomManager();
  assert.equal(rooms.validateRoomCodeFormat('btc-42a').valid, true);
  assert.equal(rooms.validateRoomCodeFormat('btc-42a').normalized, 'BTC42A');
  assert.equal(rooms.validateRoomCodeFormat('AB1').valid, false);

  const model = rooms.createEmptyRoomModel({ roomCode: 'BTC42A' });
  assert.equal(model.maxPlayers, 4);
  assert.equal(model.status, 'waiting');
});

test('MultiplayerManager stays decoupled and rejects actions before transport is connected', async () => {
  const mp = new MultiplayerManager();
  assert.equal(mp.isTransportReady(), false);
  await assert.rejects(() => mp.sendAction('PLAY_CARDS', { cards: ['3D'] }), /not connected/);
});

test('Backend authoritative engine shares UI-independent Malaysian Big Two engine cleanly', () => {
  const engine = createAuthoritativeEngine('malaysian-big-two');
  assert.equal(engine.getRuleset().openingCard, '3D');
  assert.equal(engine.getPublicState().gameMode, 'malaysian-big-two');
  assert.throws(() => createAuthoritativeEngine('unknown-mode'), /Unsupported game mode/);
});

test('Firebase config template safely reports unconfigured state until credentials are provided', () => {
  assert.equal(isFirebaseConfigured(), false);
  assert.equal(
    isFirebaseConfigured({
      apiKey: 'a',
      authDomain: 'b',
      databaseURL: 'c',
      projectId: 'd',
      appId: 'e',
    }),
    true
  );
});

test('Firebase RTDB security rules enforce private hand isolation and server-only writes', async () => {
  const raw = await fs.readFile(path.join(ROOT_DIR, 'backend/security/database.rules.json'), 'utf8');
  const parsed = JSON.parse(raw);

  assert.equal(parsed.rules['.read'], false);
  assert.equal(parsed.rules['.write'], false);
  assert.equal(parsed.rules.privateHands.$matchId.$playerId['.read'], 'auth != null && auth.uid == $playerId');
  assert.equal(parsed.rules.privateHands.$matchId.$playerId['.write'], false);
  assert.equal(parsed.rules.gameStates.$matchId['.write'], false);
});

test('All required Phase 1 project files and SVG pixel assets exist', async () => {
  const expectedFiles = [
    'index.html',
    'css/main.css',
    'css/components.css',
    'css/game-table.css',
    'css/responsive.css',
    'js/app.js',
    'js/navigation.js',
    'js/profile.js',
    'js/settings.js',
    'js/room-manager.js',
    'js/multiplayer-manager.js',
    'js/connection-manager.js',
    'js/game-mode-manager.js',
    'game-modes/big-two/big-two-engine.js',
    'game-modes/big-two/big-two-rules.js',
    'game-modes/big-two/big-two-validator.js',
    'game-modes/big-two/big-two-combinations.js',
    'game-modes/big-two/big-two-comparison.js',
    'game-modes/big-two/big-two-turn-manager.js',
    'game-modes/big-two/big-two-state.js',
    'game-modes/big-two/big-two-ui.js',
    'config/firebase-config.js',
    'config/game-config.js',
    'documentation/README.md',
    'documentation/GAME_RULES.md',
    'documentation/DATABASE_STRUCTURE.md',
    'assets/images/logo-mark.svg',
    'assets/images/favicon.svg',
    'assets/cards/card-back-preview.svg',
    'assets/icons/suit-diamond.svg',
    'assets/icons/suit-club.svg',
    'assets/icons/suit-heart.svg',
    'assets/icons/suit-spade.svg',
  ];

  for (const rel of expectedFiles) {
    await assert.doesNotReject(() => fs.access(path.join(ROOT_DIR, rel)), `Missing file: ${rel}`);
  }
});
