/**
 * BIG TWO CLUB — Firebase App Initialization Module (firebase-app.js)
 *
 * Uses official Firebase modular SDK (`firebase/app`).
 * - Handles missing environment configuration gracefully (never invents credentials).
 * - Prevents duplicate Firebase app initialization using `getApps()` / singleton caching.
 * - Reports explicit initialization status so the UI never pretends Firebase is connected.
 */

import { getApps, initializeApp } from 'firebase/app';
import { readFirebaseConfig, validateFirebaseConfig } from '../../config/firebase-config.js';
import { ERROR_CATEGORIES } from '../../core/error-handler.js';

export const FIREBASE_INIT_STATUS = Object.freeze({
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
    this._status = FIREBASE_INIT_STATUS.UNINITIALIZED;
    this._missingKeys = [];
    this._lastError = null;
  }

  initialize({ config = null, envOverrides = null, appName = 'big-two-club' } = {}) {
    // Prevent duplicate initialization on the same service instance
    if (this._app && this._status === FIREBASE_INIT_STATUS.INITIALIZED) {
      this._logger?.debug('Firebase app already initialized; reusing existing instance.');
      return {
        status: this._status,
        app: this._app,
        reused: true,
        missingKeys: [],
      };
    }

    const activeConfig = config || readFirebaseConfig(envOverrides);
    const validation = validateFirebaseConfig(activeConfig);

    if (!validation.isConfigured) {
      this._status = FIREBASE_INIT_STATUS.NOT_CONFIGURED;
      this._missingKeys = [...validation.missingKeys];
      this._logger?.info(
        `Firebase configuration not supplied (missing: ${validation.missingKeys.join(', ')}). Running in local foundation mode.`
      );
      return {
        status: this._status,
        app: null,
        reused: false,
        missingKeys: [...this._missingKeys],
      };
    }

    try {
      const existingApps = this._sdk.getApps();
      const matching = existingApps.find((candidate) => candidate.name === appName);
      if (matching) {
        this._app = matching;
        this._status = FIREBASE_INIT_STATUS.INITIALIZED;
        this._missingKeys = [];
        this._logger?.debug(`Reusing already registered Firebase app "${appName}".`);
        return {
          status: this._status,
          app: this._app,
          reused: true,
          missingKeys: [],
        };
      }

      this._app = this._sdk.initializeApp(activeConfig, appName);
      this._status = FIREBASE_INIT_STATUS.INITIALIZED;
      this._missingKeys = [];
      this._lastError = null;
      this._logger?.info(`Firebase client SDK initialized for project "${activeConfig.projectId}".`);
      return {
        status: this._status,
        app: this._app,
        reused: false,
        missingKeys: [],
      };
    } catch (error) {
      this._status = FIREBASE_INIT_STATUS.ERROR;
      this._lastError = error;
      this._errorHandler?.handle(error, {
        context: 'firebase-app:initialize',
        category: ERROR_CATEGORIES.FIREBASE,
      });
      return {
        status: this._status,
        app: null,
        reused: false,
        missingKeys: [],
        error,
      };
    }
  }

  getApp() {
    return this._app;
  }

  getStatus() {
    return {
      status: this._status,
      isReady: this._status === FIREBASE_INIT_STATUS.INITIALIZED && Boolean(this._app),
      missingKeys: [...this._missingKeys],
      lastError: this._lastError ? this._lastError.message : null,
    };
  }
}
