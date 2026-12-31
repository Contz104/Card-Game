/**
 * BIG TWO CLUB — Session Expired Notification Component (session-expired-notification.js)
 * Phase 3 Section 8: Listens for SESSION_EXPIRED on EventBus and lets the guest recover cleanly.
 */

import { SESSION_EVENTS } from '../services/session/session-manager.js';

export class SessionExpiredNotification {
  constructor({ eventBus, sessionManager, notifications, bannerRootEl = null } = {}) {
    this._eventBus = eventBus;
    this._sessions = sessionManager;
    this._notifications = notifications;
    this._bannerRootEl = bannerRootEl;
    this._unsubscribe = null;
  }

  attach(bannerRootEl) {
    this._bannerRootEl = bannerRootEl;
  }

  init() {
    if (!this._eventBus || this._unsubscribe) return;
    this._unsubscribe = this._eventBus.subscribe(SESSION_EVENTS.SESSION_EXPIRED, () => {
      this._notifications?.warning('Your previous guest session expired. Starting a fresh guest session.');
      this.showExpiredBanner();
    });
  }

  showExpiredBanner() {
    if (!this._bannerRootEl || typeof document === 'undefined') return;
    this._bannerRootEl.innerHTML = `
      <div class="session-banner session-banner--warn" role="status">
        <div class="session-banner__content">
          <span class="pixel-badge">[SESSION EXPIRED]</span>
          <p style="margin: 6px 0 0; font-size: 0.86rem;">
            Your previous anonymous guest session expired after inactivity. Start a fresh guest session to continue.
          </p>
        </div>
        <button type="button" class="pixel-btn pixel-btn--gold" id="btc-recover-session-btn">Start New Session</button>
      </div>
    `;

    this._bannerRootEl.querySelector('#btc-recover-session-btn')?.addEventListener('click', () => {
      this._sessions.createSession();
      this.clearBanner();
      this._notifications?.success('New anonymous guest session is ready.');
    });
  }

  clearBanner() {
    if (this._bannerRootEl) {
      this._bannerRootEl.innerHTML = '';
    }
  }

  destroy() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
  }
}
