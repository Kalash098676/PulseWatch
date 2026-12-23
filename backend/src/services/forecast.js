import { Check, COUNTED } from '../models/Check.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const RECENT = 7 * DAY; // how far back the forecast looks

// Many sites are slower at certain times of day. In one day of data that looks
// like a trend, so two full days are needed.
export const MIN_SPAN_HOURS = 48;
const MIN_POINTS = 36; // hourly averages; allows some gaps in those two days
const MAX_AGE = 3 * HOUR; // older data says little about today
const MIN_FIT = 0.3; // the line must explain 30% of the ups and downs (R squared)
const MIN_RISE = 0.05; // and rise by 5% of the average over the period
const HORIZON = 30 * DAY; // guessing further ahead would not be honest

// Linear regression with the least squares method: the straight line
// y = intercept + slope * x that is closest to all points.
export function fitLine(points) {
  const n = points.length;
  const meanX = points.reduce((sum, { x }) => sum + x, 0) / n;
  const meanY = points.reduce((sum, { y }) => sum + y, 0) / n;

  let together = 0; // how x and y move together
  let spreadX = 0;
  let spreadY = 0;
  for (const { x, y } of points) {
    together += (x - meanX) * (y - meanY);
    spreadX += (x - meanX) ** 2;
    spreadY += (y - meanY) ** 2;
  }
  const slope = spreadX === 0 ? 0 : together / spreadX;
  return {
    slope,
    intercept: meanY - slope * meanX,
    meanY,
    // 1 = all points are on the line, 0 = the line explains nothing
    fit: spreadX === 0 || spreadY === 0 ? 0 : together ** 2 / (spreadX * spreadY),
  };
}

// history: hourly averages [{ time, ms }], oldest first.
export function forecast(history, limitMs, now) {
  const first = history[0]?.time;
  const last = history.at(-1)?.time;
  const spanHours = history.length ? Math.round((last - first) / HOUR) : 0;
  const progress = { hours: Math.min(spanHours, MIN_SPAN_HOURS), neededHours: MIN_SPAN_HOURS };

  if (history.length > 0 && now - last > MAX_AGE) return { state: 'no-recent-data', ...progress };
  if (spanHours < MIN_SPAN_HOURS || history.length < MIN_POINTS) {
    return { state: 'not-enough-data', ...progress };
  }

  // x is measured in days, so the slope reads as "ms per day".
  const line = fitLine(history.map(({ time, ms }) => ({ x: (time - first) / DAY, y: ms })));
  const at = (time) => line.intercept + line.slope * ((time - first) / DAY);
  const days = (last - first) / DAY;
  const rising = line.slope > 0 && line.fit >= MIN_FIT && line.slope * days >= MIN_RISE * line.meanY;

  // Without a trend the average describes today better than the end of the line.
  const currentMs = rising ? at(last) : line.meanY;
  const result = { currentMs: Math.round(currentMs), fit: Math.round(line.fit * 100) / 100 };
  if (rising) {
    result.msPerDay = Math.round(line.slope * 10) / 10;
    result.line = [{ time: first, ms: at(first) }, { time: last, ms: currentMs }];
  }

  if (currentMs >= limitMs) return { state: 'over-limit', ...result };
  if (!rising) return { state: 'no-upward-trend', ...result };

  const crossesAt = last + ((limitMs - currentMs) / line.slope) * DAY;
  if (crossesAt - now > HORIZON) return { state: 'rising-slowly', ...result };
  return {
    state: 'rising',
    ...result,
    crossesAt: new Date(crossesAt),
    line: [result.line[0], { time: crossesAt, ms: limitMs }],
  };
}

// Average response time of the healthy checks in each hour.
async function getHourlyAverages(monitor) {
  const since = Math.max(Date.now() - RECENT, monitor.configChangedAt.getTime());
  const time = { $toLong: '$checkedAt' };
  const rows = await Check.aggregate([
    {
      $match: {
        monitor: monitor._id,
        ...COUNTED,
        ok: true,
        checkedAt: { $gte: new Date(since) },
      },
    },
    {
      $group: {
        _id: { $subtract: [time, { $mod: [time, HOUR] }] },
        ms: { $avg: '$responseTimeMs' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ time: row._id, ms: Math.round(row.ms) }));
}

export async function forecastMonitor(monitor) {
  const history = await getHourlyAverages(monitor);
  return {
    limitMs: monitor.responseLimitMs,
    history,
    ...forecast(history, monitor.responseLimitMs, Date.now()),
  };
}
