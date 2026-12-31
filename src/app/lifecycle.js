/**
 * BIG TWO CLUB — Application Lifecycle Manager (lifecycle.js)
 * Phase 3: Detects browser online/offline transitions, updates guest session status,
 * and triggers reconnection state cleanly when returning online.
 */

import { detectDeviceProfile } from '../utils/device-detection.js';
import { CONNECTION_STATUS } from '../services/session/session-manager.js';
import { ERROR_CATEGORIES } from '../core/error-handler.js';

export class LifecycleManager {
  constructor({ stateManager, sessionManager, eventBus, errorHandler, notifications = null, logger } = {}) {
    this._state = stateManager;
    this._sessions = sessionManager;
    this._eventBus = eventBus;
    this._errorHandler = errorHandler;
    this._notifications = notifications;
    this._logger = logger;
    this._cleanups = [];
  }

  attach() {
    if (typeof window === 'undefined') return;

    const onResize = () => {
      const device = detectDeviceProfile(window);
      this._state.update({ device }, { source: 'lifecycle:resize' });
      this._eventBus.emit('viewport:changed', device);
    };

    const onOnline = () => {
      const current = this._sessions.getSession();
      if (current?.currentRoom) {
        this._sessions.prepareReconnection();
        this._notifications?.info('Connection restored — preparing room reconnection.');
      } else {
        const updated = this._sessions.setConnectionStatus(CONNECTION_STATUS.ONLINE);
        this._state.update({ session: updated }, { source: 'lifecycle:online' });
        this._notifications?.success('Back online.');
      }
      this._eventBus.emit('network:online');
    };

    const onOffline = () => {
      const updated = this._sessions.setConnectionStatus(CONNECTION_STATUS.OFFLINE);
      this._state.update({ session: updated }, { source: 'lifecycle:offline' });
      this._notifications?.warning('Network disconnected. Your guest session is preserved locally.');
      this._eventBus.emit('network:offline');
    };

    const onError = (event) => {
      this._errorHandler.handle(event.error || event.message, {
        context: 'window:error',
        category: ERROR_CATEGORIES.APPLICATION,
      });
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('error', onError);

    this._cleanups.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('error', onError);
    });

    this._logger?.debug('Lifecycle listeners attached.');
  }

  destroy() {
    while (this._cleanups.length > 0) {
      this._cleanups.pop()();
    }
  }
}
