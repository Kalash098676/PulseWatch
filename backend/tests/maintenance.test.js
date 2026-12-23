import assert from 'node:assert/strict';
import { test } from 'node:test';
import { windowState } from '../src/services/maintenance.js';
import { validateMaintenance } from '../src/utils/validateMaintenance.js';

const NOW = Date.UTC(2026, 0, 1, 12, 0, 30);
const MIN = 60_000;
const iso = (offset) => new Date(NOW + offset).toISOString();
const plan = (body) => validateMaintenance({ minutes: 60, ...body }, NOW);
const refused = (body, field) =>
  assert.throws(() => plan(body), (err) => err.status === 400 && field in err.fields, JSON.stringify(body));

test('the start belongs to the window, the end does not', () => {
  const window = { startsAt: new Date(1000), endsAt: new Date(2000) };
  const states = [999, 1000, 1999, 2000].map((time) => windowState(window, new Date(time)));
  assert.deepEqual(states, ['upcoming', 'active', 'active', 'over']);
});

test('an empty start means now, a later one is kept', () => {
  assert.deepEqual(plan({ note: '  Upgrade ' }), {
    startsAt: new Date(NOW), endsAt: new Date(NOW + 60 * MIN), note: 'Upgrade',
  });
  assert.equal(plan({ startsAt: iso(MIN * 90) }).startsAt.getTime(), NOW + 90 * MIN);
});

test('real downtime cannot be hidden afterwards', () => {
  refused({ startsAt: iso(-2 * MIN) }, 'startsAt');
  refused({ startsAt: iso(-24 * 60 * MIN), minutes: 2000 }, 'startsAt');
  // "This minute" is accepted, but still begins now and not earlier.
  assert.equal(plan({ startsAt: iso(-30_000) }).startsAt.getTime(), NOW);
});

test('bad input is refused with the name of the field', () => {
  for (const startsAt of ['tomorrow', '2026-01-02T10:00', 5, {}, iso(366 * 24 * 60 * MIN)]) {
    refused({ startsAt }, 'startsAt');
  }
  for (const minutes of [4, 10_081, 7.5, '60', null, undefined, -60]) refused({ minutes }, 'minutes');
  refused({ note: 'x'.repeat(201) }, 'note');
  assert.throws(() => validateMaintenance(undefined, NOW));
});
