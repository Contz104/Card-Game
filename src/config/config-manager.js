/**
 * BIG TWO CLUB — Configuration Manager (config-manager.js)
 * Centralizes immutable platform metadata, theme palette, session TTL, and feature flags.
 */

import { getEnvironment } from './environment.js';

export const THEME_PALETTE = Object.freeze({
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

export class ConfigManager {
  constructor(envOverrides = null) {
    const env = getEnvironment(envOverrides);
    this._config = Object.freeze({
      projectName: 'BIG TWO CLUB',
      developer: 'CONTZ104',
      studio: 'Starless Studio',
      version: '0.1.0',
      phase: 'Phase 1 — Project Foundation + Architecture + Firebase Setup',
      identityModel: 'anonymous-guest',
      environment: env.mode,
      isDevelopment: env.isDevelopment,
      isProduction: env.isProduction,
      logLevel: env.logLevel,
      maxPlayersPerRoom: 4,
      sessionTtlMs: 24 * 60 * 60 * 1000, // 24 hours
      theme: THEME_PALETTE,
      featureFlags: Object.freeze({
        anonymousGuestOnly: true,
        firebaseAuthEnabled: false,
        roomMultiplayerImplemented: false,
        bigTwoGameplayImplemented: false,
      }),
    });
  }

  getAll() {
    return this._config;
  }

  get(key) {
    return this._config[key];
  }
}
