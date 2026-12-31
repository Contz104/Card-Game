/**
 * BIG TWO CLUB — Application Core Orchestrator (app.js)
 *
 * Preserves the Phase 1 9-step startup sequence while integrating Phase 2 UI:
 * Branded LoadingScreen, SettingsStore, complete Main Menu & all Phase 2 screens.
 */

import { APP_ROUTES, createAppConfig } from '../config/app-config.js';
import { getEnvironment } from '../config/environment.js';
import { Logger } from '../core/logger.js';
import { EventBus } from '../core/event-bus.js';
import { StateManager } from '../core/state-manager.js';
import { ErrorHandler } from '../core/error-handler.js';
import { FirebaseAppService, FIREBASE_INIT_STATUS } from '../services/firebase/firebase-app.js';
import { FirebaseAuthAdapter } from '../services/firebase/firebase-auth.js';
import { FirebaseDatabaseAdapter } from '../services/firebase/firebase-database.js';
import { AuthenticationService } from '../services/authentication-service.js';
import { RoomService } from '../services/room-service.js';
import { MatchService } from '../services/match-service.js';
import { SettingsStore } from '../services/settings-store.js';
import { GameModeRegistry } from '../game-modes/game-mode-registry.js';
import { BIG_TWO_GAME_MODE } from '../game-modes/big-two/index.js';
import { AssetManager } from '../assets/asset-manager.js';
import { ToastManager } from '../components/notifications/toast.js';
import { ModalManager } from '../components/modals/modal.js';
import { LoadingScreen } from '../components/loading/loading-screen.js';
import { NavigationManager } from './navigation.js';
import { LifecycleManager } from './lifecycle.js';
import { detectDeviceProfile } from '../utils/device-detection.js';
import { escapeHtml } from '../utils/formatters.js';

import { renderHomePage } from '../pages/home/home-page.js';
import { renderPlayOnlinePage } from '../pages/play-online/play-online-page.js';
import { renderCreateRoomPage } from '../pages/create-room/create-room-page.js';
import { renderJoinRoomPage } from '../pages/join-room/join-room-page.js';
import { renderLobbyPage } from '../pages/lobby/lobby-page.js';
import { renderGamePage } from '../pages/game/game-page.js';
import { renderProfilePage } from '../pages/profile/profile-page.js';
import { renderHistoryPage } from '../pages/history/history-page.js';
import { renderSettingsPage } from '../pages/settings/settings-page.js';
import { renderHelpPage } from '../pages/help/help-page.js';

export class BigTwoClubApp {
  constructor({ envOverrides = null, firebaseSdk = null, storage = undefined } = {}) {
    // 1. Load application configuration
    this.env = getEnvironment(envOverrides);
    this.config = createAppConfig(envOverrides);

    // 2. Initialize application core
    this.logger = new Logger({
      namespace: 'BIG-TWO-CLUB',
      level: this.env.logLevel,
      isProduction: this.env.isProduction,
    });
    this.eventBus = new EventBus();
    this.errorHandler = new ErrorHandler({ logger: this.logger, eventBus: this.eventBus });
    this.settingsStore = new SettingsStore({ storage, eventBus: this.eventBus });
    this.stateManager = new StateManager({
      appStatus: 'booting',
      firebaseStatus: FIREBASE_INIT_STATUS.UNINITIALIZED,
      browserOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
      activeRoute: APP_ROUTES.HOME,
      device: detectDeviceProfile(),
      player: {
        authenticated: false,
        userId: null,
        username: 'Guest Player',
        avatarId: 'avatarGuest',
      },
    });
    this.lifecycle = new LifecycleManager({
      stateManager: this.stateManager,
      eventBus: this.eventBus,
      errorHandler: this.errorHandler,
      logger: this.logger,
    });

    this.firebaseApp = new FirebaseAppService({
      logger: this.logger.child('firebase'),
      errorHandler: this.errorHandler,
      sdk: firebaseSdk,
    });
    this.firebaseAuth = new FirebaseAuthAdapter({
      firebaseAppService: this.firebaseApp,
      logger: this.logger.child('firebase-auth'),
    });
    this.firebaseDatabase = new FirebaseDatabaseAdapter({
      firebaseAppService: this.firebaseApp,
      logger: this.logger.child('firebase-db'),
    });

    this.authService = null;
    this.roomService = null;
    this.matchService = null;
    this.gameModeRegistry = null;
    this.assetManager = null;
    this.navigation = null;
    this.toastManager = new ToastManager();
    this.modalManager = new ModalManager();
    this.loadingScreen = new LoadingScreen({ totalSteps: 9 });
    this._bootStepsCompleted = [];
  }

