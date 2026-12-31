/**
 * BIG TWO CLUB — Reusable Player Name Manager (player-name-manager.js)
 * Phase 3 Section 3:
 * - Temporary guest display name entered when creating or joining a room.
 * - Enforces 2–16 chars, trims spaces, allows internal spaces, blocks control chars & HTML injection.
 * - Preserves the entered name across Create Room <-> Join Room navigation during the session.
 */

import { PLAYER_NAME_MAX, PLAYER_NAME_MIN, validatePlayerName } from '../../utils/validators.js';
import { escapeHtml } from '../../utils/formatters.js';
import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';

const HTML_INJECTION_PATTERNS = [
  /[<>]/,
  /javascript\s*:/i,
  /on[a-z]+\s*=/i,
  /&\s*#?\w+;/i,
];

export class PlayerNameManager {
  constructor({ sessionManager, eventBus = null, logger = null } = {}) {
    this._sessions = sessionManager;
    this._eventBus = eventBus;
    this._logger = logger;
    this._draftName = '';
  }

  getLimits() {
    return Object.freeze({ min: PLAYER_NAME_MIN, max: PLAYER_NAME_MAX });
  }

  /**
   * Validates and sanitizes an untrusted temporary player name.
   */
  validate(rawName) {
    if (typeof rawName !== 'string') {
      return { valid: false, normalized: '', safeHtml: '', error: 'Please enter a player name.' };
    }

    for (const pattern of HTML_INJECTION_PATTERNS) {
      if (pattern.test(rawName)) {
        return {
          valid: false,
          normalized: '',
          safeHtml: '',
          error: 'HTML tags or script syntax are not allowed in player names.',
        };
      }
    }

    const baseCheck = validatePlayerName(rawName);
    if (!baseCheck.valid) {
      return {
        valid: false,
        normalized: baseCheck.normalized,
        safeHtml: escapeHtml(baseCheck.normalized),
        error: baseCheck.error,
      };
    }

    return {
      valid: true,
      normalized: baseCheck.normalized,
      safeHtml: escapeHtml(baseCheck.normalized),
      error: null,
    };
  }

  /**
   * Stores an in-session draft so navigating between Create Room and Join Room preserves input.
   */
  setDraftName(rawName) {
    this._draftName = typeof rawName === 'string' ? rawName : '';
  }

  getCurrentName() {
    const sessionName = this._sessions?.getSession()?.playerName || '';
    if (sessionName) return sessionName;
    return this._draftName;
  }

  /**
   * Validates and associates the temporary display name with the active guest session.
   */
  applyPlayerName(rawName) {
    const check = this.validate(rawName);
    if (!check.valid) {
      throw new AppError(check.error, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'INVALID_PLAYER_NAME',
        userMessage: check.error,
      });
    }

    this._draftName = check.normalized;
    const updatedSession = this._sessions.updatePlayerName(check.normalized);
    this._logger?.debug(`Guest player name updated to "${check.normalized}".`);
    return {
      playerName: check.normalized,
      safeHtml: check.safeHtml,
      session: updatedSession,
    };
  }

  clearDraft() {
    this._draftName = '';
  }
}
