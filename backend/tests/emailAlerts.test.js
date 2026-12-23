import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCode, hashCode, writeAlertEmail } from '../src/services/emailAlerts.js';

test('codes have six digits', () => {
  for (let i = 0; i < 200; i += 1) assert.match(createCode(), /^\d{6}$/);
});

test('a saved code does not reveal the code and belongs to one user', () => {
  assert.equal(hashCode('a', '123456'), hashCode('a', '123456'));
  assert.notEqual(hashCode('a', '123456'), hashCode('b', '123456'));
  assert.ok(!hashCode('a', '123456').includes('123456'));
});

test('the alert email says what happened and where to look', () => {
  const monitor = { _id: 'm1', name: 'Shop\nBcc: x@example.com' };
  const down = writeAlertEmail(monitor, 'down', 'Shop is down. Timeout.', 'https://pw.example');
  assert.equal(down.subject, 'Shop Bcc: x@example.com is down'); // still one line
  assert.match(down.text, /^Shop is down\. Timeout\./);
  assert.match(down.text, /https:\/\/pw\.example\/monitors\/m1/);
  assert.match(writeAlertEmail(monitor, 'recovered', '', '').subject, /has recovered$/);
});
