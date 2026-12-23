import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffSchemas, extractSchema, isBreaking } from '../src/services/schemaDiff.js';

const fieldsOf = (json) => extractSchema(json).fields;
// Short form of the differences, for example ['missing user.name']
const compare = (before, after) =>
  diffSchemas(fieldsOf(before), fieldsOf(after)).map(({ kind, path }) => `${kind} ${path}`);

test('fields, nested objects and lists become paths with types', () => {
  const fields = fieldsOf({ user: { name: 'Asha' }, items: [{ price: 5 }, { price: null }], 'a.b': true });
  assert.deepEqual(fields.map(({ path, types }) => `${path}: ${types.join('/')}`), [
    ': object', 'user: object', 'user.name: string', 'items: array', 'items[]: object',
    'items[].price: number/null', '["a.b"]: boolean',
  ]);
});

test('missing fields, changed types and new fields are found', () => {
  assert.deepEqual(
    compare({ id: 1, name: 'x', items: [{ price: 5 }] }, { id: '1', items: [{ price: 5, tax: 1 }] }),
    ['missing name', 'type id', 'added items[].tax'],
  );
  assert.equal(isBreaking({ kind: 'added' }), false);
});

test('only the outermost missing object is reported', () => {
  assert.deepEqual(compare({ user: { name: 'x', city: { zip: 1 } } }, {}), ['missing user']);
  assert.deepEqual(compare({ user: { name: 'x' } }, { user: 'x' }), ['type user']);
});

test('null and empty lists are not changes', () => {
  assert.deepEqual(compare({ name: 'x', items: [{ id: 1 }] }, { name: null, items: [] }), []);
  assert.deepEqual(compare({ name: null }, { name: 'x' }), []);
  assert.deepEqual(compare({ user: { name: 'x' } }, { user: null }), []);
});

test('a field counts as present if any item of the list has it', () => {
  assert.deepEqual(compare([{ a: 1, b: 1 }], [{ a: 1 }, { a: 1, b: 2 }]), []);
  assert.deepEqual(compare([{ a: 1, b: 1 }], [{ a: 1 }, { a: 1 }]), ['missing [].b']);
});

test('unusable responses are reported, not compared', () => {
  assert.equal(extractSchema(undefined).problem, 'not-json');
  const huge = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`f${i}`, i]));
  assert.equal(extractSchema(huge).problem, 'too-many-fields');
  let deep = {};
  for (let i = 0; i < 5000; i += 1) deep = { deep };
  assert.ok(extractSchema(deep).fields.length <= 11);
});
