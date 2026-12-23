import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equalWindow, judge } from '../src/services/deployCompare.js';

const MINUTE = 60_000;
const side = (averageMs, errorRate = 0, checks = 10) => ({ averageMs, errorRate, checks });

test('the window grows after a deployment until it reaches the chosen length', () => {
  const base = { requested: 60 * MINUTE, deployedAt: 1000 * MINUTE };
  assert.equal(equalWindow({ ...base, now: 1010 * MINUTE }), 10 * MINUTE);
  assert.equal(equalWindow({ ...base, now: 1500 * MINUTE }), 60 * MINUTE);
});

test('the window never reaches into another deployment', () => {
  const base = { requested: 60 * MINUTE, deployedAt: 1000 * MINUTE, now: 2000 * MINUTE };
  assert.equal(equalWindow({ ...base, previous: 980 * MINUTE }), 20 * MINUTE);
  assert.equal(equalWindow({ ...base, next: 1015 * MINUTE }), 15 * MINUTE);
});

test('the verdict needs enough checks on both sides', () => {
  assert.equal(judge(side(100, 0, 4), side(900)), 'not-enough-data');
  assert.equal(judge(side(100), side(null, null, 0)), 'not-enough-data');
});

test('the verdict looks at speed and errors', () => {
  assert.equal(judge(side(100), side(110)), 'similar');
  assert.equal(judge(side(100), side(150)), 'worse');
  assert.equal(judge(side(150), side(100)), 'better');
  assert.equal(judge(side(10), side(15)), 'similar'); // +50%, but only 5 ms
  assert.equal(judge(side(100), side(100, 10)), 'worse');
  assert.equal(judge(side(100, 10), side(100)), 'better');
  assert.equal(judge(side(150), side(80, 20)), 'worse'); // faster, but failing
  assert.equal(judge(side(100), side(null, 100)), 'worse'); // every check failed
});
