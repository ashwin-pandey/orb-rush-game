'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createGame } = require('../src/game.js');
const scores = require('../src/scores.js');

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    map,
  };
}

// Logic stub: createState returns a fresh state; step ends the run with `endScore`
// when `endNow` is set, otherwise it does nothing.
function makeLogic(opts = {}) {
  return {
    createState: (w, h) => ({
      w, h, player: { x: 0, y: 0 }, events: [], score: 0, lives: 3, combo: 0, multiplier: 1,
    }),
    step: (state) => {
      if (opts.endScore !== undefined && !state.over) {
        state.score = opts.endScore;
        state.events.push('over');
        state.over = true;
      }
    },
  };
}

function makeRender() {
  return {
    createFx: () => ({ shake: 0 }),
    spawnBurst: () => {},
    updateFx: () => {},
    draw: () => {},
  };
}

function makeUi() {
  const calls = [];
  return {
    calls,
    update: (stats) => { calls.push({ fn: 'update', args: [stats] }); },
    showScores: (list, rank) => { calls.push({ fn: 'showScores', args: [list, rank] }); },
    celebrate: (on) => { calls.push({ fn: 'celebrate', args: [on] }); },
  };
}

function rig({ logic, storage = fakeStorage(), ui, withScores = true } = {}) {
  const plays = [];
  const audio = {
    play: (name) => { plays.push(name); },
    resume: () => {},
  };
  const rafCalls = [];
  let clock = 0;
  const game = createGame({
    canvas: { width: 800, height: 600 },
    ctx: {},
    logic: logic || makeLogic(),
    render: makeRender(),
    audio,
    input: { update: () => null },
    storage,
    raf: (fn) => { rafCalls.push(fn); },
    now: () => 0,
    scores: withScores ? scores : undefined,
    ui,
  });
  const tick = () => {
    clock += 50;
    game.frame(clock);
  };
  return { game, plays, storage, tick };
}

test('ui.update receives stats each frame', () => {
  const ui = makeUi();
  const r = rig({ ui });
  r.game.onAction('click'); // leave start screen
  r.tick();
  r.tick();
  const updates = ui.calls.filter((c) => c.fn === 'update');
  assert.strictEqual(updates.length, 2);
  assert.deepStrictEqual(updates[0].args[0], {
    score: 0, best: 0, lives: 3, combo: 0, multiplier: 1,
  });
});

test('game over saves the score to top 5 storage', () => {
  const ui = makeUi();
  const r = rig({ logic: makeLogic({ endScore: 420 }), ui });
  r.game.onAction('click');
  r.tick();
  assert.deepStrictEqual(scores.load(r.storage), [420]);
  const shown = ui.calls.filter((c) => c.fn === 'showScores').pop();
  assert.deepStrictEqual(shown.args, [[420], 0]);
});

test('new top score celebrates and plays record', () => {
  const ui = makeUi();
  const r = rig({ logic: makeLogic({ endScore: 300 }), ui });
  r.game.onAction('click');
  r.tick();
  assert.ok(ui.calls.some((c) => c.fn === 'celebrate' && c.args[0] === true));
  assert.ok(r.plays.includes('record'));
});

test('a non-top score does not celebrate', () => {
  const ui = makeUi();
  const storage = fakeStorage({
    [scores.KEY]: JSON.stringify([900, 800, 700, 600, 500]),
  });
  const r = rig({ logic: makeLogic({ endScore: 100 }), storage, ui });
  r.game.onAction('click');
  r.tick();
  assert.ok(!ui.calls.some((c) => c.fn === 'celebrate' && c.args[0] === true));
  assert.ok(!r.plays.includes('record'));
  const shown = ui.calls.filter((c) => c.fn === 'showScores').pop();
  assert.strictEqual(shown.args[1], -1);
});

test('works without scores and ui deps', () => {
  const r = rig({ logic: makeLogic({ endScore: 50 }), withScores: false, ui: undefined });
  r.game.onAction('click');
  assert.doesNotThrow(() => r.tick());
  assert.strictEqual(r.game.getPhase(), 'over');
  assert.strictEqual(r.storage.map.has(scores.KEY), false);
  assert.strictEqual(r.storage.map.get('orbrush.best'), '50');
});
