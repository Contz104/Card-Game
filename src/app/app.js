/**
 * BIG TWO CLUB — Application Orchestrator (app.js)
 * Phase 1 Anonymous Guest Architecture (NO Firebase Auth, NO Login/Profile).
 */

import { ConfigManager } from '../config/config-manager.js';
import { EventBus } from '../core/event-bus.js';
import { StateManager } from '../core/state-manager.js';
import { ErrorHandler } from '../core/error-handler.js';
import { Logger } from '../core/logger.js';
import { FirebaseAppService, FIREBASE_STATUS } from '../services/firebase/firebase-app.js';
import { FirebaseDatabaseService } from '../services/firebase/firebase-database.js';
import { SessionManager } from '../services/session/session-manager.js';
import { RoomServiceBoundary } from '../services/room/room-service-boundary.js';
import { GameModeRegistry } from '../game-modes/registry/game-mode-registry.js';
import { MALAYSIAN_BIG_TWO_MODE } from '../game-modes/big-two/index.js';
import { AssetManager } from '../assets/asset-manager.js';
import { NotificationManager } from '../components/notification-manager.js';
import { LifecycleManager } from './lifecycle.js';
import { detectDeviceProfile } from '../utils/device-detection.js';
import { escapeHtml } from '../utils/formatters.js';
import { renderFoundationPage } from '../pages/foundation-page.js';

export class BigTwoClubApp {
  constructor({ envOverrides = null, firebaseSdk = null, storage = undefined } = {}) {
    this.configManager = new ConfigManager(envOverrides);
    this.config = this.configManager.getAll();

    this.logger = new Logger({
      namespace: 'BIG-TWO-CLUB',
      level: this.config.logLevel,
      isProduction: this.config.isProduction,
    });
    this.eventBus = new EventBus();
    this.errorHandler = new ErrorHandler({ logger: this.logger, eventBus: this.eventBus });
    this.notifications = new NotificationManager();

    this.sessionManager = new SessionManager({
      storage,
      ttlMs: this.config.sessionTtlMs,
      eventBus: this.eventBus,
      logger: this.logger.child('session'),
    });

    this.firebaseApp = new FirebaseAppService({
      logger: this.logger.child('firebase'),
      errorHandler: this.errorHandler,
      sdk: firebaseSdk,
    });
    this.databaseService = new FirebaseDatabaseService({
      firebaseAppService: this.firebaseApp,
      logger: this.logger.child('rtdb'),
    });
    this.roomService = new RoomServiceBoundary({
      databaseService: this.databaseService,
      sessionManager: this.sessionManager,
      logger: this.logger.child('room'),
    });

    this.gameModeRegistry = new GameModeRegistry({
      logger: this.logger.child('modes'),
      eventBus: this.eventBus,
    });
    this.assetManager = new AssetManager({ logger: this.logger.child('assets') });

    this.stateManager = new StateManager({
      appStatus: 'booting',
      firebaseStatus: FIREBASE_STATUS.UNINITIALIZED,
      session: null,
      sessionRestored: false,
      device: detectDeviceProfile(),
    });

    this.lifecycle = new LifecycleManager({
      stateManager: this.stateManager,
      sessionManager: this.sessionManager,
      eventBus: this.eventBus,
      errorHandler: this.errorHandler,
      logger: this.logger,
    });
  }

  async start({ rootEl = null, notificationRootEl = null, envOverrides = null } = {}) {
    this.logger.info(`Booting ${this.config.projectName} v${this.config.version} (${this.config.identityModel})`);

    // 1. Initialize Firebase Realtime Database (when env config is supplied)
    const fb = this.firebaseApp.initialize({ envOverrides });
    this.stateManager.update({ firebaseStatus: fb.status }, { source: 'startup:firebase' });

    // 2. Restore or create anonymous guest session locally
    const sessionInit = this.sessionManager.initializeSession();
    this.stateManager.update(
      { session: sessionInit.session, sessionRestored: sessionInit.restored },
      { source: 'startup:session' }
    );

    // 3. Register Malaysian Big Two in modular Game Mode Registry
    if (!this.gameModeRegistry.has(MALAYSIAN_BIG_TWO_MODE.id)) {
      this.gameModeRegistry.register(MALAYSIAN_BIG_TWO_MODE);
    }

    // 4. Preload core pixel-art assets
    await this.assetManager.preloadAll();

    // 5. Wire error notifications & render Phase 1 technical foundation shell
    this.eventBus.subscribe('error:reported', ({ userMessage }) => {
      this.notifications.error(userMessage);
    });

    const finalStatus = fb.status === FIREBASE_STATUS.INITIALIZED ? 'ready_firebase' : 'ready_local_foundation';
    this.stateManager.update({ appStatus: finalStatus }, { source: 'startup:complete' });

    if (rootEl) {
      this.notifications.attach(notificationRootEl);
      this.lifecycle.attach();
      this._renderShell(rootEl);
      this.stateManager.subscribe(() => this._renderMain(rootEl));
    }

    this.logger.info(`Phase 1 foundation ready (${finalStatus}).`);
    return {
      status: finalStatus,
      firebaseStatus: fb.status,
      session: sessionInit.session,
      sessionRestored: sessionInit.restored,
    };
  }

  _renderShell(rootEl) {
    const state = this.stateManager.getState();
    const isFbReady = state.firebaseStatus === FIREBASE_STATUS.INITIALIZED;

    rootEl.innerHTML = `
      <div class="app-shell">
        <header class="site-header" role="banner">
          <div class="site-header__inner">
            <div class="brand-lockup">
              <img
                src="${this.assetManager.getUrl('logoMark')}"
                alt="BIG TWO CLUB pixel-art emblem"
                class="pixel-art"
                width="36"
                height="36"
              />
              <div>
                <span class="brand-lockup__title">${escapeHtml(this.config.projectName)}</span>
                <span class="brand-lockup__sub">${escapeHtml(this.config.studio.toUpperCase())} · PHASE 1 FOUNDATION</span>
              </div>
            </div>

            <span id="firebase-status-pill" class="status-pill ${isFbReady ? 'status-pill--ready' : ''}">
              <span class="status-pill__dot" aria-hidden="true"></span>
              <span class="status-pill__label">${isFbReady ? 'RTDB Configured' : 'Local Foundation'}</span>
            </span>
          </div>
        </header>

        <main id="app-main" class="app-main" tabindex="-1"></main>

        <footer class="site-footer" role="contentinfo">
          <div class="site-footer__inner">
            <span>${escapeHtml(this.config.projectName)} · v${escapeHtml(this.config.version)}</span>
            <span>Anonymous Guest Architecture · No Login / No Accounts · Starless Studio</span>
          </div>
        </footer>
      </div>
    `;

    this._renderMain(rootEl);
  }

  _renderMain(rootEl) {
    const mainEl = rootEl.querySelector('#app-main');
    if (!mainEl) return;
    mainEl.innerHTML = renderFoundationPage({
      config: this.config,
      state: this.stateManager.getState(),
      gameModes: this.gameModeRegistry.listAllWithReservedSlots(),
      assetManager: this.assetManager,
    });
  }
}
