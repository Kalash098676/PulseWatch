import { Incident } from '../models/Incident.js';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const PERIOD_DAYS = 30;

const toCents = (amount) => Math.round(amount * 100) / 100;

// The time between two checks. If PulseWatch itself was off or the monitor was
// paused, the gap is long and we do not know what happened in it. Counting at
// most two intervals keeps such a gap from becoming an invented loss.
export function gapBetween(earlier, later, intervalSeconds) {
  const gap = later - earlier;
  return Math.min(Math.max(gap, 0), 2 * intervalSeconds * 1000);
}

// Downtime of the failures that open an incident. Times from newest to oldest.
export function downtimeOf(times, intervalSeconds) {
  let total = 0;
  for (let i = 1; i < times.length; i += 1) {
    total += gapBetween(times[i], times[i - 1], intervalSeconds);
  }
  return total;
}

// Called for each check during an incident. The time since the previous check
// counts as down when that check failed. So it stops at the first success.
export async function addDowntime(monitor, checkedAt) {
  if (!monitor.openIncident || monitor.consecutiveFailures === 0) return;
  await Incident.updateOne(
    // Incidents from before this feature have no counter and keep none.
    { _id: monitor.openIncident, downtimeMs: { $exists: true } },
    { $inc: { downtimeMs: gapBetween(monitor.lastCheckedAt, checkedAt, monitor.intervalSeconds) } },
  );
}

// Older incidents have no counter, so their full duration is used.
const lengthOf = ({ downtimeMs, startedAt, resolvedAt }, now) =>
  downtimeMs ?? (resolvedAt ?? now) - startedAt;

export function calculateCost(incidents, costPerMinute, now = Date.now()) {
  const rows = incidents.map((incident) => {
    const downtimeMs = lengthOf(incident, now);
    return {
      id: String(incident._id),
      startedAt: incident.startedAt,
      ongoing: incident.status === 'open',
      downtimeMs,
      cost: toCents((downtimeMs / MINUTE) * costPerMinute),
    };
  });
  return {
    count: rows.length,
    downtimeMs: rows.reduce((sum, row) => sum + row.downtimeMs, 0),
    total: toCents(rows.reduce((sum, row) => sum + row.cost, 0)), // equals the rows shown
    incidents: rows,
  };
}

export async function getDowntimeCost(monitor) {
  // Incidents made from a visitor report are left out: the site still answered.
  const incidents = await Incident.find({
    monitor: monitor._id,
    source: { $ne: 'report' },
    startedAt: { $gte: new Date(Date.now() - PERIOD_DAYS * DAY) },
  })
    .sort({ startedAt: -1 })
    .lean();
  const { costPerMinute, currency } = monitor;
  return { days: PERIOD_DAYS, costPerMinute, currency, ...calculateCost(incidents, costPerMinute) };
}
