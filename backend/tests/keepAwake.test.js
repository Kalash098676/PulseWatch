import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startKeepAwake } from '../src/services/keepAwake.js';

test('the server visits its public address before 15 minutes pass, and survives errors', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  t.mock.method(console, 'log', () => {});
  const errors = t.mock.method(console, 'error', () => {});
  const visits = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });

  const timer = startKeepAwake('https://api.example.com');
  t.mock.timers.tick(14 * 60 * 1000);
  t.mock.timers.tick(14 * 60 * 1000);
  await new Promise(setImmediate);
  clearInterval(timer);

  assert.equal(visits.mock.callCount(), 2);
  assert.equal(visits.mock.calls[0].arguments[0], 'https://api.example.com/api/health');
  assert.equal(errors.mock.callCount(), 2);
});

test('without a public address nothing starts', () => {
  assert.equal(startKeepAwake(undefined), null);
});
