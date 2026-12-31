/**
 * BIG TWO CLUB — Application Configuration (app-config.js)
 * Centralizes project metadata, theme tokens, supported modes, limits, and feature flags.
 */

import { getEnvironment } from './environment.js';

export const THEME_COLORS = Object.freeze({
  primaryBlack: '#0B0B0B',
  darkBackground: '#121018',
  gold: '#D6AD55',
  mysticPurple: '#7137A8',
  darkPurple: '#241535',
  white: '#F5F2EA',
  secondaryGrey: '#85818C',
});

export const APP_ROUTES = Object.freeze({
  HOME: 'home',
  LOBBY: 'lobby',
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
    version: '0.1.0',
    phase: '01 / 08',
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
