/**
 * BIG TWO CLUB — Responsive Navigation Component (responsive-navigation.js)
 * Desktop top header + mobile bottom nav bar (NO Login/Register/Profile/Logout links).
 */

import { escapeHtml } from '../utils/formatters.js';

export const NAV_ITEMS = Object.freeze([
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'game-modes', label: 'Modes', icon: '♠' },
  { id: 'history', label: 'History', icon: '◷' },
  { id: 'help', label: 'Rules', icon: '?' },
]);

export function renderHeaderMarkup({ config, firebaseReady, assetManager }) {
  return `
    <header class="site-header" role="banner">
      <div class="site-header__inner">
        <a href="#home" class="brand-lockup" data-route="home" aria-label="${escapeHtml(config.projectName)} Main Menu">
          <img
            src="${assetManager.getUrl('logoMark')}"
            alt="BIG TWO CLUB pixel-art emblem"
            class="pixel-art"
            width="38"
            height="38"
          />
          <div>
            <span class="brand-lockup__title">${escapeHtml(config.projectName)}</span>
            <span class="brand-lockup__sub">${escapeHtml(config.studio.toUpperCase())}</span>
          </div>
        </a>

        <nav class="primary-nav" aria-label="Primary Navigation">
          <ul class="primary-nav__list">
            ${NAV_ITEMS.map(
              (item) => `
                <li>
                  <a href="#${item.id}" class="nav-link" data-route="${item.id}" data-nav-target="${item.id}">
                    <span aria-hidden="true">${item.icon}</span>
                    <span>${item.label}</span>
                  </a>
                </li>
              `
            ).join('')}
            <li>
              <button type="button" class="nav-link" data-open-modal="settings" aria-label="Open Settings">
                <span aria-hidden="true">⚙</span>
                <span>Settings</span>
              </button>
            </li>
          </ul>
        </nav>

        <div class="header-actions">
          <span id="firebase-status-pill" class="status-pill ${firebaseReady ? 'status-pill--ready' : ''}" title="Firebase Realtime Database status">
            <span class="status-pill__dot" aria-hidden="true"></span>
            <span class="status-pill__label">${firebaseReady ? 'RTDB Ready' : 'Local Preview'}</span>
          </span>
        </div>
      </div>
    </header>
  `;
}

export function renderMobileNavMarkup() {
  return `
    <nav class="mobile-nav" aria-label="Mobile Navigation">
      <ul class="mobile-nav__list">
        ${NAV_ITEMS.map(
          (item) => `
            <li>
              <a href="#${item.id}" class="mobile-nav-link" data-route="${item.id}" data-nav-target="${item.id}">
                <span aria-hidden="true" style="font-size: 1rem;">${item.icon}</span>
                <span>${item.label}</span>
              </a>
            </li>
          `
        ).join('')}
        <li>
          <button type="button" class="mobile-nav-link" data-open-modal="settings" style="width: 100%;">
            <span aria-hidden="true" style="font-size: 1rem;">⚙</span>
            <span>Settings</span>
          </button>
        </li>
      </ul>
    </nav>
  `;
}

export function syncActiveNav(activeRoute) {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-nav-target]').forEach((el) => {
    const active = el.getAttribute('data-nav-target') === activeRoute;
    el.classList.toggle('is-active', active);
    if (active) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
}
