import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildReport, formatDuration, isTimeZone } from '../src/services/incidentReport.js';

const at = (time) => new Date(`2026-03-01T${time}Z`);
const monitor = { name: 'Shop', url: 'https://shop.com/', costPerMinute: 987, currency: 'EUR' };
const incident = {
  status: 'resolved',
  source: 'automatic',
  cause: 'Server answered with status 503.',
  hint: { type: 'server-error', matching: 3, of: 3 },
  firstFailureAt: at('10:00:00'),
  startedAt: at('10:02:00'),
  resolvedAt: at('10:20:30'),
  downtimeMs: 19 * 60_000,
  updates: [
    { message: 'We are\nlooking into it.', createdAt: at('10:05:00') },
    { message: 'The service has recovered.', createdAt: at('10:20:30') },
  ],
};
const build = (changes, timeZone = 'UTC') =>
  buildReport({ incident: { ...incident, ...changes }, monitor, timeZone, now: at('11:00:00').getTime() });

test('the whole report is exactly the filled template', () => {
  assert.equal(build(), `# Incident report: Shop

## Summary
Shop was not working correctly for 20 min 30 s. The incident is resolved.

## Facts
- Service: Shop (https://shop.com/)
- Start: Mar 1, 2026, 10:00:00 AM
- End: Mar 1, 2026, 10:20:30 AM
- Duration: 20 min 30 s
- Measured downtime: 19 min

## Cause
- What the checks saw: Server answered with status 503.
- Likely cause: Server error (3 of 3 failed checks). The server answered, but reported a failure of its own.
- The likely cause is a hint from outside the service, not a confirmed diagnosis.

## Updates
- Mar 1, 2026, 10:05:00 AM: We are looking into it.
- Mar 1, 2026, 10:20:30 AM: The service has recovered.

Created by PulseWatch on Mar 1, 2026, 11:00:00 AM. All times are in the time zone UTC.`);
});

test('an open incident says so everywhere', () => {
  const report = build({ status: 'open', resolvedAt: undefined, updates: [] });
  assert.match(report, /for 1 h so far\. The incident is still open\./);
  assert.match(report, /End: still open/);
  assert.match(report, /No updates were posted\./);
});

test('private data stays out: cost and the words of a visitor', () => {
  const report = build({
    source: 'report', cause: 'Visitor report: call me on 555', hint: undefined, downtimeMs: undefined,
  });
  assert.match(report, /A visitor reported this problem\./);
  assert.doesNotMatch(report, /555|987|EUR|Measured downtime/);
  assert.doesNotMatch(build(), /987|EUR/);
});

test('older incidents without the new fields still work', () => {
  const report = build({ hint: undefined, firstFailureAt: undefined, downtimeMs: undefined });
  assert.match(report, /Start: Mar 1, 2026, 10:02:00 AM/);
  assert.doesNotMatch(report, /Likely cause|undefined|NaN/);
});

test('times follow the chosen time zone, and bad zones are refused', () => {
  assert.match(build({}, 'Asia/Kolkata'), /Start: Mar 1, 2026, 3:30:00 PM/);
  assert.deepEqual(['Asia/Kolkata', 'UTC', 'Mars/Base', '', undefined, ['UTC']].map(isTimeZone), [true, true, false, false, false, false]);
});

test('durations', () => {
  assert.deepEqual([0, 59_000, 3_600_000, 90_061_000].map(formatDuration), ['0 s', '59 s', '1 h', '1 d 1 h 1 min 1 s']);
});
