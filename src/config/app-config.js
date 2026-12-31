/**
 * BIG TWO CLUB — Application Configuration (app-config.js)
 * Centralizes project metadata, Phase 2 palette tokens, routes, limits, and feature flags.
 */

import { getEnvironment } from './environment.js';

export const THEME_COLORS = Object.freeze({
  primaryBlack: '#0B0B0B',
  darkBackground: '#121018',
  surface: '#1A1721',
  gold: '#D6AD55',
  goldHighlight: '#F1D48A',
  mysticPurple: '#7137A8',
  darkPurple: '#241535',
  white: '#F5F2EA',
  secondaryGrey: '#85818C',
  success: '#63B879',
  warning: '#D6AD55',
  error: '#D65B5B',
});

export const APP_ROUTES = Object.freeze({
  HOME: 'home',
  PLAY_ONLINE: 'play-online',
  CREATE_ROOM: 'create-room',
  JOIN_ROOM: 'join-room',
  LOBBY: 'lobby',
  GAME_MODES: 'game-modes',
  GAME: 'game',
  PROFILE: 'profile',
  HISTORY: 'history',
  SETTINGS: 'settings',
  HELP: 'help',
});

export function createAppConfig(envOverrides = null) {
  const env = getEnvironment(envOverrides);

  return Object.freeze({
    projectName: 'BIG TWO CLUB',
    developer: 'CONTZ104',
    studio: 'Starless Studio',
    version: '0.2.0',
    phase: '02 / 08',
    environment: env.mode,
    isDevelopment: env.isDevelopment,
    isProduction: env.isProduction,
    supportedGameModes: Object.freeze(['big-two']),
    reservedGameModeSlots: Object.freeze(['slot-02', 'slot-03', 'slot-04', 'slot-05']),
    maxPlayersPerRoom: 4,
    defaultLanguage: 'en',
    defaultTheme: 'black-gold-mystic-purple',
    themeColors: THEME_COLORS,
    featureFlags: Object.freeze({
      enableDebugPanel: env.isDevelopment,
      enableFirebaseSync: env.enableBackendSync,
      enablePublicMatchmaking: false,
      enableFutureGameModes: false,
      enableSoundEffects: true,
    }),
  });
}

export const APP_CONFIG = createAppConfig();
