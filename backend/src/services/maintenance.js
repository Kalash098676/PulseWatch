import { Maintenance } from '../models/Maintenance.js';

// The start belongs to the window, the end does not.
export function windowState({ startsAt, endsAt }, now) {
  if (now < startsAt) return 'upcoming';
  return now < endsAt ? 'active' : 'over';
}

export const toMaintenanceJson = (window, now = new Date()) => ({
  id: String(window._id),
  startsAt: window.startsAt,
  endsAt: window.endsAt,
  note: window.note,
  state: windowState(window, now),
});

const activeAt = (time) => ({ startsAt: { $lte: time }, endsAt: { $gt: time } });

export async function isInMaintenance(monitorId, time) {
  return Boolean(await Maintenance.exists({ monitor: monitorId, ...activeAt(time) }));
}

// Map of monitor id -> its active window, for showing the current status.
export async function findActiveWindows(monitorIds) {
  const windows = await Maintenance.find({
    monitor: { $in: monitorIds },
    ...activeAt(new Date()),
  }).lean();
  return new Map(windows.map((window) => [String(window.monitor), toMaintenanceJson(window)]));
}
