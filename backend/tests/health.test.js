import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthScore } from '../src/services/healthScore.js';

const perfect = { checks: 1000, good: 1000, unusual: 0, averageMs: 100, limitMs: 1000 };
const points = (changes) => healthScore({ ...perfect, ...changes }).parts.map((part) => part.points);

test('a reachable, fast and steady site scores 100', () => {
  const result = healthScore(perfect);
  assert.deepEqual([result.score, result.label], [100, 'healthy']);
});

test('each percent of downtime costs 10 points, down to 0 at 95%', () => {
  assert.deepEqual(points({ good: 990 }), [40, 30, 20]);
  assert.deepEqual(points({ good: 950 }), [0, 30, 20]);
  assert.deepEqual(points({ good: 500 }), [0, 30, 20]);
});

test('speed is full up to half of the limit and 0 at the limit', () => {
  assert.deepEqual(points({ averageMs: 500 }), [50, 30, 20]);
  assert.deepEqual(points({ averageMs: 750 }), [50, 15, 20]);
  assert.deepEqual(points({ averageMs: 3000 }), [50, 0, 20]);
});

test('up to 5% unusual checks are free, 25% cost everything', () => {
  assert.deepEqual(points({ unusual: 50 }), [50, 30, 20]);
  assert.deepEqual(points({ unusual: 150 }), [50, 30, 10]);
  assert.deepEqual(points({ unusual: 400 }), [50, 30, 0]);
});

test('a site that is always down scores 0, not NaN', () => {
  const result = healthScore({ checks: 100, good: 0, unusual: 0, averageMs: null, limitMs: 1000 });
  assert.deepEqual([result.score, result.label], [0, 'poor']);
});

test('the parts always add up to the score, and few checks give none', () => {
  for (let good = 940; good <= 1000; good += 1) {
    const result = healthScore({ ...perfect, good, averageMs: good * 0.7, unusual: 1000 - good });
    assert.equal(result.parts.reduce((sum, part) => sum + part.points, 0), result.score);
    assert.ok(result.score >= 0 && result.score <= 100);
  }
  assert.equal(healthScore({ ...perfect, checks: 9, good: 9 }).score, null);
});
