// Accepts the address of the backend with or without "/api" at the end.
export function toApiUrl(address) {
  const base = address.trim().replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}
