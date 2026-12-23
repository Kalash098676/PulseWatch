// "https://a.com/, https://b.com" -> ['https://a.com', 'https://b.com']
// Browsers send an origin without a slash at the end, so that is removed.
export function parseOrigins(text) {
  return text
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}
