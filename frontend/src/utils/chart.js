// Rounds up to a tidy axis maximum: 137 -> 150, 1206 -> 1500.
export function niceMax(value) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 10)));
  return [1, 1.5, 2, 3, 4, 5, 8, 10].map((step) => step * power).find((step) => step >= value);
}

// Whole numbers for the gridlines of such a maximum: 150 -> 0, 50, 100, 150.
export function niceTicks(max) {
  const first = Number(String(max)[0]);
  const isOneAndAHalf = String(max).startsWith('15');
  let parts = 4; // 200, 400 and 800
  if (isOneAndAHalf || first === 3) parts = 3;
  else if (first === 1 || first === 5) parts = 5;
  return Array.from({ length: parts + 1 }, (_, index) => (max / parts) * index);
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

// The longer the period, the less detail its time labels need.
export function formatAxisTime(time, span) {
  let options = { hour: '2-digit', minute: '2-digit', second: '2-digit' };
  if (span > 1.1 * DAY) options = { month: 'short', day: 'numeric', hour: 'numeric' };
  else if (span > 10 * MINUTE) options = { hour: '2-digit', minute: '2-digit' };
  return new Date(time).toLocaleString([], options);
}

// Splits the points into unbroken runs. A failed check has no meaningful
// response time and maintenance does not count, so the line stops there.
export function splitRuns(points) {
  const runs = [];
  let run = null;
  for (const point of points) {
    if (point.failed || point.maintenance) {
      run = null;
    } else {
      if (!run) runs.push((run = []));
      run.push(point);
    }
  }
  return runs;
}

const toPath = (points) =>
  points.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

export const linePath = (runs) => runs.map(toPath).join('');

// The same line, closed along the bottom of the chart.
export const areaPath = (runs, baseY) =>
  runs.map((run) => `${toPath(run)}L${run.at(-1).x} ${baseY}L${run[0].x} ${baseY}Z`).join('');