  async start({ rootEl = null, toastRootEl = null, modalRootEl = null, envOverrides = null } = {}) {
    try {
      if (rootEl) {
        this.settingsStore.applyToDocument();
        this.loadingScreen.mount();
      }

      this._bootStepsCompleted = ['1:config-loaded', '2:core-initialized'];
      this.loadingScreen.updateProgress(2, 'Core systems initialized...');
      this.logger.info(`Starting ${this.config.projectName} v${this.config.version} (${this.config.environment})`);

      // 3. Initialize Firebase when configured
      const fbResult = this.firebaseApp.initialize({ envOverrides });
      this.stateManager.update({ firebaseStatus: fbResult.status }, { source: 'startup:firebase' });
      this._bootStepsCompleted.push('3:firebase-checked');
      this.loadingScreen.updateProgress(3, 'Checked Firebase configuration...');

      // 4. Initialize core services
      this.authService = new AuthenticationService({
        firebaseAuthAdapter: this.firebaseAuth,
        stateManager: this.stateManager,
        logger: this.logger.child('auth-service'),
      });
      this.roomService = new RoomService({
        firebaseDatabaseAdapter: this.firebaseDatabase,
        logger: this.logger.child('room-service'),
      });
      this.matchService = new MatchService({
        firebaseDatabaseAdapter: this.firebaseDatabase,
        logger: this.logger.child('match-service'),
      });
      this._bootStepsCompleted.push('4:services-initialized');
      this.loadingScreen.updateProgress(4, 'Prepared club services...');

      // 5. Register available/planned game modes
      this.gameModeRegistry = new GameModeRegistry({
        logger: this.logger.child('modes'),
        eventBus: this.eventBus,
      });
      this.gameModeRegistry.register(BIG_TWO_GAME_MODE);
      this._bootStepsCompleted.push('5:game-modes-registered');
      this.loadingScreen.updateProgress(5, 'Registered Malaysian Big Two...');

      // 6. Initialize asset management
      this.assetManager = new AssetManager({ logger: this.logger.child('assets') });
      await this.assetManager.preloadCoreAssets();
      this._bootStepsCompleted.push('6:assets-initialized');
      this.loadingScreen.updateProgress(6, 'Loaded pixel-art assets...');

      // 7. Initialize application navigation
      this.navigation = new NavigationManager({ eventBus: this.eventBus });
      this._registerRoutes();
      this.eventBus.subscribe('navigation:changed', ({ route }) => {
        this.stateManager.update({ activeRoute: route }, { source: 'navigation' });
      });
      this.eventBus.subscribe('error:reported', ({ userMessage }) => {
        this.toastManager.error(userMessage);
      });
      this._bootStepsCompleted.push('7:navigation-initialized');
      this.loadingScreen.updateProgress(7, 'Wired navigation routes...');

      // 8. Render the initial application shell
      if (rootEl) {
        this.toastManager.attach(toastRootEl);
        this.modalManager.attach(modalRootEl);
        this.lifecycle.attachBrowserListeners();
        this._renderShell(rootEl);
        this.navigation.mount({
          mountEl: rootEl.querySelector('#app-main'),
          desktopNavEl: rootEl.querySelector('#desktop-nav-list'),
          mobileNavEl: rootEl.querySelector('#mobile-nav-list'),
        });
      }
      this._bootStepsCompleted.push('8:shell-rendered');
      this.loadingScreen.updateProgress(8, 'Rendered club interface...');

      // 9. Display appropriate application status
      const finalStatus =
        fbResult.status === FIREBASE_INIT_STATUS.INITIALIZED ? 'ready_firebase' : 'ready_local_foundation';
      this.stateManager.update({ appStatus: finalStatus }, { source: 'startup:complete' });
      if (rootEl) {
        this._updateStatusIndicator(rootEl);
        this.loadingScreen.updateProgress(9, 'Ready!');
        this.loadingScreen.hide();
      }
      this._bootStepsCompleted.push('9:status-displayed');
      this.logger.info(`Startup sequence completed (${finalStatus}).`);

      return {
        status: finalStatus,
        firebaseStatus: fbResult.status,
        steps: [...this._bootStepsCompleted],
      };
    } catch (error) {
      const normalized = this.errorHandler.handle(error, { context: 'app:start' });
      this.loadingScreen.showError(normalized.userMessage);
      throw normalized;
    }
  }

