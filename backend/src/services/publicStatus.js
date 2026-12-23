import { Incident } from '../models/Incident.js';
import { findActiveWindows } from './maintenance.js';

// The status that visitors see. The status page and the badge both use this
// file, so they can never disagree.

// Map of monitor id -> status, for monitors that belong to one user.
export async function getPublicStatuses(monitors) {
  const ids = monitors.map(({ _id }) => _id);
  const [active, openReports] = await Promise.all([
    findActiveWindows(ids),
    Incident.find({ monitor: { $in: ids }, source: 'report', status: 'open' }).distinct('monitor'),
  ]);
  // The owner confirmed a problem that the checks cannot see.
  const reported = new Set(openReports.map(String));

  const statusOf = (monitor) => {
    if (monitor.paused) return 'paused';
    if (active.has(monitor.id)) return 'maintenance';
    return monitor.status !== 'down' && reported.has(monitor.id) ? 'degraded' : monitor.status;
  };
  return new Map(monitors.map((monitor) => [monitor.id, statusOf(monitor)]));
}

const WORST_FIRST = ['down', 'degraded', 'maintenance', 'operational'];

// One status for the whole page: the worst service decides.
export function overallStatus(statuses) {
  return WORST_FIRST.find((status) => statuses.includes(status)) ?? 'pending';
}
