import crypto from 'node:crypto';

// "Asha Rao" -> "asha-rao-4f9a1c". The random part keeps slugs unique.
export function createSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'user'}-${crypto.randomBytes(3).toString('hex')}`;
}
