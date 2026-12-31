/**
 * BIG TWO CLUB — Application Navigation & SPA Hash Router (navigation.js)
 * Phase 2: Keeps desktop top nav + mobile bottom nav synced across all sub-routes.
 */

import { APP_ROUTES } from '../config/app-config.js';

export const PRIMARY_NAV = Object.freeze([
  { id: APP_ROUTES.HOME, label: 'Home', icon: '⌂' },
  { id: APP_ROUTES.GAME_MODES, label: 'Play', icon: '♠' },
  { id: APP_ROUTES.PROFILE, label: 'Profile', icon: '◈' },
  { id: APP_ROUTES.HISTORY, label: 'History', icon: '☰' },
  { id: APP_ROUTES.SETTINGS, label: 'Settings', icon: '⚙' },
]);

const NAV_GROUP_MAP = Object.freeze({
  [APP_ROUTES.HOME]: APP_ROUTES.HOME,
  [APP_ROUTES.HELP]: APP_ROUTES.HOME,
  [APP_ROUTES.PLAY_ONLINE]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.CREATE_ROOM]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.JOIN_ROOM]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.LOBBY]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.GAME_MODES]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.GAME]: APP_ROUTES.GAME_MODES,
  [APP_ROUTES.PROFILE]: APP_ROUTES.PROFILE,
  [APP_ROUTES.HISTORY]: APP_ROUTES.HISTORY,
  [APP_ROUTES.SETTINGS]: APP_ROUTES.SETTINGS,
});

export class NavigationManager {
  constructor({ validRoutes = Object.values(APP_ROUTES), defaultRoute = APP_ROUTES.HOME, eventBus = null } = {}) {
    this._validRoutes = new Set(validRoutes);
    this._defaultRoute = defaultRoute;
    this._eventBus = eventBus;
    this._views = new Map();
    this._currentRoute = defaultRoute;
    this._mountEl = null;
    this._onHashChange = () => this.navigate(this.resolveRoute(window.location.hash), { updateHash: false });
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
    this._renderNavLists(desktopNavEl, mobileNavEl);

    if (typeof document !== 'undefined') {
      document.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-route]');
        if (!trigger) return;
        const route = trigger.getAttribute('data-route');
        if (!route || !this._validRoutes.has(route)) return;
        event.preventDefault();
        this.navigate(route);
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

    this._syncNavHighlight(resolved);
    this._render(resolved);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    this._eventBus?.emit('navigation:changed', { route: resolved });
  }

  _renderNavLists(desktopNavEl, mobileNavEl) {
    if (desktopNavEl) {
      desktopNavEl.innerHTML = PRIMARY_NAV.map(
        (item) => `
          <li>
            <a href="#${item.id}" class="nav-link" data-route="${item.id}" data-nav-id="${item.id}">
              <span aria-hidden="true">${item.icon}</span>
              <span>${item.label}</span>
            </a>
          </li>
        `
      ).join('');
    }

    if (mobileNavEl) {
      mobileNavEl.innerHTML = PRIMARY_NAV.map(
        (item) => `
          <li>
            <a href="#${item.id}" class="mobile-nav-link" data-route="${item.id}" data-nav-id="${item.id}">
              <span class="mobile-nav-link__icon" aria-hidden="true">${item.icon}</span>
              <span>${item.label}</span>
            </a>
          </li>
        `
      ).join('');
    }
  }

  _syncNavHighlight(routeId) {
    if (typeof document === 'undefined') return;
    const activeGroup = NAV_GROUP_MAP[routeId] || APP_ROUTES.HOME;
    document.querySelectorAll('[data-nav-id]').forEach((el) => {
      const active = el.getAttribute('data-nav-id') === activeGroup;
      el.classList.toggle('is-active', active);
      if (active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  _render(routeId) {
    if (!this._mountEl) return;
    const renderer = this._views.get(routeId);
    if (!renderer) return;

    this._mountEl.innerHTML = '';
    const output = renderer(routeId);
    if (typeof output === 'string') {
      this._mountEl.innerHTML = output;
    } else if (output instanceof Node) {
      this._mountEl.appendChild(output);
    }
  }
}
