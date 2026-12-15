'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { makeCtx } = require('./helpers/fakectx');
const { loadClassic } = require('./helpers/classic');
const R = require('../src/render.js');

function makeState(overrides = {}) {
  return Object.assign({
    w: 800,
    h: 600,
    player: { x: 400, y: 300, r: 12 },
    orbs: [],
    hazards: [],
    time: 0,
    invuln: 0,
    lives: 3,
  }, overrides);
}

function countArcs(ctx) {
  return ctx.calls.filter((c) => c.fn === 'arc').length;
}

test('draw does not throw with a populated scene', () => {
  const ctx = makeCtx();
  const fx = R.createFx();
  R.spawnBurst(fx, 100, 100, '#fff');
  const state = makeState({
    orbs: [{ x: 50, y: 50, r: 9 }],
    hazards: [{ x: 200, y: 200, r: 12 }],
    time: 1.234,
    invuln: 1,
  });
  assert.doesNotThrow(() => R.draw(ctx, state, fx, 0));
});

test('arc calls grow with orbs, hazards and particles', () => {
  const empty = makeCtx();
  R.draw(empty, makeState(), R.createFx(), 0);
  const base = countArcs(empty);

  const withOrbs = makeCtx();
  R.draw(withOrbs, makeState({ orbs: [{ x: 1, y: 1, r: 9 }, { x: 2, y: 2, r: 9 }] }), R.createFx(), 0);
  assert.ok(countArcs(withOrbs) > base, 'orbs add arcs');
  const orbArcs = countArcs(withOrbs);

  const withMore = makeCtx();
  R.draw(withMore, makeState({ orbs: [{ x: 1, y: 1, r: 9 }, { x: 2, y: 2, r: 9 }, { x: 3, y: 3, r: 9 }] }), R.createFx(), 0);
  assert.ok(countArcs(withMore) > orbArcs, 'more orbs add more arcs');

  const withHaz = makeCtx();
  R.draw(withHaz, makeState({ hazards: [{ x: 100, y: 100, r: 12 }] }), R.createFx(), 0);
  assert.ok(countArcs(withHaz) > base, 'hazards add arcs');

  const fx = R.createFx();
  R.spawnBurst(fx, 300, 300, '#f00');
  const withParts = makeCtx();
  R.draw(withParts, makeState(), fx, 0);
  assert.ok(countArcs(withParts) > base, 'particles add arcs');
});

test('spawnBurst then updateFx eventually empties particles', () => {
  const fx = R.createFx();
  R.spawnBurst(fx, 10, 10, '#0f0');
  assert.ok(fx.particles.length > 0);
  for (let i = 0; i < 100 && fx.particles.length > 0; i++) {
    R.updateFx(fx, 0.05);
  }
  assert.strictEqual(fx.particles.length, 0);
  assert.strictEqual(fx.shake, 0);
});

test('player globalAlpha differs between blink phases when invuln > 0', () => {
  // With no particles the first globalAlpha set in a draw is the player's.
  const playerAlpha = (invuln, time) => {
    const ctx = makeCtx();
    R.draw(ctx, makeState({ invuln, time }), R.createFx(), 0);
    const alphas = ctx.sets.filter((s) => s.prop === 'globalAlpha').map((s) => s.value);
    return alphas[0];
  };
  const blinkA = playerAlpha(1, 0);
  const blinkB = playerAlpha(1, 0.1);
  assert.notStrictEqual(blinkA, blinkB, 'blink phases differ in globalAlpha');
  assert.strictEqual(playerAlpha(0, 0), 1);
  assert.strictEqual(playerAlpha(0, 0.1), 1);
});

test('loadClassic yields OrbRender', () => {
  const sandbox = loadClassic('src/render.js');
  assert.ok(sandbox.OrbRender, 'OrbRender defined');
  assert.strictEqual(typeof sandbox.OrbRender.draw, 'function');
  assert.strictEqual(typeof sandbox.OrbRender.spawnBurst, 'function');
  assert.strictEqual(typeof sandbox.OrbRender.updateFx, 'function');
  assert.strictEqual(typeof sandbox.OrbRender.createFx, 'function');
});
