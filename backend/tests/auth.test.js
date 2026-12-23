import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rateLimit } from '../src/middleware/rateLimit.js';
import { createSlug } from '../src/utils/slug.js';
import { validateLogin, validateSignup } from '../src/utils/validateAuth.js';

test('signup input is trimmed and the email is lowercased', () => {
  const result = validateSignup({
    name: '  Asha Rao ',
    email: ' Asha@Example.com ',
    password: 'correct-horse',
  });
  assert.deepEqual(result, {
    name: 'Asha Rao',
    email: 'asha@example.com',
    password: 'correct-horse',
  });
});

test('signup reports every invalid field', () => {
  assert.throws(
    () => validateSignup({ name: 'A', email: 'nope', password: 'short' }),
    (err) => {
      assert.equal(err.status, 400);
      assert.deepEqual(Object.keys(err.fields), ['name', 'email', 'password']);
      return true;
    },
  );
});

test('signup rejects passwords longer than the bcrypt limit', () => {
  const body = { name: 'Asha', email: 'a@b.co', password: 'x'.repeat(73) };
  assert.throws(() => validateSignup(body), { status: 400 });
});

test('login rejects objects and missing bodies (NoSQL injection)', () => {
  assert.throws(() => validateLogin({ email: { $gt: '' }, password: 'x' }), { status: 400 });
  assert.throws(() => validateLogin(undefined), { status: 400 });
});

test('slugs are URL safe, even for non-Latin names', () => {
  assert.match(createSlug('Asha  Rao!'), /^asha-rao-[0-9a-f]{6}$/);
  assert.match(createSlug('आशा'), /^user-[0-9a-f]{6}$/);
});

test('rate limiter blocks after the maximum, separately for each IP', () => {
  const limiter = rateLimit({ windowMs: 60_000, max: 2 });
  const res = { set() {} };
  const hit = (ip) => limiter({ ip }, res, () => {});

  hit('1.1.1.1');
  hit('1.1.1.1');
  assert.throws(() => hit('1.1.1.1'), { status: 429 });
  assert.doesNotThrow(() => hit('2.2.2.2'));
});
