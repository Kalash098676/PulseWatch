import { HttpError } from '../utils/httpError.js';

// Fixed-window rate limiter: each IP gets `max` requests per `windowMs`.
// Counts live in memory, which is enough for a single server process.
export function rateLimit({ windowMs, max, message }) {
  const visitors = new Map(); // ip -> { count, resetAt }

  // Forget expired entries so the map does not grow forever.
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of visitors) {
      if (entry.resetAt <= now) visitors.delete(ip);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let entry = visitors.get(req.ip);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      visitors.set(req.ip, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(429, message || 'Too many requests. Please try again later.');
    }
    next();
  };
}
