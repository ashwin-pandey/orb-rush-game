'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Scores = require('../src/scores.js');

function memStorage(initial) {
  const data = new Map();
  if (initial !== undefined) data.set(Scores.KEY, initial);
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    _data: data,
  };
}

test('load returns [] for empty/bad data', () => {
  assert.deepStrictEqual(Scores.load(memStorage()), []);
  assert.deepStrictEqual(Scores.load(memStorage('not json')), []);
  assert.deepStrictEqual(Scores.load(memStorage('{"a":1}')), []);
  assert.deepStrictEqual(Scores.load({ getItem() { throw new Error('boom'); } }), []);
});

test('load sorts, filters and truncates', () => {
  const s = memStorage(JSON.stringify([10, 50, -3, 0, 2.5, 'x', 50, 7, 1, 99, 3, 8]));
  assert.deepStrictEqual(Scores.load(s), [99, 50, 50, 10, 8]);
});

test('add inserts sorted and returns rank', () => {
  const r = Scores.add([100, 50, 20], 60);
  assert.deepStrictEqual(r.list, [100, 60, 50, 20]);
  assert.strictEqual(r.rank, 1);
  const top = Scores.add([100, 50, 20], 200);
  assert.deepStrictEqual(top.list, [200, 100, 50, 20]);
  assert.strictEqual(top.rank, 0);
  const last = Scores.add([100, 50, 20], 10);
  assert.deepStrictEqual(last.list, [100, 50, 20, 10]);
  assert.strictEqual(last.rank, 3);
});

test('add ignores zero and low scores when full', () => {
  const full = [100, 90, 80, 70, 60];
  const low = Scores.add(full, 30);
  assert.deepStrictEqual(low.list, full);
  assert.strictEqual(low.rank, -1);
  const zero = Scores.add(full, 0);
  assert.deepStrictEqual(zero.list, full);
  assert.strictEqual(zero.rank, -1);
  const neg = Scores.add([], -5);
  assert.deepStrictEqual(neg.list, []);
  assert.strictEqual(neg.rank, -1);
});

test('add does not mutate input', () => {
  const input = [100, 50];
  const copy = input.slice();
  const r = Scores.add(input, 75);
  assert.deepStrictEqual(input, copy);
  assert.notStrictEqual(r.list, input);
});

test('save then load round-trips', () => {
  const s = memStorage();
  Scores.save(s, [300, 200, 100]);
  assert.deepStrictEqual(Scores.load(s), [300, 200, 100]);
});

test('save swallows storage errors', () => {
  const bad = { getItem() { return null; }, setItem() { throw new Error('quota'); } };
  assert.doesNotThrow(() => Scores.save(bad, [1]));
});
