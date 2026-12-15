'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { makeCtx } = require('./helpers/fakectx');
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
    score: 0,
    combo: 0,
    multiplier: 1,
    over: false,
  }, overrides);
}

function texts(ctx) {
  return ctx.calls.filter((c) => c.fn === 'fillText').map((c) => String(c.args[0]));
}

function render(state, best = 0) {
  const ctx = makeCtx();
  R.draw(ctx, state, R.createFx(), best);
  return texts(ctx);
}

test('HUD shows score, best, lives and combo with multiplier', () => {
  const t = render(makeState({ score: 120, lives: 2, combo: 7, multiplier: 2 }), 450);
  assert.ok(t.includes('Score: 120'), 'score text');
  assert.ok(t.includes('Best: 450'), 'best text');
  assert.ok(t.includes('Lives: 2'), 'lives text');
  assert.ok(t.includes('Combo: 7 x2'), 'combo text');
});

test('HUD defaults to zero values', () => {
  const t = render(makeState({ score: 0, combo: 0, multiplier: 1 }), 0);
  assert.ok(t.includes('Score: 0'));
  assert.ok(t.includes('Best: 0'));
  assert.ok(t.includes('Combo: 0 x1'));
});

test('Game Over appears only when state.over is true', () => {
  const playing = render(makeState({ over: false }));
  assert.ok(!playing.some((s) => s.includes('Game Over')), 'no Game Over while playing');
  assert.ok(!playing.some((s) => s.includes('Click or press Space to restart')));

  const over = render(makeState({ over: true }));
  assert.ok(over.some((s) => s === 'Game Over'), 'Game Over shown when over');
  assert.ok(over.some((s) => s === 'Click or press Space to restart'), 'restart hint shown');
});

test('Orb Rush appears only in the start phase', () => {
  const start = render(makeState({ phase: 'start' }));
  assert.ok(start.includes('Orb Rush'), 'title in start phase');
  assert.ok(start.includes('Click or tap to start'), 'start hint in start phase');

  const playing = render(makeState({ phase: 'play' }));
  assert.ok(!playing.includes('Orb Rush'), 'no title during play');

  const noPhase = render(makeState());
  assert.ok(!noPhase.includes('Orb Rush'), 'no title without phase');
});
