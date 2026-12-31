/**
 * BIG TWO CLUB — Firebase & Authoritative Backend Configuration Structure
 *
 * Prepared in Phase 1 for Firebase Authentication (Anonymous + future account linking)
 * and Firebase Realtime Database (presence, room metadata, public match views).
 *
 * FREE-TIER / SPARK PLAN NOTE (Master GDD Section 21 & Rule 23):
 * - Firebase Authentication & Firebase Realtime Database work on the free Spark plan.
 * - Cloud Functions for Firebase require the Blaze (pay-as-you-go) plan.
 * - To stay 100% free-tier compatible, authoritative game actions are routed to a
 *   modular Node.js game service (can run locally or on a free-tier Node host)
 *   verified with Firebase Auth ID tokens.
 */

export const FIREBASE_SDK_VERSION = '11.0.1';

export const FIREBASE_CONFIG = Object.freeze({
  apiKey: '',
  authDomain: '',
  databaseURL: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
});

export const BACKEND_SERVICE_CONFIG = Object.freeze({
  authoritativeServerUrl: '',
  reconnectIntervalMs: 3000,
  maxReconnectAttempts: 10,
  requestTimeoutMs: 10000,
});

/**
 * Checks whether Firebase client credentials have been populated.
 * Allows local overrides via window.__BIG_TWO_FIREBASE_CONFIG__ if injected.
 */
export function getActiveFirebaseConfig() {
  if (typeof globalThis !== 'undefined' && globalThis.__BIG_TWO_FIREBASE_CONFIG__) {
    return { ...FIREBASE_CONFIG, ...globalThis.__BIG_TWO_FIREBASE_CONFIG__ };
  }
  return FIREBASE_CONFIG;
}

export function isFirebaseConfigured(config = getActiveFirebaseConfig()) {
  return Boolean(
    config &&
    config.apiKey &&
    config.authDomain &&
    config.databaseURL &&
    config.projectId &&
    config.appId
  );
}

export function isAuthoritativeServerConfigured(config = BACKEND_SERVICE_CONFIG) {
  return Boolean(config && config.authoritativeServerUrl);
}
