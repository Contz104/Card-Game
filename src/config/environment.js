/**
 * BIG TWO CLUB — Environment Detection & Variable Access (environment.js)
 * Works seamlessly inside both Vite browser bundles (import.meta.env) and Node.js tests (process.env).
 */

function readRawEnv(overrides = null) {
  if (overrides && typeof overrides === 'object') {
    return overrides;
  }
  const viteEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const nodeEnv = typeof process !== 'undefined' && process.env ? process.env : {};
  return { ...nodeEnv, ...viteEnv };
}

export function getEnvironment(overrides = null) {
  const env = readRawEnv(overrides);
  const mode = String(env.VITE_APP_ENV || env.MODE || env.NODE_ENV || 'development').toLowerCase();
  const isProduction = mode === 'production' || mode === 'prod' || env.PROD === true;
  const isDevelopment = !isProduction;

  return Object.freeze({
    mode: isProduction ? 'production' : 'development',
    isDevelopment,
    isProduction,
    logLevel: String(env.VITE_LOG_LEVEL || (isProduction ? 'warn' : 'debug')).toLowerCase(),
    enableBackendSync: String(env.VITE_ENABLE_BACKEND_SYNC || 'false').toLowerCase() === 'true',
    raw: env,
  });
}
