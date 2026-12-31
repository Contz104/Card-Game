/**
 * BIG TWO CLUB — Firebase Spark Connection & Invisible Anonymous Guest Auth (spark-connection.js)
 *
 * 100% Free Spark Plan architecture for GitHub Pages:
 * - Invisible `signInAnonymously()` (NO registration, NO login UI, NO logout, NO profiles).
 * - Real-time `.info/connected` status & `.info/serverTimeOffset` server-clock sync.
 * - Automatic `presence/{uid}` tracking with `onDisconnect()`.
 */

import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
} from 'firebase/database';
import { DB_PATHS } from '../../config/firebase-config.js';

export const SPARK_CONN_STATUS = Object.freeze({
  DISCONNECTED: 'DISCONNECTED',
  CONNECTING: 'CONNECTING',
  CONNECTED: 'CONNECTED',
  CONNECTION_ERROR: 'CONNECTION_ERROR',
});

export class SparkFirebaseConnection {
  constructor({ firebaseAppService, eventBus = null, logger = null } = {}) {
    this._firebaseApp = firebaseAppService;
    this._eventBus = eventBus;
    this._logger = logger;

    this._auth = null;
    this._db = null;
    this._uid = null;
    this._status = SPARK_CONN_STATUS.DISCONNECTED;
    this._serverTimeOffset = 0;
    this._unsubConnected = null;
    this._unsubOffset = null;
    this._authPromise = null;
  }

  isAvailable() {
    return Boolean(this._firebaseApp?.getStatus?.().isReady && this._firebaseApp?.getApp?.());
  }

  getUid() {
    return this._uid;
  }

  getStatus() {
    return this._status;
  }

  getServerNow() {
    return Date.now() + this._serverTimeOffset;
  }

  getDatabase() {
    if (!this.isAvailable()) return null;
    if (!this._db) {
      this._db = getDatabase(this._firebaseApp.getApp());
    }
    return this._db;
  }

  _setStatus(next) {
    if (this._status === next) return;
    this._status = next;
    this._eventBus?.emit('spark:connection', { status: next, uid: this._uid });
  }

  /**
   * Silently ensures an invisible Firebase Anonymous UID so RTDB security rules (`auth.uid`)
   * protect rooms, private hands, and chat without any account or login screen.
   */
  async ensureAnonymousAuth() {
    if (!this.isAvailable()) {
      this._setStatus(SPARK_CONN_STATUS.DISCONNECTED);
      return null;
    }
    if (this._uid) return this._uid;
    if (this._authPromise) return this._authPromise;

    this._setStatus(SPARK_CONN_STATUS.CONNECTING);
    const app = this._firebaseApp.getApp();
    this._auth = getAuth(app);

    this._authPromise = new Promise((resolve, reject) => {
      const unsub = onAuthStateChanged(
        this._auth,
        async (user) => {
          unsub();
          try {
            if (user?.uid) {
              this._uid = user.uid;
            } else {
              const cred = await signInAnonymously(this._auth);
              this._uid = cred.user.uid;
            }
            this._startRealtimeMonitors();
            this._setStatus(SPARK_CONN_STATUS.CONNECTED);
            this._logger?.info(`Spark anonymous guest ready (${this._uid.slice(0, 8)}…).`);
            resolve(this._uid);
          } catch (err) {
            this._setStatus(SPARK_CONN_STATUS.CONNECTION_ERROR);
            this._logger?.warn('Firebase Anonymous Auth failed:', err?.code || err?.message);
            reject(err);
          } finally {
            this._authPromise = null;
          }
        },
        (err) => {
          unsub();
          this._setStatus(SPARK_CONN_STATUS.CONNECTION_ERROR);
          this._authPromise = null;
          reject(err);
        }
      );
    });

    return this._authPromise;
  }

  _startRealtimeMonitors() {
    const db = this.getDatabase();
    if (!db || !this._uid) return;

    if (!this._unsubOffset) {
      this._unsubOffset = onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
        const val = snap.val();
        if (typeof val === 'number') this._serverTimeOffset = val;
      });
    }

    if (!this._unsubConnected) {
      const presRef = ref(db, `${DB_PATHS.PRESENCE}/${this._uid}`);
      this._unsubConnected = onValue(ref(db, '.info/connected'), (snap) => {
        const isConn = Boolean(snap.val());
        if (isConn) {
          this._setStatus(SPARK_CONN_STATUS.CONNECTED);
          try {
            onDisconnect(presRef).set({ online: false, lastSeen: serverTimestamp() });
            set(presRef, { online: true, lastSeen: serverTimestamp() });
          } catch {
            // Presence rules might not be published yet; keep silent
          }
        } else {
          this._setStatus(SPARK_CONN_STATUS.DISCONNECTED);
        }
      });
    }
  }

  dispose() {
    this._unsubConnected?.();
    this._unsubOffset?.();
    this._unsubConnected = null;
    this._unsubOffset = null;
  }
}
