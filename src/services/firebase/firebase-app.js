/**
 * BIG TWO CLUB — Firebase App Initialization Service (firebase-app.js)
 *
 * Uses `firebase/app` ONLY for Firebase Realtime Database connectivity.
 * NO Firebase Authentication is imported or used (Anonymous Guest architecture).
 * Prevents duplicate app initialization and handles missing env credentials safely.
 */

import { getApps, initializeApp } from 'firebase/app';
import { readFirebaseConfig, validateFirebaseConfig } from '../../config/firebase-config.js';
import { ERROR_CATEGORIES } from '../../core/error-handler.js';

export const FIREBASE_STATUS = Object.freeze({
  UNINITIALIZED: 'uninitialized',
  NOT_CONFIGURED: 'not_configured',
  INITIALIZED: 'initialized',
  ERROR: 'error',
});

export class FirebaseAppService {
  constructor({ logger = null, errorHandler = null, sdk = null } = {}) {
    this._logger = logger;
    this._errorHandler = errorHandler;
    this._sdk = sdk || { getApps, initializeApp };
    this._app = null;
    this._status = FIREBASE_STATUS.UNINITIALIZED;
    this._missingKeys = [];
  }

  initialize({ config = null, envOverrides = null, appName = 'big-two-club' } = {}) {
    if (this._app && this._status === FIREBASE_STATUS.INITIALIZED) {
      return { status: this._status, app: this._app, reused: true, missingKeys: [] };
    }

    const activeConfig = config || readFirebaseConfig(envOverrides);
    const validation = validateFirebaseConfig(activeConfig);

    if (!validation.isConfigured) {
      this._status = FIREBASE_STATUS.NOT_CONFIGURED;
      this._missingKeys = [...validation.missingKeys];
      this._logger?.info(
        `Firebase Realtime Database config missing (${validation.missingKeys.join(', ')}). Running in local foundation mode.`
      );
      return { status: this._status, app: null, reused: false, missingKeys: [...this._missingKeys] };
    }

    try {
      const existing = this._sdk.getApps().find((a) => a.name === appName);
      if (existing) {
        this._app = existing;
        this._status = FIREBASE_STATUS.INITIALIZED;
        this._missingKeys = [];
        return { status: this._status, app: this._app, reused: true, missingKeys: [] };
      }

      this._app = this._sdk.initializeApp(activeConfig, appName);
      this._status = FIREBASE_STATUS.INITIALIZED;
      this._missingKeys = [];
      this._logger?.info(`Firebase Realtime Database app initialized (${activeConfig.projectId}).`);
      return { status: this._status, app: this._app, reused: false, missingKeys: [] };
    } catch (error) {
      this._status = FIREBASE_STATUS.ERROR;
      this._errorHandler?.handle(error, {
        context: 'firebase-app:initialize',
        category: ERROR_CATEGORIES.FIREBASE,
      });
      return { status: this._status, app: null, reused: false, missingKeys: [], error };
    }
  }

  getApp() {
    return this._app;
  }

  getStatus() {
    return {
      status: this._status,
      isReady: this._status === FIREBASE_STATUS.INITIALIZED && Boolean(this._app),
      missingKeys: [...this._missingKeys],
    };
  }
}
