/**
 * BIG TWO CLUB — Core Logger (logger.js)
 * Supports debug, info, warn, error levels and suppresses debug logs in production.
 */

const LEVEL_PRIORITY = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
});

export class Logger {
  constructor({ namespace = 'BIG-TWO-CLUB', level = 'debug', isProduction = false, sink = console } = {}) {
    this._namespace = namespace;
    this._isProduction = Boolean(isProduction);
    this._sink = sink;
    this._level = this._resolveLevel(level);
    this._history = [];
  }

  _resolveLevel(level) {
    const normalized = String(level || 'info').toLowerCase();
    if (this._isProduction && normalized === 'debug') {
      return 'info';
    }
    return normalized in LEVEL_PRIORITY ? normalized : 'info';
  }

  setLevel(level) {
    this._level = this._resolveLevel(level);
  }

  getLevel() {
    return this._level;
  }

  getHistory() {
    return [...this._history];
  }

  child(childNamespace) {
    return new Logger({
      namespace: `${this._namespace}:${childNamespace}`,
      level: this._level,
      isProduction: this._isProduction,
      sink: this._sink,
    });
  }

  _shouldLog(level) {
    if (this._isProduction && level === 'debug') return false;
    return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[this._level];
  }

  _emit(level, message, meta) {
    if (!this._shouldLog(level)) return false;

    const entry = {
      timestamp: new Date().toISOString(),
      level,
      namespace: this._namespace,
      message,
      meta: meta ?? null,
    };

    this._history.push(entry);
    if (this._history.length > 100) {
      this._history.shift();
    }

    const prefix = `[${this._namespace}] [${level.toUpperCase()}]`;
    const method = typeof this._sink?.[level] === 'function' ? this._sink[level] : this._sink?.log;
    if (typeof method === 'function') {
      if (meta !== undefined) {
        method.call(this._sink, prefix, message, meta);
      } else {
        method.call(this._sink, prefix, message);
      }
    }
    return true;
  }

  debug(message, meta) {
    return this._emit('debug', message, meta);
  }

  info(message, meta) {
    return this._emit('info', message, meta);
  }

  warn(message, meta) {
    return this._emit('warn', message, meta);
  }

  error(message, meta) {
    return this._emit('error', message, meta);
  }
}
