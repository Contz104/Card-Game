/**
 * BIG TWO CLUB — Authentication Service Boundary (authentication-service.js)
 *
 * Phase 1 defines the clean service contract and unconfigured guard.
 * Phase 3 wires anonymous authentication, persistent identity, and profile sync.
 */

import { AppError, ERROR_CATEGORIES } from '../core/error-handler.js';

export class AuthenticationService {
  constructor({ firebaseAuthAdapter, stateManager, logger = null } = {}) {
    this._authAdapter = firebaseAuthAdapter;
    this._state = stateManager;
    this._logger = logger;
  }

  getStatus() {
    return {
      ready: Boolean(this._authAdapter?.isAvailable()),
      phaseImplemented: false,
      note: 'Firebase Authentication integration awaits credentials and Phase 3 implementation.',
    };
  }

  async signInAnonymously() {
    if (!this._authAdapter?.isAvailable()) {
      throw new AppError('Firebase Authentication is not configured yet.', {
        category: ERROR_CATEGORIES.FIREBASE,
        code: 'AUTH_NOT_CONFIGURED',
        userMessage: 'Online sign-in requires a configured Firebase project (coming in Phase 3).',
      });
    }
    throw new AppError('Anonymous sign-in flow is scheduled for Phase 3.', {
      category: ERROR_CATEGORIES.APPLICATION,
      code: 'AUTH_PHASE_PENDING',
      userMessage: 'Player sign-in will be enabled in Phase 3.',
    });
  }
}
