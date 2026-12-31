/**
 * BIG TWO CLUB — Application Entry Point (src/main.js)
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
      toastRootEl: document.getElementById('toast-root'),
      modalRootEl: document.getElementById('modal-root'),
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
