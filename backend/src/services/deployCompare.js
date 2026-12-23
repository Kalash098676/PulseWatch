import { Check, COUNTED } from '../models/Check.js';
import { Deployment } from '../models/Deployment.js';

const HOUR = 60 * 60 * 1000;
export const COMPARE_WINDOWS = { '1h': HOUR, '6h': 6 * HOUR, '24h': 24 * HOUR };

export const MIN_CHECKS = 5; // needed on each side of the deployment
const SPEED_CHANGE = 0.2; // 20% ...
const SPEED_CHANGE_MS = 20; // ... and at least 20 ms, so 10 -> 13 ms is ignored
const ERROR_CHANGE = 5; // percentage points

// Both sides must cover the same amount of time, and neither may reach into
// another version of the site. So the shortest of these limits wins.
export function equalWindow({ requested, deployedAt, now, previous, next }) {
  const limits = [requested, (next ?? now) - deployedAt];
  if (previous != null) limits.push(deployedAt - previous);
  return Math.max(0, Math.min(...limits));
}

// Decides the verdict from two summaries: { checks, averageMs, errorRate }.
export function judge(before, after) {
  if (before.checks < MIN_CHECKS || after.checks < MIN_CHECKS) return 'not-enough-data';

  const errors = after.errorRate - before.errorRate;
  // The average is missing when every check on that side failed.
  const speedKnown = before.averageMs != null && after.averageMs != null;
  const ms = speedKnown ? after.averageMs - before.averageMs : 0;
  const speedMatters =
    Math.abs(ms) >= SPEED_CHANGE_MS && Math.abs(ms) >= before.averageMs * SPEED_CHANGE;

  if (errors >= ERROR_CHANGE || (speedMatters && ms > 0)) return 'worse';
  if (errors <= -ERROR_CHANGE || (speedMatters && ms < 0)) return 'better';
  return 'similar';
}

async function summarise(monitorId, from, to) {
  const [row] = await Check.aggregate([
    {
      $match: {
        monitor: monitorId,
        ...COUNTED,
        checkedAt: { $gte: new Date(from), $lt: new Date(to) },
      },
    },
    {
      $group: {
        _id: null,
        checks: { $sum: 1 },
        failed: { $sum: { $cond: ['$ok', 0, 1] } },
        average: { $avg: { $cond: ['$ok', '$responseTimeMs', null] } },
      },
    },
  ]);
  if (!row) return { checks: 0, averageMs: null, errorRate: null };
  return {
    checks: row.checks,
    averageMs: row.average == null ? null : Math.round(row.average),
    errorRate: Math.round((row.failed / row.checks) * 1000) / 10,
  };
}

export async function compareDeployment(monitor, deployment, requested) {
  const deployedAt = deployment.deployedAt.getTime();
  const [previous, next] = await Promise.all([
    Deployment.findOne({ monitor: monitor._id, deployedAt: { $lt: deployment.deployedAt } })
      .sort({ deployedAt: -1 }),
    Deployment.findOne({ monitor: monitor._id, deployedAt: { $gt: deployment.deployedAt } })
      .sort({ deployedAt: 1 }),
  ]);

  // Checks from before a settings change describe a different page.
  const configChangedAt = monitor.configChangedAt.getTime();
  const starts = [previous?.deployedAt.getTime()];
  if (configChangedAt < deployedAt) starts.push(configChangedAt);
  const known = starts.filter((time) => time != null);

  const length = equalWindow({
    requested,
    deployedAt,
    now: Date.now(),
    previous: known.length ? Math.max(...known) : null,
    next: next?.deployedAt.getTime(),
  });
  const [before, after] = await Promise.all([
    summarise(monitor._id, deployedAt - length, deployedAt),
    summarise(monitor._id, deployedAt, deployedAt + length),
  ]);
  return {
    windowMs: length,
    requestedMs: requested,
    minChecks: MIN_CHECKS,
    before,
    after,
    verdict: judge(before, after),
  };
}
