/**
 * BIG TWO CLUB — Firebase Spark Web Config & Database Paths (firebase-config.js)
 *
 * 100% Free-Tier Architecture (Firebase Spark Plan + GitHub Pages):
 * - Public Firebase Web Config identifies the `big-two-club` project on static GitHub Pages.
 * - Actual security is strictly enforced by invisible Firebase Anonymous Auth + `database.rules.json`.
 * - Passing `envOverrides` (e.g. in unit tests) overrides defaults so offline/unconfigured fallback remains testable.
 */

import { getEnvironment } from './environment.js';

export const REQUIRED_FIREBASE_KEYS = Object.freeze([
  'apiKey',
  'databaseURL',
  'projectId',
  'appId',
]);

export const DB_PATHS = Object.freeze({
  PRESENCE: 'presence',
  ROOMS: 'rooms',
  MATCHES: 'matches',
  PRIVATE_HANDS: 'privateHands',
  ROOM_MESSAGES: 'roomMessages',
  MATCH_HISTORY: 'matchHistory',
});

/**
 * Public Firebase Spark web configuration for BIG TWO CLUB (`asia-southeast1`).
 * Safe to include in static frontend builds; security is enforced by `database.rules.json`.
 */
export const DEFAULT_SPARK_FIREBASE_CONFIG = Object.freeze({
  apiKey: 'AIzaSyA7wt0psUIfrNX2ZkMBXp0udoSmLhbnBaU',
  authDomain: 'big-two-club.firebaseapp.com',
  databaseURL: 'https://big-two-club-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'big-two-club',
  storageBucket: 'big-two-club.firebasestorage.app',
  messagingSenderId: '1037724941388',
  appId: '1:1037724941388:web:2935dfaf90e64780a688e9',
});

export function readFirebaseConfig(envOverrides = null) {
  const { raw } = getEnvironment(envOverrides);
  const useDefaults = envOverrides === null;
  const fallback = useDefaults ? DEFAULT_SPARK_FIREBASE_CONFIG : {};

  return Object.freeze({
    apiKey: String(raw.VITE_FIREBASE_API_KEY || fallback.apiKey || '').trim(),
    authDomain: String(raw.VITE_FIREBASE_AUTH_DOMAIN || fallback.authDomain || '').trim(),
    databaseURL: String(raw.VITE_FIREBASE_DATABASE_URL || fallback.databaseURL || '').trim(),
    projectId: String(raw.VITE_FIREBASE_PROJECT_ID || fallback.projectId || '').trim(),
    storageBucket: String(raw.VITE_FIREBASE_STORAGE_BUCKET || fallback.storageBucket || '').trim(),
    messagingSenderId: String(raw.VITE_FIREBASE_MESSAGING_SENDER_ID || fallback.messagingSenderId || '').trim(),
    appId: String(raw.VITE_FIREBASE_APP_ID || fallback.appId || '').trim(),
  });
}

export function validateFirebaseConfig(config = readFirebaseConfig()) {
  const missingKeys = REQUIRED_FIREBASE_KEYS.filter(
    (key) => !config || typeof config[key] !== 'string' || config[key].trim().length === 0
  );

  return Object.freeze({
    isConfigured: missingKeys.length === 0,
    missingKeys: Object.freeze(missingKeys),
  });
}
