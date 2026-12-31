/**
 * BIG TWO CLUB — Safe Display Formatters (formatters.js)
 */

const HTML_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_MAP[ch]);
}

export function maskSessionId(sessionId) {
  if (typeof sessionId !== 'string' || sessionId.length < 12) return 'Unassigned';
  return `${sessionId.slice(0, 10)}…${sessionId.slice(-4)}`;
}

export function formatIsoTime(ts) {
  if (!ts) return '—';
  const date = new Date(ts);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
