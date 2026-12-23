import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitLine, forecast } from '../src/services/forecast.js';

const HOUR = 3_600_000;
const START = Date.UTC(2026, 0, 1);
// Hourly averages where `ms(hour)` gives the response time.
const series = (hours, ms) =>
  Array.from({ length: hours + 1 }, (_, hour) => ({ time: START + hour * HOUR, ms: ms(hour) }));
const run = (history, limit = 500) => forecast(history, limit, history.at(-1).time);
const wobble = (hour) => (hour % 3) * 8 - 8; // repeatable "noise"

test('the regression finds the exact line', () => {
  const line = fitLine([{ x: 0, y: 10 }, { x: 1, y: 12 }, { x: 2, y: 14 }]);
  assert.deepEqual([line.slope, line.intercept, line.fit], [2, 10, 1]);
  assert.equal(fitLine([{ x: 1, y: 5 }, { x: 1, y: 9 }]).slope, 0); // no division by zero
});

test('a steady rise predicts when the limit is crossed', () => {
  // 100 ms rising by 48 ms a day: 244 ms after 3 days, so 256 ms or 5.33 days to go.
  const result = run(series(72, (hour) => 100 + hour * 2));
  assert.equal(result.state, 'rising');
  assert.equal(result.msPerDay, 48);
  assert.equal(result.currentMs, 244);
  assert.equal(result.crossesAt.getTime(), START + 200 * HOUR);
});

test('too little or old data gives no forecast', () => {
  assert.equal(forecast([], 500, START).state, 'not-enough-data');
  const short = run(series(30, (hour) => 100 + hour * 5));
  assert.deepEqual([short.state, short.hours, short.neededHours], ['not-enough-data', 30, 48]);
  const old = series(72, (hour) => 100 + hour * 2);
  assert.equal(forecast(old, 500, old.at(-1).time + 5 * HOUR).state, 'no-recent-data');
});

test('flat, falling and tiny changes are not an upward trend', () => {
  assert.equal(run(series(72, () => 100)).state, 'no-upward-trend');
  assert.equal(run(series(72, (hour) => 300 - hour * 2)).state, 'no-upward-trend');
  assert.equal(run(series(72, (hour) => 100 + hour * 0.02)).state, 'no-upward-trend');
});

test('a daily rhythm is not mistaken for a slowdown, whenever it starts', () => {
  for (let shift = 0; shift < 24; shift += 1) {
    const daily = (hour) =>
      200 + 80 * Math.sin((2 * Math.PI * (hour + shift)) / 24) + wobble(hour);
    assert.equal(run(series(48, daily)).state, 'no-upward-trend', `start at hour ${shift}`);
  }
});

test('over the limit and very slow rises have their own answers', () => {
  assert.equal(run(series(72, () => 600)).state, 'over-limit');
  assert.equal(run(series(72, (hour) => 400 + hour * 2)).state, 'over-limit');
  assert.equal(run(series(72, (hour) => 100 + hour * 0.2), 5000).state, 'rising-slowly');
});
