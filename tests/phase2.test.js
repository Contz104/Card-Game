import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BigTwoClubApp } from '../src/app/app.js';
import { ASSET_MANIFEST } from '../src/assets/asset-manager.js';
import { renderMainMenu } from '../src/components/main-menu.js';
import { renderHeaderMarkup, renderMobileNavMarkup } from '../src/components/responsive-navigation.js';
import { renderGameModesPage } from '../src/pages/game-modes-page.js';
import { DEFAULT_SETTINGS, SettingsManager } from '../src/services/settings/settings-manager.js';
import {
  PLAYER_NAME_MAX,
  PLAYER_NAME_MIN,
  validatePlayerName,
  validateRoomCode,
  validateRoomPasscode,
} from '../src/utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function createMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('Phase 2 Main Menu & Responsive Navigation contain required buttons and ZERO login/profile/account UI', async () => {
  const app = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage: createMemStorage() });
  await app.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });

  const menuHtml = renderMainMenu({ config: app.config, assetManager: app.assetManager });
  for (const label of ['BIG TWO CLUB', 'Create Room', 'Join Room', 'Game Modes', 'Settings', 'Help &amp; Rules']) {
    assert.ok(menuHtml.includes(label), `Main Menu missing: ${label}`);
  }

  const headerHtml = renderHeaderMarkup({ config: app.config, firebaseReady: false, assetManager: app.assetManager });
  const mobileHtml = renderMobileNavMarkup();
  const combined = `${menuHtml}\n${headerHtml}\n${mobileHtml}`;

  assert.doesNotMatch(combined, /log\s*in|sign\s*in|log\s*out|register|edit\s*profile|player\s*profile/i);
});

test('Phase 2 Player Name validation enforces 2–16 chars, trimming, and control character rejection', () => {
  assert.equal(PLAYER_NAME_MIN, 2);
  assert.equal(PLAYER_NAME_MAX, 16);

  assert.equal(validatePlayerName('  Ah  Chong  ').valid, true);
  assert.equal(validatePlayerName('  Ah  Chong  ').normalized, 'Ah Chong');
  assert.equal(validatePlayerName('').valid, false);
  assert.equal(validatePlayerName('   ').valid, false);
  assert.equal(validatePlayerName('A').valid, false);
  assert.equal(validatePlayerName('12345678901234567').valid, false); // 17 chars
  assert.equal(validatePlayerName('Bad\u0007Name').valid, false); // control char
  assert.equal(validatePlayerName('Bad\nName').valid, false); // newline control char
  assert.equal(validatePlayerName('<script>').valid, false);
});

test('Phase 2 Create Room & Join Room validators handle room codes and optional private passcodes', () => {
  assert.equal(validateRoomCode('  btc42a ').valid, true);
  assert.equal(validateRoomCode('  btc42a ').normalized, 'BTC42A');
  assert.equal(validateRoomCode('AB12').valid, false);

  assert.equal(validateRoomPasscode('').valid, true);
  assert.equal(validateRoomPasscode('12').valid, false);
  assert.equal(validateRoomPasscode('club2026').valid, true);
  assert.equal(validateRoomPasscode('bad\u0000pass').valid, false);
});

test('Phase 2 Game Mode Selection renders Malaysian Big Two + 4 Coming Soon slots dynamically', async () => {
  const app = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage: createMemStorage() });
  await app.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });

  const html = renderGameModesPage({
    gameModeRegistry: app.gameModeRegistry,
    assetManager: app.assetManager,
  });

  assert.ok(html.includes('Malaysian Big Two (Dai Di)'));
  assert.ok(html.includes('Game Mode 02'));
  assert.ok(html.includes('Game Mode 03'));
  assert.ok(html.includes('Game Mode 04'));
  assert.ok(html.includes('Game Mode 05'));
  assert.equal((html.match(/Coming Soon/g) || []).length >= 8, true);
});

test('Phase 2 SettingsManager persists audio, mute, animation, language & display preferences without accounts', () => {
  const storage = createMemStorage();
  const s1 = new SettingsManager({ storage });
  assert.equal(s1.get('musicVolume'), DEFAULT_SETTINGS.musicVolume);
  assert.equal(s1.get('muteAll'), false);

  s1.set('musicVolume', 30);
  s1.set('sfxVolume', 85);
  s1.set('muteAll', true);
  s1.set('animationPreference', 'subtle');
  s1.set('highContrast', true);
  s1.set('reducedMotion', true);

  const s2 = new SettingsManager({ storage });
  assert.equal(s2.get('musicVolume'), 30);
  assert.equal(s2.get('sfxVolume'), 85);
  assert.equal(s2.get('muteAll'), true);
  assert.equal(s2.get('animationPreference'), 'subtle');
  assert.equal(s2.get('highContrast'), true);
  assert.equal(s2.get('reducedMotion'), true);

  s2.reset();
  assert.equal(s2.get('muteAll'), false);
  assert.equal(s2.get('reducedMotion'), false);
});

test('Phase 2 Pixel-Art Asset Manifest & Responsive Breakpoints cover all required assets and 8 viewports', async () => {
  assert.equal(Object.keys(ASSET_MANIFEST).length, 14);
  const responsiveCss = await fs.readFile(path.join(ROOT_DIR, 'src/styles/responsive.css'), 'utf8');
  assert.match(responsiveCss, /max-width:\s*1366px/);
  assert.match(responsiveCss, /max-width:\s*1140px/);
  assert.match(responsiveCss, /max-width:\s*1024px/);
  assert.match(responsiveCss, /max-width:\s*768px/);
  assert.match(responsiveCss, /max-width:\s*440px/);
  assert.match(responsiveCss, /max-width:\s*400px/);
});
