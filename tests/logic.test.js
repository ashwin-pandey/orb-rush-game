const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadClassic } = require('./helpers/classic.js');

const logicPath = path.join(__dirname, '..', 'src', 'logic.js');

function seededRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Places an orb exactly on the player and stops spawning, so the next step
// collects it deterministically.
function placeOrbOnPlayer(state) {
  state.orbs.push({ x: state.player.x, y: state.player.y, r: 9, life: 6, age: 0 });
  state.spawnOrb = 100;
}

test('src/logic.js loads as a classic script and exposes createState and step', () => {
  const sandbox = loadClassic('src/logic.js');
  assert.ok(sandbox.OrbLogic, 'OrbLogic global should be defined');
  assert.strictEqual(typeof sandbox.OrbLogic.createState, 'function');
  assert.strictEqual(typeof sandbox.OrbLogic.step, 'function');
});

test('createState returns the documented shape', () => {
  const { createState } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(1));
  assert.strictEqual(s.w, 800);
  assert.strictEqual(s.h, 600);
  // Objects and arrays come from the vm sandbox realm, so compare fields
  // rather than using deepStrictEqual (which checks prototypes).
  assert.strictEqual(s.player.x, 400);
  assert.strictEqual(s.player.y, 300);
  assert.strictEqual(s.player.r, 12);
  assert.strictEqual(s.orbs.length, 0);
  assert.strictEqual(s.hazards.length, 0);
  assert.strictEqual(s.score, 0);
  assert.strictEqual(s.combo, 0);
  assert.strictEqual(s.multiplier, 1);
  assert.strictEqual(s.lives, 3);
  assert.strictEqual(s.over, false);
  assert.strictEqual(s.events.length, 0);
});

test('collecting an orb scores 10 * multiplier and pushes orb event', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(2));
  placeOrbOnPlayer(s);
  step(s, 0.016, null, seededRng(3));
  assert.strictEqual(s.score, 10);
  assert.strictEqual(s.combo, 1);
  assert.strictEqual(s.multiplier, 1);
  assert.ok(s.events.includes('orb'));
  assert.strictEqual(s.orbs.length, 0);
});

test('multiplier is 2 at combo 5 and capped at 8 at combo 40', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(4));
  for (let i = 0; i < 5; i++) {
    placeOrbOnPlayer(s);
    step(s, 0.001, null, seededRng(5));
  }
  assert.strictEqual(s.combo, 5);
  assert.strictEqual(s.multiplier, 2);

  s.combo = 39;
  s.multiplier = 8;
  placeOrbOnPlayer(s);
  step(s, 0.001, null, seededRng(6));
  assert.strictEqual(s.combo, 40);
  assert.strictEqual(s.multiplier, 8, 'multiplier must cap at 8');
});

test('scoring uses the current multiplier', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(7));
  s.combo = 5;
  s.multiplier = 2;
  placeOrbOnPlayer(s);
  step(s, 0.001, null, seededRng(8));
  assert.strictEqual(s.score, 20);
});

test('an expired orb resets combo and multiplier to 1', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(9));
  s.combo = 12;
  s.multiplier = 3;
  s.spawnOrb = 100;
  s.orbs.push({ x: 0, y: 0, r: 9, life: 6, age: 0 });
  // Orb sits in a corner away from the player; age it past its life.
  step(s, 6.5, null, seededRng(10));
  assert.strictEqual(s.combo, 0);
  assert.strictEqual(s.multiplier, 1);
  assert.ok(s.events.includes('expire'));
  assert.strictEqual(s.orbs.length, 0);
});

test('player is clamped inside the arena', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(11));
  const rng = seededRng(12);
  for (let i = 0; i < 200; i++) {
    step(s, 0.05, { x: 10000, y: 10000 }, rng);
  }
  assert.strictEqual(s.player.x, 800 - 12);
  assert.strictEqual(s.player.y, 600 - 12);
  for (let i = 0; i < 200; i++) {
    step(s, 0.05, { x: -10000, y: -10000 }, rng);
  }
  assert.strictEqual(s.player.x, 12);
  assert.strictEqual(s.player.y, 12);
});

test('step does nothing once the game is over', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(13));
  s.over = true;
  const before = JSON.stringify(s);
  step(s, 1, { x: 0, y: 0 }, seededRng(14));
  assert.strictEqual(JSON.stringify(s), before);
});

test('same seed yields identical state after many steps', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const run = (seed) => {
    const rng = seededRng(seed);
    const s = createState(800, 600, rng);
    for (let i = 0; i < 300; i++) {
      const t = { x: 400 + 300 * Math.sin(i / 10), y: 300 + 200 * Math.cos(i / 7) };
      step(s, 1 / 60, t, rng);
    }
    return JSON.stringify(s);
  };
  assert.strictEqual(run(42), run(42));
  assert.notStrictEqual(run(42), run(43));
});
