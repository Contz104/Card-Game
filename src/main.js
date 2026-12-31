/**
 * BIG TWO CLUB — Entry Point (src/main.js)
 * Loads base styles first and responsive.css LAST so mobile breakpoints win cleanly.
 */

import './styles/main.css';
import './styles/responsive.css';
import { BigTwoClubApp } from './app/app.js';

const app = new BigTwoClubApp();

if (typeof document !== 'undefined') {
  window.__BIG_TWO_CLUB__ = app;
  const boot = () => {
    app.start({
      rootEl: document.getElementById('app'),
      notificationRootEl: document.getElementById('notification-root'),
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
