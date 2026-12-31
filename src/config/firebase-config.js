/**
 * BIG TWO CLUB — Firebase Client Configuration Reader (firebase-config.js)
 *
 * Reads Vite environment variables safely without inventing fake credentials.
 * Never commit real credentials or private service account keys to Git.
 */

import { getEnvironment } from './environment.js';

export const REQUIRED_FIREBASE_KEYS = Object.freeze([
  'apiKey',
  'authDomain',
  'databaseURL',
  'projectId',
  'appId',
]);

export function readFirebaseConfig(envOverrides = null) {
  const { raw } = getEnvironment(envOverrides);
  return Object.freeze({
    apiKey: String(raw.VITE_FIREBASE_API_KEY || '').trim(),
    authDomain: String(raw.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
    databaseURL: String(raw.VITE_FIREBASE_DATABASE_URL || '').trim(),
    projectId: String(raw.VITE_FIREBASE_PROJECT_ID || '').trim(),
    storageBucket: String(raw.VITE_FIREBASE_STORAGE_BUCKET || '').trim(),
    messagingSenderId: String(raw.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
    appId: String(raw.VITE_FIREBASE_APP_ID || '').trim(),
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
