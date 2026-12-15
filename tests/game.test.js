'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadClassic } = require('./helpers/classic');
const { makeCtx } = require('./helpers/fakectx');
const { createGame } = require('../src/game.js');

const render = loadClassic('src/render.js').OrbRender;
const RealLogic = loadClassic('src/logic.js').OrbLogic;

const BEST_KEY = 'orbrush.best';

// Deterministic RNG so spawns are the same on every run.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeLogic(seed) {
  const rng = seeded(seed);
  return {
    createState: (w, h) => RealLogic.createState(w, h, rng),
    step: (state, dt, target) => RealLogic.step(state, dt, target, rng),
  };
}

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    map,
  };
}

function rig(storage = fakeStorage(), seed = 7) {
  const plays = [];
  const audio = {
    play: (name, combo) => { plays.push({ name, combo }); },
    resume: () => { audio.resumed = (audio.resumed || 0) + 1; },
  };
  const target = { x: 400, y: 300 };
  const input = { update: () => target };
  const rafCalls = [];
  const ctx = makeCtx(800, 600);
  const result = { audio, plays, rafCalls, ctx, storage, clock: 0, lastBest: 0 };
  const renderSpy = Object.assign({}, render, {
    draw: (c, s, fx, best) => {
      result.lastBest = best;
      return render.draw(c, s, fx, best);
    },
  });
  const game = createGame({
    canvas: { width: 800, height: 600 },
    ctx,
    logic: makeLogic(seed),
    render: renderSpy,
    audio,
    input,
    storage,
    raf: (fn) => { rafCalls.push(fn); },
    now: () => 0,
  });
  result.game = game;
  return result;
}

// One frame at 50 ms, which is exactly the 0.05 s cap.
function tick(r, n = 1) {
  for (let i = 0; i < n; i++) {
    r.clock += 50;
    r.game.frame(r.clock);
  }
}

// Ends the run on the next frame: one life left and a stationary hazard on the player.
function killPlayer(r) {
  const s = r.game.getState();
  s.lives = 1;
  s.hazards.push({ x: s.player.x, y: s.player.y, r: 10, vx: 0, vy: 0 });
  tick(r);
}

function drewText(ctx, text) {
  return ctx.calls.some((c) => c.fn === 'fillText' && c.args[0] === text);
}

test('game.js loads as a classic script and as a module', () => {
  const sandbox = loadClassic('src/game.js');
  assert.strictEqual(typeof sandbox.OrbGame.createGame, 'function');
  assert.strictEqual(typeof createGame, 'function');
});

test('phase transitions: start -> play -> over -> play', () => {
  const r = rig();
  assert.strictEqual(r.game.getPhase(), 'start');
  r.game.onAction('space');
  assert.strictEqual(r.game.getPhase(), 'start', 'space does not start from the start screen');
  r.game.onAction('click');
  assert.strictEqual(r.game.getPhase(), 'play');
  assert.strictEqual(r.game.getState().lives, 3);

  r.game.onAction('click');
  assert.strictEqual(r.game.getPhase(), 'play', 'click during play is ignored');

  killPlayer(r);
  assert.strictEqual(r.game.getPhase(), 'over');
  assert.strictEqual(r.game.getState().over, true);

  r.game.onAction('click');
  assert.strictEqual(r.game.getPhase(), 'play');
});

test('space restarts from the game-over phase', () => {
  const r = rig();
  r.game.onAction('click');
  killPlayer(r);
  assert.strictEqual(r.game.getPhase(), 'over');
  r.game.onAction('space');
  assert.strictEqual(r.game.getPhase(), 'play');
});

test('over phase does not advance the simulation', () => {
  const r = rig();
  r.game.onAction('click');
  killPlayer(r);
  const t = r.game.getState().time;
  tick(r, 5);
  assert.strictEqual(r.game.getState().time, t);
});

