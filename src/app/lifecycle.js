/**
 * BIG TWO CLUB — Application Lifecycle Manager (lifecycle.js)
 * Handles global window errors, viewport updates, and clean startup/shutdown hooks.
 */

import { detectDeviceProfile } from '../utils/device-detection.js';
import { ERROR_CATEGORIES } from '../core/error-handler.js';

export class LifecycleManager {
  constructor({ stateManager, eventBus, errorHandler, logger } = {}) {
    this._state = stateManager;
    this._eventBus = eventBus;
    this._errorHandler = errorHandler;
    this._logger = logger;
    this._cleanups = [];
  }

  attachBrowserListeners() {
    if (typeof window === 'undefined') return;

    const onResize = () => {
      const device = detectDeviceProfile(window);
      this._state.update({ device }, { source: 'lifecycle:resize' });
      this._eventBus.emit('viewport:changed', device);
    };

    const onOnline = () => {
      this._state.update({ browserOnline: true }, { source: 'lifecycle:online' });
      this._eventBus.emit('network:online');
    };

    const onOffline = () => {
      this._state.update({ browserOnline: false }, { source: 'lifecycle:offline' });
      this._eventBus.emit('network:offline');
    };

    const onUnhandledError = (event) => {
      this._errorHandler.handle(event.error || event.message, {
        context: 'window:error',
        category: ERROR_CATEGORIES.APPLICATION,
      });
    };

    const onUnhandledRejection = (event) => {
      this._errorHandler.handle(event.reason, {
        context: 'window:unhandledrejection',
        category: ERROR_CATEGORIES.APPLICATION,
      });
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('error', onUnhandledError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    this._cleanups.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('error', onUnhandledError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    });

    this._logger?.debug('Lifecycle browser listeners attached.');
  }

  destroy() {
    while (this._cleanups.length > 0) {
      const fn = this._cleanups.pop();
      fn();
    }
    this._logger?.info('Application lifecycle listeners cleaned up.');
  }
}
