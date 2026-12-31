/**
 * BIG TWO CLUB — Firebase Realtime Database Wrapper (firebase-database.js)
 * Safely exposes RTDB instance and connection monitoring once Firebase is configured.
 */

import { getDatabase, onValue, ref } from 'firebase/database';

export class FirebaseDatabaseAdapter {
  constructor({ firebaseAppService, logger = null, sdk = null } = {}) {
    this._firebaseAppService = firebaseAppService;
    this._logger = logger;
    this._sdk = sdk || { getDatabase, ref, onValue };
    this._database = null;
  }

  getDatabaseInstance() {
    if (this._database) return this._database;
    const app = this._firebaseAppService?.getApp();
    if (!app) {
      this._logger?.debug('Firebase Realtime Database requested before Firebase App is configured.');
      return null;
    }
    this._database = this._sdk.getDatabase(app);
    return this._database;
  }

  isAvailable() {
    return Boolean(this._firebaseAppService?.getStatus().isReady);
  }

  subscribeConnectionStatus(callback) {
    const db = this.getDatabaseInstance();
    if (!db) {
      callback(false);
      return () => {};
    }
    const connectedRef = this._sdk.ref(db, '.info/connected');
    return this._sdk.onValue(connectedRef, (snap) => {
      callback(Boolean(snap.val()));
    });
  }
}
