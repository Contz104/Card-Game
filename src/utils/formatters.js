/**
 * BIG TWO CLUB — Display Formatters & HTML Escaping (formatters.js)
 */

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function formatModeStatus(status) {
  const labels = {
    available: 'Available',
    planned: 'Planned / In Development',
    coming_soon: 'Reserved / Coming Soon',
    maintenance: 'Maintenance',
  };
  return labels[status] || String(status || 'Unknown');
}

export function formatTimestamp(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
