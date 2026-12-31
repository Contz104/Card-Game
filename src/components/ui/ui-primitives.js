/**
 * BIG TWO CLUB — Reusable UI Primitives (ui-primitives.js)
 * Shared visual building blocks for Page Headers, Stat Cards, Empty States, and Controls.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderPageHeader({ badge = '', title, subtitle = '', backRoute = APP_ROUTES.HOME, backLabel = 'Main Menu' }) {
  return `
    <header class="page-header">
      <div class="page-header__meta">
        ${badge ? `<span class="pixel-badge">${escapeHtml(badge)}</span>` : ''}
        <h1 class="pixel-heading" style="margin: 0;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="text-muted" style="margin: 0;">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${
        backRoute
          ? `<button type="button" class="pixel-btn pixel-btn--ghost" data-route="${escapeHtml(backRoute)}">← ${escapeHtml(backLabel)}</button>`
          : ''
      }
    </header>
  `;
}

export function renderStatCard({ label, value }) {
  return `
    <div class="stat-card">
      <span class="stat-card__value">${escapeHtml(value)}</span>
      <span class="stat-card__label">${escapeHtml(label)}</span>
    </div>
  `;
}

export function renderEmptyState({ imageSrc = null, imageAlt = '', title, description, actionHtml = '' }) {
  return `
    <div class="empty-state">
      ${
        imageSrc
          ? `<img src="${imageSrc}" alt="${escapeHtml(imageAlt)}" class="pixel-art" width="128" height="96" />`
          : ''
      }
      <h2 class="pixel-subheading text-gold" style="margin: 0;">${escapeHtml(title)}</h2>
      <p class="text-muted" style="margin: 0; max-width: 440px;">${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}

export function renderToggleRow({ key, label, description, checked }) {
  return `
    <div class="setting-row">
      <div>
        <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">${escapeHtml(label)}</strong>
        <span class="text-muted" style="font-size: 0.84rem;">${escapeHtml(description)}</span>
      </div>
      <button
        type="button"
        class="pixel-toggle"
        data-setting-toggle="${escapeHtml(key)}"
        aria-pressed="${checked ? 'true' : 'false'}"
        aria-label="Toggle ${escapeHtml(label)}"
      >
        ${checked ? 'ON' : 'OFF'}
      </button>
    </div>
  `;
}
