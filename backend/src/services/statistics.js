import { Check, COUNTED } from '../models/Check.js';

const MINUTE = 60 * 1000;
export const DAY = 24 * 60 * MINUTE;

// Each graph range is grouped so that it never has more than about 170 points.
export const RANGES = {
  '1h': { length: 60 * MINUTE, bucket: 30 * 1000 },
  '24h': { length: DAY, bucket: 10 * MINUTE },
  '7d': { length: 7 * DAY, bucket: 60 * MINUTE },
};

const percent = (good, total) => (total ? Math.round((good / total) * 10000) / 100 : null);
const daysAgo = (days) => new Date(Date.now() - days * DAY);
const sumIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

// Uptime = successful checks / all checks. null means there is no data yet.
export async function getUptime(monitorId, days) {
  const [row] = await Check.aggregate([
    { $match: { monitor: monitorId, ...COUNTED, checkedAt: { $gte: daysAgo(days) } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        good: sumIf('$ok'),
        unusual: sumIf({ $and: ['$ok', '$isAnomaly'] }),
        average: { $avg: { $cond: ['$ok', '$responseTimeMs', null] } },
      },
    },
  ]);
  return {
    checks: row?.total ?? 0,
    good: row?.good ?? 0,
    unusual: row?.unusual ?? 0,
    uptime: percent(row?.good, row?.total),
    averageMs: row?.average == null ? null : Math.round(row.average),
  };
}

// Points for the response time graph: the average of each time bucket, plus
// whether the bucket contains a failure or an anomaly. A bucket with nothing but
// maintenance checks is marked and has no value.
export async function getGraph(monitorId, { length, bucket }) {
  const time = { $toLong: '$checkedAt' };
  const counted = { $ne: ['$maintenance', true] };
  const rows = await Check.aggregate([
    { $match: { monitor: monitorId, checkedAt: { $gte: new Date(Date.now() - length) } } },
    {
      $group: {
        _id: { $subtract: [time, { $mod: [time, bucket] }] },
        ms: { $avg: { $cond: [counted, '$responseTimeMs', null] } },
        counted: sumIf(counted),
        failures: sumIf({ $and: [counted, { $not: ['$ok'] }] }),
        anomalies: sumIf('$isAnomaly'),
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({
    time: row._id,
    ms: row.ms == null ? null : Math.round(row.ms),
    maintenance: row.counted === 0,
    failed: row.failures > 0,
    anomaly: row.anomalies > 0,
  }));
}

// One entry per day (UTC) for the bars on the public status page.
export async function getDailyUptime(monitorId, days) {
  const rows = await Check.aggregate([
    { $match: { monitor: monitorId, ...COUNTED, checkedAt: { $gte: daysAgo(days) } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$checkedAt' } },
        total: { $sum: 1 },
        good: sumIf('$ok'),
      },
    },
  ]);
  const byDate = new Map(rows.map((row) => [row._id, percent(row.good, row.total)]));

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.now() - (days - 1 - index) * DAY).toISOString().slice(0, 10);
    return { date, uptime: byDate.get(date) ?? null };
  });
}
