'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createGame } = require('../src/game.js');

// Stubs: logic.step applies whatever the test queued in `pending`.
function makeRig({ withMusic = true } = {}) {
  const log = [];
  const audio = {
    play: (name) => { log.push(name); },
    resume: () => {},
  };
  if (withMusic) {
    audio.startMusic = () => { log.push('startMusic'); };
    audio.stopMusic = () => { log.push('stopMusic'); };
  }
  const pending = { events: [], over: false, multiplier: null, score: 0 };
  const logic = {
    createState: (w, h) => ({
      w, h,
      player: { x: 0, y: 0 },
      events: [],
      score: 0,
      lives: 3,
      combo: 0,
      multiplier: 1,
    }),
    step: (state) => {
      for (const ev of pending.events) state.events.push(ev);
      pending.events = [];
      if (pending.multiplier !== null) state.multiplier = pending.multiplier;
      if (pending.over) state.over = true;
      state.score = pending.score;
    },
  };
  const render = {
    createFx: () => ({ shake: 0 }),
    spawnBurst: () => {},
    updateFx: () => {},
    draw: () => {},
  };
  const input = { update: () => null };
  const rafCalls = [];
  const storage = (() => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { map.set(k, String(v)); },
    };
  })();
  let clock = 0;
  const game = createGame({
    canvas: { width: 800, height: 600 },
    ctx: {},
    logic,
    render,
    audio,
    input,
    storage,
    raf: (fn) => { rafCalls.push(fn); },
    now: () => 0,
  });
  const tick = () => {
    clock += 50;
    game.frame(clock);
  };
  return { game, log, pending, tick };
}

test('starting a run starts music and plays start', () => {
  const r = makeRig();
  r.game.onAction('click');
  assert.deepStrictEqual(r.log, ['startMusic', 'start']);
  assert.strictEqual(r.game.getPhase(), 'play');
});

test('game over stops music', () => {
  const r = makeRig();
  r.game.onAction('click');
  r.log.length = 0;
  r.pending.events = ['over'];
  r.pending.over = true;
  r.tick();
  assert.strictEqual(r.game.getPhase(), 'over');
  const stopIdx = r.log.indexOf('stopMusic');
  const overIdx = r.log.indexOf('over');
  assert.ok(stopIdx >= 0, 'stopMusic was called');
  assert.ok(stopIdx < overIdx, 'stopMusic is called before the over sound');
});

test('multiplier rise plays levelup', () => {
  const r = makeRig();
  r.game.onAction('click');
  r.log.length = 0;
  r.pending.events = ['orb'];
  r.pending.multiplier = 2;
  r.tick();
  assert.deepStrictEqual(r.log, ['orb', 'levelup']);

  // Same multiplier on the next orb does not repeat the level-up sound.
  r.log.length = 0;
  r.pending.events = ['orb'];
  r.tick();
  assert.deepStrictEqual(r.log, ['orb']);
});

test('audio without startMusic does not throw', () => {
  const r = makeRig({ withMusic: false });
  assert.doesNotThrow(() => r.game.onAction('click'));
  assert.deepStrictEqual(r.log, ['start']);
  r.pending.events = ['over'];
  r.pending.over = true;
  assert.doesNotThrow(() => r.tick());
  assert.strictEqual(r.game.getPhase(), 'over');
});
