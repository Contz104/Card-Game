/**
 * BIG TWO CLUB — Firebase Authentication Wrapper (firebase-auth.js)
 * Safely exposes Firebase Auth only when the Firebase app is initialized.
 */

import { getAuth } from 'firebase/auth';

export class FirebaseAuthAdapter {
  constructor({ firebaseAppService, logger = null, sdk = null } = {}) {
    this._firebaseAppService = firebaseAppService;
    this._logger = logger;
    this._sdk = sdk || { getAuth };
    this._auth = null;
  }

  getAuthInstance() {
    if (this._auth) return this._auth;
    const app = this._firebaseAppService?.getApp();
    if (!app) {
      this._logger?.debug('Firebase Auth requested before Firebase App is configured.');
      return null;
    }
    this._auth = this._sdk.getAuth(app);
    return this._auth;
  }

  isAvailable() {
    return Boolean(this._firebaseAppService?.getStatus().isReady);
  }
}
