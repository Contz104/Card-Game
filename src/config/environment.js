/**
 * BIG TWO CLUB — Environment Configuration Reader (environment.js)
 * Works seamlessly in both Vite browser builds (import.meta.env) and Node.js tests (process.env).
 */

export function readRawEnv(overrides = null) {
  if (overrides && typeof overrides === 'object') {
    return overrides;
  }
  const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const nodeEnv = typeof process !== 'undefined' && process.env ? process.env : {};
  return { ...nodeEnv, ...viteEnv };
}

export function getEnvironment(overrides = null) {
  const raw = readRawEnv(overrides);
  const mode = String(raw.VITE_APP_ENV || raw.MODE || raw.NODE_ENV || 'development').toLowerCase();
  const isProduction = mode === 'production' || mode === 'prod' || raw.PROD === true;

  return Object.freeze({
    mode: isProduction ? 'production' : 'development',
    isDevelopment: !isProduction,
    isProduction,
    logLevel: String(raw.VITE_LOG_LEVEL || (isProduction ? 'warn' : 'debug')).toLowerCase(),
    raw,
  });
}
