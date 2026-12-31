/**
 * BIG TWO CLUB — Centralized Error Handler (error-handler.js)
 * Categorizes Application, Firebase, Network, Session, and Validation errors cleanly.
 */

export const ERROR_CATEGORIES = Object.freeze({
  APPLICATION: 'APPLICATION',
  FIREBASE: 'FIREBASE',
  NETWORK: 'NETWORK',
  SESSION: 'SESSION',
  VALIDATION: 'VALIDATION',
});

const DEFAULT_USER_MESSAGES = Object.freeze({
  [ERROR_CATEGORIES.APPLICATION]: 'An application error occurred. Please retry.',
  [ERROR_CATEGORIES.FIREBASE]: 'Database service is currently unavailable.',
  [ERROR_CATEGORIES.NETWORK]: 'Network connection issue detected. Please check your connection.',
  [ERROR_CATEGORIES.SESSION]: 'Your guest session could not be restored. Starting a fresh session.',
  [ERROR_CATEGORIES.VALIDATION]: 'Please check your input and try again.',
});

export class AppError extends Error {
  constructor(message, { category = ERROR_CATEGORIES.APPLICATION, code = 'APP_ERROR', userMessage = null, cause = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.category = category;
    this.code = code;
    this.userMessage = userMessage || DEFAULT_USER_MESSAGES[category] || DEFAULT_USER_MESSAGES.APPLICATION;
    if (cause) this.cause = cause;
  }
}

export class ErrorHandler {
  constructor({ logger = null, eventBus = null } = {}) {
    this._logger = logger;
    this._eventBus = eventBus;
  }

  normalize(error, fallbackCategory = ERROR_CATEGORIES.APPLICATION) {
    if (error instanceof AppError) return error;

    const rawMessage = error?.message || String(error || 'Unknown error');
    const rawCode = String(error?.code || '');
    let category = fallbackCategory;

    if (rawCode.startsWith('database/') || rawCode.startsWith('app/')) {
      category = ERROR_CATEGORIES.FIREBASE;
    } else if (/network|fetch|offline|timeout/i.test(rawMessage)) {
      category = ERROR_CATEGORIES.NETWORK;
    }

    return new AppError(rawMessage, {
      category,
      code: rawCode || 'UNHANDLED_ERROR',
      userMessage: DEFAULT_USER_MESSAGES[category],
      cause: error instanceof Error ? error : null,
    });
  }

  handle(error, { context = 'app', category = ERROR_CATEGORIES.APPLICATION, silent = false } = {}) {
    const normalized = this.normalize(error, category);
    this._logger?.error(`[${context}] (${normalized.category}:${normalized.code}) ${normalized.message}`);
    if (!silent) {
      this._eventBus?.emit('error:reported', {
        context,
        category: normalized.category,
        code: normalized.code,
        userMessage: normalized.userMessage,
      });
    }
    return normalized;
  }
}
