/**
 * BIG TWO CLUB — Match Service Boundary (match-service.js)
 *
 * Phase 1 defines the service boundary separating client requests from
 * authoritative backend match state and private hand retrieval (Phase 8).
 */

import { AppError, ERROR_CATEGORIES } from '../core/error-handler.js';

export class MatchService {
  constructor({ firebaseDatabaseAdapter, logger = null } = {}) {
    this._dbAdapter = firebaseDatabaseAdapter;
    this._logger = logger;
  }

  getStatus() {
    return {
      ready: Boolean(this._dbAdapter?.isAvailable()),
      phaseImplemented: false,
      note: 'Real-time match synchronization and private hands are scheduled for Phase 8.',
    };
  }

  async submitAction(actionType) {
    throw new AppError(`Match action "${actionType}" cannot run before Phase 8 authoritative backend integration.`, {
      category: ERROR_CATEGORIES.APPLICATION,
      code: 'MATCH_PHASE_PENDING',
      userMessage: 'Online gameplay actions will be enabled once the multiplayer backend is connected.',
    });
  }
}
