import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextState } from '../src/services/monitorState.js';
import { createScheduler } from '../src/services/scheduler.js';
import { validateMonitor } from '../src/utils/validateMonitor.js';

const START = { incidentOpen: false, consecutiveFailures: 0, consecutiveSuccesses: 0, anomalyStreak: 0 };
const good = { ok: true, isAnomaly: false };
const odd = { ok: true, isAnomaly: true };
const bad = { ok: false, isAnomaly: false };

// Feeds checks through nextState and lists what happened after each one.
function play(checks) {
  let state = START;
  return checks.map((check) => {
    state = nextState(state, check);
    return state.event ? `${state.status}:${state.event}` : state.status;
  });
}

test('an incident opens after 3 failures and closes after 2 successes', () => {
  assert.deepEqual(play([good, bad, bad, bad, bad, good, good, good]), [
    'operational', 'degraded', 'degraded', 'down:incident-opened', 'down',
    'degraded', 'operational:incident-closed', 'operational',
  ]);
});

test('a success in between resets the failure count, and the other way round', () => {
  assert.ok(play([bad, bad, good, bad, bad]).every((step) => !step.includes('incident')));
  assert.equal(play([bad, bad, bad, good, bad, good]).at(-1), 'degraded');
});

test('only 3 unusual checks in a row alert, and only once', () => {
  assert.deepEqual(play([odd, odd, good]), ['operational', 'operational', 'operational']);
  assert.deepEqual(play([odd, odd, odd, odd, good]), [
    'operational', 'operational', 'degraded:anomaly-confirmed', 'degraded', 'operational',
  ]);
});

test('the scheduler never overlaps checks and stops when asked', async () => {
  let active = 0;
  let most = 0;
  let total = 0;
  const scheduler = createScheduler(async () => {
    total += 1;
    active += 1;
    most = Math.max(most, active);
    await new Promise((resolve) => setTimeout(resolve, 55)); // slower than the interval
    active -= 1;
  });
  scheduler.start({ _id: 'a', intervalSeconds: 0.01 });
  await new Promise((resolve) => setTimeout(resolve, 250));
  scheduler.stop('a');
  assert.equal(most, 1);
  assert.ok(total >= 2);

  const totalAtStop = total;
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(total, totalAtStop);
});

test('monitor input is validated, and edits may be partial', () => {
  const input = { name: ' Shop ', url: 'https://example.com', intervalSeconds: 60, user: 'someone' };
  assert.deepEqual(validateMonitor(input), {
    name: 'Shop', url: 'https://example.com/', intervalSeconds: 60,
  });
  assert.throws(() => validateMonitor({}), (err) => {
    assert.deepEqual(Object.keys(err.fields), ['name', 'url', 'intervalSeconds']);
    return true;
  });
  assert.throws(() => validateMonitor({ ...input, url: 'http://10.0.0.1' }), { status: 400 });
  assert.deepEqual(validateMonitor({ paused: true }, { partial: true }), { paused: true });
});
