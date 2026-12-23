import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateCost, downtimeOf, gapBetween } from '../src/services/downtimeCost.js';
import { validateMonitor } from '../src/utils/validateMonitor.js';

const MIN = 60_000;
const incident = (values) => ({ _id: 'a', status: 'resolved', startedAt: new Date(0), ...values });

test('a gap counts in full, but at most two intervals', () => {
  assert.equal(gapBetween(0, MIN, 60), MIN);
  assert.equal(gapBetween(0, 600 * MIN, 60), 2 * MIN); // the computer was asleep
  assert.equal(gapBetween(MIN, 0, 60), 0); // the clock was set back
});

test('the three failures that open an incident are two gaps apart', () => {
  assert.equal(downtimeOf([2 * MIN, MIN, 0], 60), 2 * MIN);
  assert.equal(downtimeOf([MIN], 60), 0);
});

test('cost is minutes times loss, and the rows add up to the total', () => {
  const rows = [incident({ downtimeMs: 10 * MIN }), incident({ downtimeMs: 90_000, status: 'open' })];
  const result = calculateCost(rows, 50);
  assert.deepEqual([result.total, result.count, result.downtimeMs], [575, 2, 11.5 * MIN]);
  assert.deepEqual(result.incidents.map(({ cost, ongoing }) => [cost, ongoing]), [[500, false], [75, true]]);

  const thirds = Array.from({ length: 3 }, () => incident({ downtimeMs: 20_000 }));
  assert.equal(calculateCost(thirds, 1).total, 0.99); // 0.33 + 0.33 + 0.33
  assert.equal(calculateCost([], 50).total, 0);
});

test('incidents without a counter use their full duration', () => {
  assert.equal(calculateCost([incident({ resolvedAt: new Date(4 * MIN) })], 10).total, 40);
  assert.equal(calculateCost([incident({ status: 'open' })], 10, 6 * MIN).total, 60);
});

test('loss per minute is validated', () => {
  const parse = (costPerMinute) => validateMonitor({ costPerMinute }, { partial: true }).costPerMinute;
  assert.deepEqual([parse('12.50'), parse(0), parse(''), parse(1_000_000)], [12.5, 0, 0, 1_000_000]);
  for (const bad of [-1, 'abc', 1.234, 1_000_001, null, [], {}, '1e3', 'Infinity']) {
    assert.throws(() => parse(bad), /highlighted/, String(bad));
  }
  assert.throws(() => validateMonitor({ currency: 'XXX' }, { partial: true }), /highlighted/);
});
