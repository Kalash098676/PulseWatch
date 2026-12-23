import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateReport } from '../src/utils/validateReport.js';

test('a report needs only a message', () => {
  assert.deepEqual(validateReport({ message: ' Checkout fails ' }), {
    message: 'Checkout fails', monitorId: '', email: '',
  });
});

test('a report rejects a bad message, service and email', () => {
  assert.throws(() => validateReport({ message: '', monitorId: 'abc', email: 'nope' }), (err) => {
    assert.deepEqual(Object.keys(err.fields), ['message', 'monitorId', 'email']);
    return true;
  });
  assert.throws(() => validateReport({ message: 'x'.repeat(301) }), { status: 400 });
  assert.throws(() => validateReport({ message: { $gt: '' } }), { status: 400 });
});
