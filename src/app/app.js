/**
 * BIG TWO CLUB — Application Orchestrator (app.js)
 * Phase 4: Integrates real-time RoomService, 4-seat Lobby, automatic reconnection,
 * and Lobby -> Game transition onto Phase 1–3 Anonymous Guest architecture.
 */

import { ConfigManager } from '../config/config-manager.js';
import { EventBus } from '../core/event-bus.js';
import { StateManager } from '../core/state-manager.js';
import { ErrorHandler } from '../core/error-handler.js';
import { Logger } from '../core/logger.js';
import { FirebaseAppService, FIREBASE_STATUS } from '../services/firebase/firebase-app.js';
import { FirebaseDatabaseService } from '../services/firebase/firebase-database.js';
import { SESSION_EVENTS, SessionManager } from '../services/session/session-manager.js';
import { PlayerNameManager } from '../services/session/player-name-manager.js';
import { FirebaseSessionSyncService } from '../services/session/firebase-session-sync.js';
import { SettingsManager } from '../services/settings/settings-manager.js';
import { RoomService } from '../services/room/room-service.js';
import { GameModeRegistry } from '../game-modes/registry/game-mode-registry.js';
import { MALAYSIAN_BIG_TWO_MODE } from '../game-modes/big-two/index.js';
import { AssetManager } from '../assets/asset-manager.js';
import { NotificationManager } from '../components/notification-manager.js';
import { LoadingScreen } from '../components/loading-screen.js';
import { ConfirmationModal } from '../components/confirmation-modal.js';
import { CreateRoomModal } from '../components/create-room-modal.js';
import { JoinRoomModal } from '../components/join-room-modal.js';
import { SettingsModal } from '../components/settings-modal.js';
import { SessionExpiredNotification } from '../components/session-expired-notification.js';
import { createSessionErrorMessage } from '../components/session-error-message.js';
import { renderGuestSessionStatus } from '../components/guest-session-status.js';
import { renderHeaderMarkup, renderMobileNavMarkup, syncActiveNav } from '../components/responsive-navigation.js';
import { renderMainMenu } from '../components/main-menu.js';
import { renderGameModesPage } from '../pages/game-modes-page.js';
import { renderHelpRulesPage } from '../pages/help-rules-page.js';
import { renderLobbyPage } from '../pages/lobby-page.js';
import { renderGamePlaceholderPage } from '../pages/game-placeholder-page.js';
import { LifecycleManager } from './lifecycle.js';
import { detectDeviceProfile } from '../utils/device-detection.js';
import { escapeHtml } from '../utils/formatters.js';

const VALID_ROUTES = new Set(['home', 'game-modes', 'help', 'lobby', 'game']);

