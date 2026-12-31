/**
 * BIG TWO CLUB — Firebase Realtime Database Service (firebase-database.js)
 * Safe wrapper around `firebase/database` with connection status subscription.
 */

import { getDatabase, onValue, ref } from 'firebase/database';

export class FirebaseDatabaseService {
  constructor({ firebaseAppService, logger = null, sdk = null } = {}) {
    this._firebaseApp = firebaseAppService;
    this._logger = logger;
    this._sdk = sdk || { getDatabase, ref, onValue };
    this._db = null;
  }

  getDatabase() {
    if (this._db) return this._db;
    const app = this._firebaseApp?.getApp();
    if (!app) {
      this._logger?.debug('Firebase Realtime Database requested before configuration.');
      return null;
    }
    this._db = this._sdk.getDatabase(app);
    return this._db;
  }

  isAvailable() {
    return Boolean(this._firebaseApp?.getStatus().isReady);
  }

  subscribeConnection(callback) {
    const db = this.getDatabase();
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
