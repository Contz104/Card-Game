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
    if (this._isProduction && normalized === 'debug') return 'info';
    return normalized in LEVEL_PRIORITY ? normalized : 'info';
  }

  setLevel(level) {
    this._level = this._resolveLevel(level);
  }

  getLevel() {
    return this._level;
  }

  child(subNamespace) {
    return new Logger({
      namespace: `${this._namespace}:${subNamespace}`,
      level: this._level,
      isProduction: this._isProduction,
      sink: this._sink,
    });
  }

  _emit(level, message, meta) {
    if (this._isProduction && level === 'debug') return false;
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[this._level]) return false;

    const entry = { timestamp: new Date().toISOString(), level, namespace: this._namespace, message, meta: meta ?? null };
    this._history.push(entry);
    if (this._history.length > 100) this._history.shift();

    const prefix = `[${this._namespace}] [${level.toUpperCase()}]`;
    const fn = typeof this._sink?.[level] === 'function' ? this._sink[level] : this._sink?.log;
    if (typeof fn === 'function') {
      if (meta !== undefined) fn.call(this._sink, prefix, message, meta);
      else fn.call(this._sink, prefix, message);
    }
    return true;
  }

  debug(msg, meta) { return this._emit('debug', msg, meta); }
  info(msg, meta) { return this._emit('info', msg, meta); }
  warn(msg, meta) { return this._emit('warn', msg, meta); }
  error(msg, meta) { return this._emit('error', msg, meta); }
}