test('restart resets score and lives but keeps the best score', () => {
  const storage = fakeStorage();
  const r = rig(storage);
  r.game.onAction('click');
  r.game.getState().score = 120;
  killPlayer(r);
  assert.strictEqual(r.game.getPhase(), 'over');
  const overScore = r.game.getState().score;
  assert.ok(overScore >= 120);
  assert.strictEqual(storage.map.get(BEST_KEY), String(overScore));

  r.game.onAction('click');
  const s = r.game.getState();
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.over, false);

  tick(r);
  assert.strictEqual(r.lastBest, overScore, 'best is still kept after restart');
});

test('best score persists through storage across game instances', () => {
  const storage = fakeStorage({ [BEST_KEY]: '50' });

  const first = rig(storage);
  first.game.onAction('click');
  first.game.getState().score = 30;
  killPlayer(first);
  assert.strictEqual(storage.map.get(BEST_KEY), '50', 'a lower score does not overwrite best');

  const second = rig(storage);
  second.game.onAction('click');
  second.game.getState().score = 90;
  killPlayer(second);
  assert.strictEqual(storage.map.get(BEST_KEY), '90');

  const third = rig(storage);
  third.game.onAction('click');
  tick(third);
  assert.strictEqual(third.lastBest, 90, 'a new game reads best from storage');
});

test('a throwing storage is tolerated', () => {
  const storage = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); },
  };
  const r = rig(storage);
  assert.strictEqual(r.game.getPhase(), 'start');
  r.game.onAction('click');
  r.game.getState().score = 40;
  assert.doesNotThrow(() => killPlayer(r));
  assert.strictEqual(r.game.getPhase(), 'over');
  r.game.onAction('click');
  assert.strictEqual(r.game.getPhase(), 'play');
  assert.strictEqual(r.game.getState().score, 0);
  tick(r);
  assert.strictEqual(r.lastBest, 40, 'best is still kept in memory for the session');
});

test('audio is called for orb, hit and over events', () => {
  const r = rig();
  r.game.onAction('click');
  const s = r.game.getState();

  // Orb placed on the player is collected in the next step.
  s.orbs.push({ x: s.player.x, y: s.player.y, r: 9, life: 6, age: 0 });
  tick(r);
  const orb = r.plays.find((p) => p.name === 'orb');
  assert.ok(orb, 'orb sound played');
  assert.strictEqual(orb.combo, 1);
  assert.strictEqual(r.game.getState().events.length, 0, 'events are cleared');

  // Stationary hazard on the player costs a life.
  s.hazards.push({ x: s.player.x, y: s.player.y, r: 10, vx: 0, vy: 0 });
  tick(r);
  assert.strictEqual(r.plays.filter((p) => p.name === 'hit').length, 1);
  assert.strictEqual(s.lives, 2);

  // Lethal hit plays hit and over.
  s.invuln = 0;
  s.lives = 1;
  s.hazards.push({ x: s.player.x, y: s.player.y, r: 10, vx: 0, vy: 0 });
  tick(r);
  const names = r.plays.map((p) => p.name);
  assert.ok(names.includes('over'), 'over sound played');
  assert.strictEqual(names.filter((n) => n === 'hit').length, 2);
});

test('audio.resume is called when play begins', () => {
  const r = rig();
  r.game.onAction('click');
  assert.strictEqual(r.audio.resumed, 1);
});

test('frame clamps dt to 0.05 seconds', () => {
  const r = rig();
  r.game.frame(0);
  r.game.onAction('click');
  r.game.frame(1000);
  assert.ok(Math.abs(r.game.getState().time - 0.05) < 1e-9);
});

test('start requests a frame and each frame re-requests raf', () => {
  const r = rig();
  r.game.start();
  assert.strictEqual(r.rafCalls.length, 1);
  tick(r);
  assert.strictEqual(r.rafCalls.length, 2);
  tick(r, 3);
  assert.strictEqual(r.rafCalls.length, 5);
});
