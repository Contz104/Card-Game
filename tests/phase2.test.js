import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_ROUTES, THEME_COLORS } from '../src/config/app-config.js';
import { BigTwoClubApp } from '../src/app/app.js';
import { ASSET_MANIFEST, AVATAR_CATALOG } from '../src/assets/asset-manager.js';
import { DEFAULT_USER_SETTINGS, SettingsStore } from '../src/services/settings-store.js';
import { ToastManager } from '../src/components/notifications/toast.js';
import { renderHomePage } from '../src/pages/home/home-page.js';
import { renderGamePage } from '../src/pages/game/game-page.js';
import { renderHistoryPage } from '../src/pages/history/history-page.js';
import { renderPlayOnlinePage } from '../src/pages/play-online/play-online-page.js';
import { validateRoomCode, validateUsername } from '../src/utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('Phase 2 Design Tokens match official Black, Gold & Mystic Purple palette', () => {
  assert.equal(THEME_COLORS.primaryBlack, '#0B0B0B');
  assert.equal(THEME_COLORS.darkBackground, '#121018');
  assert.equal(THEME_COLORS.surface, '#1A1721');
  assert.equal(THEME_COLORS.gold, '#D6AD55');
  assert.equal(THEME_COLORS.goldHighlight, '#F1D48A');
  assert.equal(THEME_COLORS.mysticPurple, '#7137A8');
  assert.equal(THEME_COLORS.darkPurple, '#241535');
  assert.equal(THEME_COLORS.white, '#F5F2EA');
  assert.equal(THEME_COLORS.secondaryGrey, '#85818C');
  assert.equal(THEME_COLORS.success, '#63B879');
  assert.equal(THEME_COLORS.warning, '#D6AD55');
  assert.equal(THEME_COLORS.error, '#D65B5B');
});

test('Phase 2 TEST 1 & 2: Main Menu & Game Mode Selection render dynamically with all required actions', async () => {
  const app = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage: null });
  await app.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });

  const ctx = {
    config: app.config,
    stateManager: app.stateManager,
    gameModeRegistry: app.gameModeRegistry,
    assetManager: app.assetManager,
  };

  const homeHtml = renderHomePage(ctx);
  for (const label of [
    'Play Online',
    'Create Room',
    'Join Room',
    'Game Modes',
    'Game History',
    'Profile',
    'Settings',
    'Help &amp; Rules',
    'Guest Player',
  ]) {
    assert.ok(homeHtml.includes(label), `Main Menu missing expected item: ${label}`);
  }

  const modesHtml = renderGamePage(ctx);
  assert.ok(modesHtml.includes('Malaysian Big Two'));
  assert.ok(
    modesHtml.includes(
      'Challenge your friends in the classic Malaysian Big Two card game. Play your cards, outsmart your opponents and be the first to empty your hand.'
    )
  );
  assert.ok(modesHtml.includes('Available for development preview'));
  for (const slot of ['Game Mode 02', 'Game Mode 03', 'Game Mode 04', 'Game Mode 05']) {
    assert.ok(modesHtml.includes(slot), `Missing future game mode slot: ${slot}`);
  }

  const historyHtml = renderHistoryPage(ctx);
  assert.ok(historyHtml.includes('No matches played yet.'));

  const playOnlineHtml = renderPlayOnlinePage(ctx);
  assert.ok(playOnlineHtml.includes('Public Matchmaking Not Yet Active'));
});

test('Phase 2 TEST 3 & 4: Room code and username validators enforce Phase 2 rules cleanly', () => {
  assert.equal(validateRoomCode('  ab12cd  ').normalized, 'AB12CD');
  assert.equal(validateRoomCode('  ab12cd  ').valid, true);
  assert.equal(validateRoomCode('123').valid, false);
  assert.equal(validateRoomCode('!@#$%^').valid, false);

  assert.equal(validateUsername('Starless_01').valid, true);
  assert.equal(validateUsername('A').valid, false);
});

test('Phase 2 TEST 6: SettingsStore persists all General, Display, and Gameplay preferences', () => {
  const mem = new Map();
  const mockStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
  };

  const store = new SettingsStore({ storage: mockStorage });
  assert.equal(store.get('soundEffects'), DEFAULT_USER_SETTINGS.soundEffects);
  assert.equal(store.get('cardSelectionMode'), 'single-tap');

  store.set('musicVolume', 25);
  store.set('reducedMotion', true);
  store.set('highContrast', true);
  store.set('compactInterface', true);
  store.set('cardSelectionMode', 'double-confirm');

  const reloaded = new SettingsStore({ storage: mockStorage });
  assert.equal(reloaded.get('musicVolume'), 25);
  assert.equal(reloaded.get('reducedMotion'), true);
  assert.equal(reloaded.get('highContrast'), true);
  assert.equal(reloaded.get('compactInterface'), true);
  assert.equal(reloaded.get('cardSelectionMode'), 'double-confirm');

  reloaded.reset();
  assert.equal(reloaded.get('reducedMotion'), false);
  assert.equal(reloaded.get('musicVolume'), 50);
  assert.throws(() => reloaded.set('unknownSetting', 1), /Unknown setting key/);
});

test('Phase 2 Notifications & Routes cover all required variants and screens', () => {
  const toast = new ToastManager();
  assert.equal(toast.success('Saved').variant, 'success');
  assert.equal(toast.error('Failed').variant, 'error');
  assert.equal(toast.warning('Notice').variant, 'warning');
  assert.equal(toast.info('Info').variant, 'info');

  for (const requiredRoute of [
    APP_ROUTES.HOME,
    APP_ROUTES.PLAY_ONLINE,
    APP_ROUTES.CREATE_ROOM,
    APP_ROUTES.JOIN_ROOM,
    APP_ROUTES.GAME_MODES,
    APP_ROUTES.PROFILE,
    APP_ROUTES.HISTORY,
    APP_ROUTES.SETTINGS,
    APP_ROUTES.HELP,
  ]) {
    assert.ok(typeof requiredRoute === 'string' && requiredRoute.length > 0);
  }
});

test('Phase 2 Pixel-Art Assets: All registered SVG assets and 6 avatars exist under public/', async () => {
  assert.equal(AVATAR_CATALOG.length, 6);
  const keys = Object.keys(ASSET_MANIFEST);
  assert.ok(keys.length >= 20, `Expected >= 20 pixel-art assets, found ${keys.length}`);

  for (const key of keys) {
    const rel = ASSET_MANIFEST[key].replace(/^\.\//, '');
    await assert.doesNotReject(() => fs.access(path.join(ROOT_DIR, 'public', rel)), `Missing asset: ${rel}`);
  }
});
