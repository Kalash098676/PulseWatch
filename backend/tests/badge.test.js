import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errorBadge, escapeXml, statusBadge } from '../src/services/badge.js';
import { overallStatus } from '../src/services/publicStatus.js';

test('every status is written as text, not only shown as a colour', () => {
  const words = {
    operational: 'operational', degraded: 'degraded', down: 'down',
    maintenance: 'maintenance', paused: 'paused', pending: 'no data', unknown: 'no data',
  };
  for (const [status, word] of Object.entries(words)) {
    assert.match(statusBadge('Shop', status), new RegExp(`aria-label="Shop: ${word}"`));
  }
  assert.match(errorBadge('not found'), /status: not found/);
});

test('a name cannot put code into the image', () => {
  const svg = statusBadge('"><script>x()</script>', 'down');
  assert.doesNotMatch(svg, /<script/);
  assert.match(svg, /&quot;&gt;&lt;script&gt;/);
  assert.equal(escapeXml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(escapeXml('a\u0000b\u001bc'), 'a b c');
  assert.equal(escapeXml('\ud83d'), '\ufffd'); // half an emoji
});

test('long names are shortened, before escaping', () => {
  const svg = statusBadge('&'.repeat(80), 'down');
  assert.ok(svg.includes(`<title>${'&amp;'.repeat(29)}…: down</title>`));
  assert.ok(Number(svg.match(/width="(\d+)"/)[1]) < 300);
});

test('the worst service decides the overall status', () => {
  assert.equal(overallStatus(['operational', 'maintenance', 'down', 'degraded']), 'down');
  assert.equal(overallStatus(['operational', 'maintenance', 'degraded']), 'degraded');
  assert.equal(overallStatus(['operational', 'maintenance']), 'maintenance');
  assert.equal(overallStatus(['paused', 'operational', 'pending']), 'operational');
  assert.equal(overallStatus(['paused']), 'pending');
  assert.equal(overallStatus([]), 'pending');
});
