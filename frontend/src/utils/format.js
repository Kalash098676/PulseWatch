export const formatMs = (ms) => (ms == null ? '–' : `${ms.toLocaleString()} ms`);

export const formatPercent = (value) => (value == null ? '–' : `${value}%`);

export const formatMoney = (amount, currency) =>
  amount.toLocaleString([], { style: 'currency', currency });

export function formatBytes(bytes) {
  if (bytes == null) return '–';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const formatDateTime = (date) =>
  new Date(date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

// 90000 -> "1 min 30 s". Shows at most the two largest units.
export function formatDuration(ms) {
  const seconds = Math.round(ms / 1000);
  const parts = [
    [Math.floor(seconds / 86400), 'd'],
    [Math.floor(seconds / 3600) % 24, 'h'],
    [Math.floor(seconds / 60) % 60, 'min'],
    [seconds % 60, 's'],
  ].filter(([amount]) => amount > 0);
  return parts.slice(0, 2).map(([amount, unit]) => `${amount} ${unit}`).join(' ') || '0 s';
}

export function timeAgo(date) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(date)) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}
