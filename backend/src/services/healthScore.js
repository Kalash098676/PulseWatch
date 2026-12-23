// The health score of the last 24 hours: three parts that add up to 100.
// A pure function of numbers the app already has, so it needs no own query.

export const MIN_CHECKS = 10; // fewer checks would make the score jump around

const UPTIME_POINTS = 50; // being reachable matters most
const SPEED_POINTS = 30;
const STABILITY_POINTS = 20;

// Gives all points at `best`, none at `worst`, and a straight line in between.
function scale(value, best, worst, points) {
  const share = (value - worst) / (best - worst);
  return Math.round(Math.min(Math.max(share, 0), 1) * points);
}

// good: successful checks, unusual: successful checks flagged by the ML
export function healthScore({ checks, good, unusual, averageMs, limitMs }) {
  if (checks < MIN_CHECKS) return { score: null, checks, neededChecks: MIN_CHECKS };

  const uptime = (good / checks) * 100;
  // Without one successful check there is no speed or stability to reward.
  const unusualRate = good > 0 ? (unusual / good) * 100 : null;

  const parts = [
    {
      name: 'uptime',
      value: Math.round(uptime * 100) / 100,
      points: scale(uptime, 100, 95, UPTIME_POINTS),
      max: UPTIME_POINTS,
    },
    {
      name: 'speed',
      value: averageMs,
      points: good > 0 ? scale(averageMs, limitMs / 2, limitMs, SPEED_POINTS) : 0,
      max: SPEED_POINTS,
    },
    {
      name: 'stability',
      value: unusualRate == null ? null : Math.round(unusualRate * 10) / 10,
      // In our evaluation about 5% of normal checks were flagged by mistake,
      // so that much costs nothing.
      points: good > 0 ? scale(unusualRate, 5, 25, STABILITY_POINTS) : 0,
      max: STABILITY_POINTS,
    },
  ];

  const score = parts.reduce((sum, part) => sum + part.points, 0);
  let label = 'poor';
  if (score >= 90) label = 'healthy';
  else if (score >= 70) label = 'fair';
  return { score, label, limitMs, parts };
}
