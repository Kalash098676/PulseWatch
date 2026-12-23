import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toApiUrl } from '../src/utils/apiUrl.js';
import { linePath, niceMax, niceTicks, splitRuns } from '../src/utils/chart.js';
import { mergeEvents, readEvents } from '../src/utils/eventLog.js';
import { formatBytes, formatDuration } from '../src/utils/format.js';
import { shownStatus } from '../src/utils/status.js';

test('the API address works with and without /api', () => {
  for (const address of ['https://x.com', 'https://x.com/', 'https://x.com/api', 'https://x.com/api/']) {
    assert.equal(toApiUrl(address), 'https://x.com/api');
  }
});

test('the axis ends at a tidy number above every value', () => {
  assert.equal(niceMax(137), 150);
  assert.equal(niceMax(1206), 1500);
  assert.deepEqual(niceTicks(150), [0, 50, 100, 150]);
  for (let value = 1; value < 5000; value += 7) {
    assert.ok(niceMax(value) >= value);
    assert.ok(niceTicks(niceMax(value)).every(Number.isInteger));
  }
});

test('the line stops at failed checks and maintenance', () => {
  const at = (x, extra) => ({ x, y: 0, ...extra });
  const runs = splitRuns([at(1), at(2), at(3, { failed: true }), at(4), at(5, { maintenance: true })]);
  assert.deepEqual(runs.map((run) => run.map(({ x }) => x)), [[1, 2], [4]]);
  assert.equal(linePath(runs), 'M1.0 0.0L2.0 0.0M4.0 0.0');
});

// "." is a good check, "x" a failed one and "u" an unusual one.
const answer = (checks, extra) => ({
  mode: 'normal',
  alerts: [],
  deployment: null,
  graph: [...checks].map((kind, index) => ({
    time: index + 1, ms: 100, failed: kind === 'x', anomaly: kind === 'u',
  })),
  ...extra,
});

test('the event log shows only the first check of each run', () => {
  const ids = readEvents(answer('.xx.uux'), null).map(({ id }) => id);
  assert.deepEqual(ids, ['failed-2', 'unusual-5', 'failed-7']);
  assert.equal(readEvents(answer('xxx'), null).length, 0); // the start is unknown
});

test('the event log adds new events once, newest first', () => {
  const log = mergeEvents([], readEvents(answer('.x'), null));
  assert.equal(mergeEvents(log, readEvents(answer('.xx'), null)), log);
  const control = readEvents(answer('', { mode: 'down' }), { mode: 'normal', receivedAt: 50 });
  assert.deepEqual(mergeEvents(log, control).map(({ time }) => time), [50, 2]);
});

test('values are written in readable units', () => {
  assert.equal(formatDuration(90_000), '1 min 30 s');
  assert.equal(formatDuration(0), '0 s');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(null), '–');
});

test('paused wins over maintenance, and maintenance over the last check', () => {
  assert.equal(shownStatus({ paused: true, maintenance: true, status: 'down' }), 'paused');
  assert.equal(shownStatus({ maintenance: true, status: 'down' }), 'maintenance');
  assert.equal(shownStatus({ status: 'down' }), 'down');
});
