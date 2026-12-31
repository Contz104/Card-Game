/**
 * BIG TWO CLUB — Entry Point (src/main.js)
 * Loads base styles first and responsive.css LAST so responsive overrides always win.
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
      modalRootEl: document.getElementById('modal-root'),
      confirmModalRootEl: document.getElementById('confirm-modal-root'),
      notificationRootEl: document.getElementById('notification-root'),
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
