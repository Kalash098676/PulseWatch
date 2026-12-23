import assert from 'node:assert/strict';
import test from 'node:test';
import { parseOrigins } from '../src/utils/origins.js';

test('one address, or several separated by commas', () => {
  assert.deepEqual(parseOrigins('https://a.com'), ['https://a.com']);
  assert.deepEqual(parseOrigins('http://localhost:5173, https://a.com/,'), [
    'http://localhost:5173',
    'https://a.com',
  ]);
});