export class BigTwoClubApp {
  constructor({ envOverrides = null, firebaseSdk = null, storage = undefined, roomApiBaseUrl = null } = {}) {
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
    this.settingsManager = new SettingsManager({ storage, eventBus: this.eventBus });

    this.sessionManager = new SessionManager({
      storage,
      ttlMs: this.config.sessionTtlMs,
      eventBus: this.eventBus,
      logger: this.logger.child('session'),
    });
    this.playerNameManager = new PlayerNameManager({
      sessionManager: this.sessionManager,
      eventBus: this.eventBus,
      logger: this.logger.child('player-name'),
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
    this.sessionSync = new FirebaseSessionSyncService({
      databaseService: this.databaseService,
      logger: this.logger.child('session-sync'),
    });
    this.roomService = new RoomService({
      apiBaseUrl: roomApiBaseUrl,
      sessionManager: this.sessionManager,
      databaseService: this.databaseService,
      eventBus: this.eventBus,
      logger: this.logger.child('room'),
    });

    this.gameModeRegistry = new GameModeRegistry({
      logger: this.logger.child('modes'),
      eventBus: this.eventBus,
    });
    this.assetManager = new AssetManager({ logger: this.logger.child('assets') });

    this.loadingScreen = new LoadingScreen({ totalSteps: 5, assetManager: this.assetManager });
    this.confirmationModal = new ConfirmationModal();
    this.sessionExpiredNotification = new SessionExpiredNotification({
      eventBus: this.eventBus,
      sessionManager: this.sessionManager,
      notifications: this.notifications,
    });

    this.createRoomModal = new CreateRoomModal({
      sessionManager: this.sessionManager,
      playerNameManager: this.playerNameManager,
      roomService: this.roomService,
      gameModeRegistry: this.gameModeRegistry,
      notifications: this.notifications,
      onRoomEntered: () => this.navigate('lobby'),
    });
    this.joinRoomModal = new JoinRoomModal({
      sessionManager: this.sessionManager,
      playerNameManager: this.playerNameManager,
      roomService: this.roomService,
      notifications: this.notifications,
      onRoomEntered: () => this.navigate('lobby'),
    });
    this.settingsModal = new SettingsModal({
      settingsManager: this.settingsManager,
      notifications: this.notifications,
      confirmationModal: this.confirmationModal,
    });

    this.stateManager = new StateManager({
      appStatus: 'booting',
      firebaseStatus: FIREBASE_STATUS.UNINITIALIZED,
      activeRoute: 'home',
      session: null,
      sessionRestored: false,
      activeRoom: null,
      device: detectDeviceProfile(),
    });

    this.lifecycle = new LifecycleManager({
      stateManager: this.stateManager,
      sessionManager: this.sessionManager,
      eventBus: this.eventBus,
      errorHandler: this.errorHandler,
      notifications: this.notifications,
      logger: this.logger,
    });

    this._rootEl = null;
  }

  resolveRoute(rawHash) {
    const cleaned = String(rawHash || '').replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    return VALID_ROUTES.has(cleaned) ? cleaned : 'home';
  }

  navigate(route, { updateHash = true } = {}) {
    const resolved = this.resolveRoute(route);
    this.stateManager.update({ activeRoute: resolved }, { source: 'navigation' });
    if (updateHash && typeof window !== 'undefined' && window.location.hash !== `#${resolved}`) {
      window.location.hash = `#${resolved}`;
    }
    this._renderRoute(resolved);
    syncActiveNav(resolved);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
    this.eventBus.emit('navigation:changed', { route: resolved });
  }

  openModal(modalName) {
    this.createRoomModal.close();
    this.joinRoomModal.close();
    this.settingsModal.close();

    if (modalName === 'create-room') this.createRoomModal.open();
    else if (modalName === 'join-room') this.joinRoomModal.open();
    else if (modalName === 'settings') this.settingsModal.open();
  }

  async start({
    rootEl = null,
    notificationRootEl = null,
    modalRootEl = null,
    confirmModalRootEl = null,
    envOverrides = null,
  } = {}) {
    if (rootEl) {
      this.settingsManager.applyToDocument();
      this.loadingScreen.mount();
    }

    // Step 1: Firebase RTDB initialization
    const fb = this.firebaseApp.initialize({ envOverrides });
    this.stateManager.update({ firebaseStatus: fb.status }, { source: 'startup:firebase' });
    this.loadingScreen.setProgress(1, 'Checked Firebase Realtime Database...');

    // Step 2: Anonymous Guest Session restoration / creation
    const sessionInit = this.sessionManager.initializeSession();
    this.stateManager.update(
      { session: sessionInit.session, sessionRestored: sessionInit.restored },
      { source: 'startup:session' }
    );
    this.loadingScreen.setProgress(2, 'Prepared anonymous guest session...');

    // Step 3: Game Mode Registry
    if (!this.gameModeRegistry.has(MALAYSIAN_BIG_TWO_MODE.id)) {
      this.gameModeRegistry.register(MALAYSIAN_BIG_TWO_MODE);
    }
    this.loadingScreen.setProgress(3, 'Registered Malaysian Big Two...');

    // Step 4: Preload pixel-art assets
    await this.assetManager.preloadAll();
    this.loadingScreen.setProgress(4, 'Loaded pixel-art assets...');

    // Step 5: Wire events, render shell, attempt room reconnection if tab refreshed inside room
    this._wireEvents();

    const finalStatus = fb.status === FIREBASE_STATUS.INITIALIZED ? 'ready_firebase' : 'ready_local_foundation';
    this.stateManager.update({ appStatus: finalStatus }, { source: 'startup:complete' });

    if (rootEl) {
      this._rootEl = rootEl;
      this.notifications.attach(notificationRootEl);
      this.confirmationModal.attach(confirmModalRootEl);
      this.createRoomModal.attach(modalRootEl);
      this.joinRoomModal.attach(modalRootEl);
      this.settingsModal.attach(modalRootEl);
      this.lifecycle.attach();
      this._renderShell(rootEl);

      const bannerRoot = rootEl.querySelector('#session-banner-root');
      this.sessionExpiredNotification.attach(bannerRoot);
      this.sessionExpiredNotification.init();

      if (!this.sessionManager.isStorageAvailable() && bannerRoot) {
        bannerRoot.appendChild(
          createSessionErrorMessage({
            title: 'Temporary Memory Session',
            message: 'Browser storage is restricted. Your guest session works now, but refreshing the page starts a fresh session.',
          })
        );
      }

      this._bindDelegatedEvents();

      // Attempt automatic reconnection if tab refreshed while seated in a room
      let initialRoute = typeof window !== 'undefined' ? this.resolveRoute(window.location.hash) : 'home';
      if (sessionInit.session?.currentRoom && this.roomService.getSessionToken()) {
        const rec = await this.roomService.attemptReconnect();
        if (rec.reconnected && rec.room) {
          initialRoute = rec.room.status === 'in_game' ? 'game' : 'lobby';
          this.notifications.success(`Reconnected to room ${rec.room.roomCode}!`);
        }
      }

      this.navigate(initialRoute, { updateHash: typeof window !== 'undefined' && !window.location.hash });

      this.loadingScreen.setProgress(5, 'Welcome to BIG TWO CLUB!');
      this.loadingScreen.hide();
    }

    this.logger.info(`Application ready (${finalStatus}).`);
    return {
      status: finalStatus,
      firebaseStatus: fb.status,
      session: sessionInit.session,
      sessionRestored: sessionInit.restored,
    };
  }

  _wireEvents() {
    this.eventBus.subscribe('error:reported', ({ userMessage }) => {
      this.notifications.error(userMessage);
    });

    const syncSessionUi = () => {
      const current = this.sessionManager.getSession();
      this.stateManager.update({ session: current }, { source: 'session:event' });
      const slot = this._rootEl?.querySelector('#guest-session-status-slot');
      if (slot) {
        slot.innerHTML = renderGuestSessionStatus({
          session: current,
          storageAvailable: this.sessionManager.isStorageAvailable(),
        });
      }
    };

    for (const evt of [
      SESSION_EVENTS.SESSION_CREATED,
      SESSION_EVENTS.SESSION_RESTORED,
      SESSION_EVENTS.PLAYER_NAME_UPDATED,
      SESSION_EVENTS.SESSION_RECONNECTING,
      SESSION_EVENTS.SESSION_EXPIRED,
      SESSION_EVENTS.SESSION_CLEARED,
      'session:connection',
    ]) {
      this.eventBus.subscribe(evt, syncSessionUi);
    }

    // Real-time room updates
    this.eventBus.subscribe('room:updated', (room) => {
      this.stateManager.update({ activeRoom: room }, { source: 'room:updated' });
      const route = this.stateManager.getState().activeRoute;
      if (route === 'lobby' || route === 'game') {
        this._renderRoute(route);
      }
    });

    this.eventBus.subscribe('room:event', (ev) => {
      if (ev?.message) {
        this.notifications.info(ev.message);
      }
    });

    this.eventBus.subscribe('room:game_started', () => {
      this.notifications.success('All 4 players ready — Match starting!');
      this.navigate('game');
    });

    this.eventBus.subscribe('room:closed', () => {
      this.notifications.warning('This room was closed.');
      this.navigate('home');
    });

    // Reconnect automatically when browser returns online
    this.eventBus.subscribe('network:online', async () => {
      if (this.roomService.isInRoom() || this.sessionManager.getSession()?.currentRoom) {
        const res = await this.roomService.attemptReconnect();
        if (res.reconnected) {
          this.notifications.success('Reconnected to room!');
        }
      }
    });

    this.eventBus.subscribe('network:offline', () => {
      this.roomService.reportDisconnect();
    });
  }

  _bindDelegatedEvents() {
    if (typeof document === 'undefined') return;
    document.addEventListener('click', (event) => {
      const routeTrigger = event.target.closest('[data-route]');
      if (routeTrigger) {
        event.preventDefault();
        this.navigate(routeTrigger.getAttribute('data-route'));
        return;
      }
      const modalTrigger = event.target.closest('[data-open-modal]');
      if (modalTrigger) {
        event.preventDefault();
        this.openModal(modalTrigger.getAttribute('data-open-modal'));
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('hashchange', () => {
        const next = this.resolveRoute(window.location.hash);
        if (next !== this.stateManager.getState().activeRoute) {
          this.navigate(next, { updateHash: false });
        }
      });
    }
  }

  _renderShell(rootEl) {
    const firebaseReady = this.stateManager.getState().firebaseStatus === FIREBASE_STATUS.INITIALIZED;
    rootEl.innerHTML = `
      <div class="app-shell">
        ${renderHeaderMarkup({ config: this.config, firebaseReady, assetManager: this.assetManager })}
        <main id="app-main" class="app-main" tabindex="-1" aria-live="polite">
          <div id="session-banner-root" class="btc-stack" style="margin-bottom: var(--space-4);"></div>
          <div id="route-view-root"></div>
        </main>
        <footer class="site-footer" role="contentinfo">
          <div class="site-footer__inner">
            <span>${escapeHtml(this.config.projectName)} · Starless Studio</span>
            <span>Anonymous Guest Card Club · Social Play Only</span>
          </div>
        </footer>
        ${renderMobileNavMarkup()}
      </div>
    `;
  }

  _renderRoute(route) {
    if (!this._rootEl) return;
    const viewRoot = this._rootEl.querySelector('#route-view-root');
    if (!viewRoot) return;
    viewRoot.innerHTML = '';

    if (route === 'game-modes') {
      viewRoot.innerHTML = renderGameModesPage({
        gameModeRegistry: this.gameModeRegistry,
        assetManager: this.assetManager,
      });
    } else if (route === 'help') {
      viewRoot.appendChild(renderHelpRulesPage({ assetManager: this.assetManager }));
    } else if (route === 'lobby') {
      viewRoot.appendChild(
        renderLobbyPage({
          roomService: this.roomService,
          sessionManager: this.sessionManager,
          assetManager: this.assetManager,
          notifications: this.notifications,
          confirmationModal: this.confirmationModal,
          onNavigate: (r) => this.navigate(r),
        })
      );
    } else if (route === 'game') {
      viewRoot.appendChild(
        renderGamePlaceholderPage({
          roomService: this.roomService,
          assetManager: this.assetManager,
          notifications: this.notifications,
          onNavigate: (r) => this.navigate(r),
        })
      );
    } else {
      viewRoot.innerHTML = renderMainMenu({
        config: this.config,
        assetManager: this.assetManager,
        session: this.sessionManager.getSession(),
        storageAvailable: this.sessionManager.isStorageAvailable(),
      });
    }
  }
}
