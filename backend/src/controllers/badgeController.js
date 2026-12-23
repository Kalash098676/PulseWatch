import mongoose from 'mongoose';
import { Monitor } from '../models/Monitor.js';
import { User } from '../models/User.js';
import { errorBadge, statusBadge } from '../services/badge.js';
import { getPublicStatuses, overallStatus } from '../services/publicStatus.js';
import { HttpError } from '../utils/httpError.js';

function sendSvg(res, svg, cache) {
  res.set({
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': cache,
    // Second line of defence: even opened directly, the image can run nothing.
    'Content-Security-Policy': "default-src 'none'",
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(svg);
}

// /badge/:slug.svg shows all services, /badge/:slug/:monitorId.svg shows one.
export async function getBadge(req, res) {
  const { slug, monitorId } = req.params;
  const user = await User.findOne({ slug });
  if (!user) throw new HttpError(404, 'not found');

  const filter = { user: user._id };
  if (monitorId) {
    if (!mongoose.isValidObjectId(monitorId)) throw new HttpError(404, 'not found');
    filter._id = monitorId;
  }
  const monitors = await Monitor.find(filter);
  if (monitorId && monitors.length === 0) throw new HttpError(404, 'not found');

  const statuses = [...(await getPublicStatuses(monitors)).values()];
  const svg = monitorId
    ? statusBadge(monitors[0].name, statuses[0])
    : statusBadge('status', overallStatus(statuses));
  sendSvg(res, svg, 'public, max-age=30'); // browsers may reuse it for 30 seconds
}

// A page shows a broken image for a JSON error, so errors are badges too.
// Express recognises an error handler by its four parameters.
export function badgeError(err, req, res, next) {
  const expected = err instanceof HttpError;
  if (!expected) console.error(err);
  res.status(expected ? err.status : 500);
  sendSvg(res, errorBadge(expected ? err.message : 'unavailable'), 'no-store');
}