  _registerRoutes() {
    const pageCtx = {
      config: this.config,
      stateManager: this.stateManager,
      settingsStore: this.settingsStore,
      gameModeRegistry: this.gameModeRegistry,
      assetManager: this.assetManager,
      authService: this.authService,
      roomService: this.roomService,
      matchService: this.matchService,
      toastManager: this.toastManager,
      modalManager: this.modalManager,
      navigation: this.navigation,
    };

    this.navigation.registerView(APP_ROUTES.HOME, () => renderHomePage(pageCtx));
    this.navigation.registerView(APP_ROUTES.PLAY_ONLINE, () => renderPlayOnlinePage(pageCtx));
    this.navigation.registerView(APP_ROUTES.CREATE_ROOM, () => renderCreateRoomPage(pageCtx));
    this.navigation.registerView(APP_ROUTES.JOIN_ROOM, () => renderJoinRoomPage(pageCtx));
    this.navigation.registerView(APP_ROUTES.LOBBY, () => renderLobbyPage(pageCtx));
    this.navigation.registerView(APP_ROUTES.GAME_MODES, () => renderGamePage(pageCtx));
    this.navigation.registerView(APP_ROUTES.GAME, () => renderGamePage(pageCtx));
    this.navigation.registerView(APP_ROUTES.PROFILE, () => renderProfilePage(pageCtx));
    this.navigation.registerView(APP_ROUTES.HISTORY, () => renderHistoryPage(pageCtx));
    this.navigation.registerView(APP_ROUTES.SETTINGS, () => renderSettingsPage(pageCtx));
    this.navigation.registerView(APP_ROUTES.HELP, () => renderHelpPage(pageCtx));
  }

  _renderShell(rootEl) {
    const state = this.stateManager.getState();
    const avatarSrc = this.assetManager.getPath(state.player.avatarId);

    rootEl.innerHTML = `
      <div class="app-shell">
        <header class="site-header" role="banner">
          <div class="site-header__inner">
            <a href="#home" class="brand-lockup" data-route="${APP_ROUTES.HOME}" aria-label="${escapeHtml(this.config.projectName)} Main Menu">
              <img
                src="${this.assetManager.getPath('logoMark')}"
                alt="BIG TWO CLUB compact pixel-art logo"
                class="brand-lockup__logo pixel-art"
                width="38"
                height="38"
              />
              <div class="brand-lockup__text">
                <span class="brand-lockup__title">${escapeHtml(this.config.projectName)}</span>
                <span class="brand-lockup__sub">${escapeHtml(this.config.studio.toUpperCase())}</span>
              </div>
            </a>

            <nav class="primary-nav" aria-label="Primary Navigation">
              <ul class="primary-nav__list" id="desktop-nav-list"></ul>
            </nav>

            <div class="header-status">
              <span id="app-status-pill" class="status-pill" title="Backend configuration status">
                <span class="status-pill__dot" aria-hidden="true"></span>
                <span class="status-pill__label">Initializing</span>
              </span>
              <button
                type="button"
                class="status-pill"
                data-route="${APP_ROUTES.PROFILE}"
                aria-label="Open player profile"
                style="cursor: pointer;"
              >
                <img src="${avatarSrc}" alt="" width="20" height="20" class="pixel-art" />
                <span class="status-pill__label">${escapeHtml(state.player.username)}</span>
              </button>
            </div>
          </div>
        </header>

        <main id="app-main" class="app-main" tabindex="-1" aria-live="polite"></main>

        <footer class="site-footer" role="contentinfo">
          <div class="site-footer__inner">
            <span>${escapeHtml(this.config.projectName)} · v${escapeHtml(this.config.version)} (Phase ${escapeHtml(this.config.phase)})</span>
            <span>${escapeHtml(this.config.studio)} · Social Play Only · <a href="#help" data-route="${APP_ROUTES.HELP}" class="text-gold">Rules &amp; Help</a></span>
          </div>
        </footer>

        <nav class="mobile-nav" aria-label="Mobile Navigation">
          <ul class="mobile-nav__list" id="mobile-nav-list"></ul>
        </nav>
      </div>
    `;
  }

  _updateStatusIndicator(rootEl) {
    const pill = rootEl.querySelector('#app-status-pill');
    if (!pill) return;
    const state = this.stateManager.getState();
    const label = pill.querySelector('.status-pill__label');

    pill.classList.remove('status-pill--ready', 'status-pill--error');
    if (state.firebaseStatus === FIREBASE_INIT_STATUS.INITIALIZED) {
      pill.classList.add('status-pill--ready');
      if (label) label.textContent = 'Firebase Ready';
    } else if (state.firebaseStatus === FIREBASE_INIT_STATUS.ERROR) {
      pill.classList.add('status-pill--error');
      if (label) label.textContent = 'Firebase Error';
    } else {
      if (label) label.textContent = 'Local Preview';
    }
  }
}
