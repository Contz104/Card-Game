/**
 * BIG TWO CLUB — SPA Navigation & Hash Router (navigation.js)
 * Manages desktop + mobile navigation bar active state and view mounting.
 */

import { PRIMARY_NAV_ITEMS, ROUTES } from '../config/game-config.js';

const NAV_ICONS = Object.freeze({
  home: '⌂',
  cards: '♠',
  profile: '◈',
  history: '☰',
  settings: '⚙',
});

const ROUTE_NAV_GROUP = Object.freeze({
  [ROUTES.HOME]: ROUTES.HOME,
  [ROUTES.PLAY]: ROUTES.PLAY,
  [ROUTES.CREATE_ROOM]: ROUTES.PLAY,
  [ROUTES.JOIN_ROOM]: ROUTES.PLAY,
  [ROUTES.LOBBY]: ROUTES.PLAY,
  [ROUTES.GAME_MODES]: ROUTES.PLAY,
  [ROUTES.GAME_TABLE]: ROUTES.PLAY,
  [ROUTES.RESULTS]: ROUTES.PLAY,
  [ROUTES.PROFILE]: ROUTES.PROFILE,
  [ROUTES.HISTORY]: ROUTES.HISTORY,
  [ROUTES.SETTINGS]: ROUTES.SETTINGS,
  [ROUTES.HELP]: ROUTES.HOME,
});

export class NavigationManager {
  constructor({ validRoutes = Object.values(ROUTES), defaultRoute = ROUTES.HOME } = {}) {
    this._validRoutes = new Set(validRoutes);
    this._defaultRoute = defaultRoute;
    this._views = new Map();
    this._currentRoute = defaultRoute;
    this._mountEl = null;
    this._onHashChange = this._handleHashChange.bind(this);
  }

  registerView(routeId, renderFn) {
    if (!this._validRoutes.has(routeId)) {
      throw new Error(`Cannot register unknown route: "${routeId}".`);
    }
    this._views.set(routeId, renderFn);
  }

  resolveRoute(rawHash) {
    const cleaned = String(rawHash || '')
      .replace(/^#\/?/, '')
      .split('?')[0]
      .trim()
      .toLowerCase();
    return this._validRoutes.has(cleaned) ? cleaned : this._defaultRoute;
  }

  getCurrentRoute() {
    return this._currentRoute;
  }

  mount({ mountEl, desktopNavEl, mobileNavEl }) {
    this._mountEl = mountEl;
    this._renderNavBars(desktopNavEl, mobileNavEl);

    if (typeof document !== 'undefined') {
      document.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-route]');
        if (!trigger) return;
        const targetRoute = trigger.getAttribute('data-route');
        if (!targetRoute || !this._validRoutes.has(targetRoute)) return;
        event.preventDefault();
        this.navigate(targetRoute);
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('hashchange', this._onHashChange);
      const initial = this.resolveRoute(window.location.hash);
      this.navigate(initial, { updateHash: !window.location.hash });
    }
  }

  navigate(routeId, { updateHash = true } = {}) {
    const resolved = this.resolveRoute(routeId);
    this._currentRoute = resolved;

    if (updateHash && typeof window !== 'undefined' && window.location.hash !== `#${resolved}`) {
      window.location.hash = `#${resolved}`;
    }

    this._syncActiveNavState(resolved);
    this._renderCurrentView(resolved);
  }

  _handleHashChange() {
    if (typeof window === 'undefined') return;
    const resolved = this.resolveRoute(window.location.hash);
    if (resolved !== this._currentRoute) {
      this.navigate(resolved, { updateHash: false });
    }
  }

  _renderNavBars(desktopNavEl, mobileNavEl) {
    if (desktopNavEl) {
      desktopNavEl.innerHTML = PRIMARY_NAV_ITEMS.map(
        (item) => `
          <li>
            <a href="#${item.id}" class="nav-link" data-route="${item.id}" data-nav-group="${item.id}">
              <span aria-hidden="true">${NAV_ICONS[item.icon] || '•'}</span>
              <span>${item.label}</span>
            </a>
          </li>
        `
      ).join('');
    }

    if (mobileNavEl) {
      mobileNavEl.innerHTML = PRIMARY_NAV_ITEMS.map(
        (item) => `
          <li>
            <a href="#${item.id}" class="mobile-nav-link" data-route="${item.id}" data-nav-group="${item.id}">
              <span class="mobile-nav-link__icon" aria-hidden="true">${NAV_ICONS[item.icon] || '•'}</span>
              <span>${item.label}</span>
            </a>
          </li>
        `
      ).join('');
    }
  }

  _syncActiveNavState(routeId) {
    if (typeof document === 'undefined') return;
    const activeGroup = ROUTE_NAV_GROUP[routeId] || ROUTES.HOME;
    const links = document.querySelectorAll('[data-nav-group]');
    for (const link of links) {
      const isActive = link.getAttribute('data-nav-group') === activeGroup;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  _renderCurrentView(routeId) {
    if (!this._mountEl) return;
    const renderer = this._views.get(routeId);
    if (!renderer) {
      this._mountEl.innerHTML = `
        <section class="pixel-panel">
          <h1 class="pixel-heading">View Not Registered</h1>
          <p class="text-muted">Route "${routeId}" has no view mounted yet.</p>
        </section>
      `;
      return;
    }

    this._mountEl.innerHTML = '';
    const content = renderer(routeId);
    if (typeof content === 'string') {
      this._mountEl.innerHTML = content;
    } else if (content instanceof Node) {
      this._mountEl.appendChild(content);
    }
  }
}
