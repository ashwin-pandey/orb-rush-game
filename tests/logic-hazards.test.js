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

// Stops orb and hazard spawning so only the hazards a test places are present.
function quiet(state) {
  state.spawnOrb = 100;
  state.spawnHazard = 100;
}

function hazardOnPlayer(state, extra = {}) {
  state.hazards.push(Object.assign({ x: state.player.x, y: state.player.y, r: 10, vx: 0, vy: 0 }, extra));
}

function countEvents(events, name) {
  let n = 0;
  for (let i = 0; i < events.length; i++) if (events[i] === name) n++;
  return n;
}

test('logic.js still loads as a classic script from its path', () => {
  const sandbox = loadClassic(logicPath);
  assert.ok(sandbox.OrbLogic);
  assert.strictEqual(typeof sandbox.OrbLogic.step, 'function');
});

test('a hazard hit costs one life, resets combo and multiplier, and pushes hit', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(1));
  quiet(s);
  s.combo = 7;
  s.multiplier = 2;
  hazardOnPlayer(s);
  step(s, 0.016, null, seededRng(2));
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.combo, 0);
  assert.strictEqual(s.multiplier, 1);
  assert.strictEqual(s.invuln, 1);
  assert.ok(s.events.includes('hit'));
  assert.strictEqual(s.over, false);
});

test('no damage while invulnerable, and invuln counts down', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(3));
  quiet(s);
  hazardOnPlayer(s);
  step(s, 0.016, null, seededRng(4));
  assert.strictEqual(s.lives, 2);

  // A second hazard on the player during invulnerability must not hit.
  hazardOnPlayer(s);
  step(s, 0.5, null, seededRng(5));
  assert.strictEqual(s.lives, 2, 'no double hit while invuln > 0');
  assert.ok(!s.events.includes('hit'));
  assert.ok(Math.abs(s.invuln - 0.5) < 1e-9, 'invuln counted down by dt');

  // Once invuln has expired, the next overlap hits again.
  s.hazards = [];
  step(s, 1, null, seededRng(6));
  assert.strictEqual(s.invuln, 0);
  hazardOnPlayer(s);
  step(s, 0.016, null, seededRng(7));
  assert.strictEqual(s.lives, 1);
});

test('several overlapping hazards in one step cost only one life', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(8));
  quiet(s);
  hazardOnPlayer(s);
  hazardOnPlayer(s);
  hazardOnPlayer(s);
  step(s, 0.016, null, seededRng(9));
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(countEvents(s.events, 'hit'), 1);
});

test('game over at 0 lives sets over and pushes a single over event', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(10));
  quiet(s);
  s.lives = 1;
  hazardOnPlayer(s);
  step(s, 0.016, null, seededRng(11));
  assert.strictEqual(s.lives, 0);
  assert.strictEqual(s.over, true);
  assert.strictEqual(countEvents(s.events, 'over'), 1);
  assert.strictEqual(countEvents(s.events, 'hit'), 1);

  // Further steps are no-ops, so no second over event appears.
  const before = s.events.length;
  step(s, 0.016, null, seededRng(12));
  assert.strictEqual(s.events.length, before, 'step is a no-op once over');
  assert.strictEqual(countEvents(s.events, 'over'), 1);
});

test('a hazard that fully leaves the arena is removed', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(13));
  quiet(s);
  // Starts just past the left edge and moves further away.
  s.hazards.push({ x: -11, y: 100, r: 10, vx: -100, vy: 0 });
  // Starts inside and stays in view.
  s.hazards.push({ x: 400, y: 100, r: 10, vx: 0, vy: 0 });
  step(s, 0.1, null, seededRng(14));
  assert.strictEqual(s.hazards.length, 1);
  assert.strictEqual(s.hazards[0].x, 400);
});

test('a hazard entering from an edge is not removed on spawn', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;
  const s = createState(800, 600, seededRng(15));
  s.spawnOrb = 100;
  s.spawnHazard = 0;
  step(s, 0.001, null, seededRng(16));
  assert.strictEqual(s.hazards.length, 1);
  const hz = s.hazards[0];
  assert.ok(hz.x + hz.r >= 0 && hz.x - hz.r <= 800);
  assert.ok(hz.y + hz.r >= 0 && hz.y - hz.r <= 600);
});

test('difficulty ramps: hazards are faster and spawn more often at time 60 than at time 0', () => {
  const { createState, step } = loadClassic('src/logic.js').OrbLogic;

  const probe = (time) => {
    const s = createState(800, 600, seededRng(99));
    s.time = time;
    s.spawnOrb = 100;
    s.spawnHazard = 0;
    step(s, 0.001, null, seededRng(100));
    const hz = s.hazards[0];
    return { speed: Math.hypot(hz.vx, hz.vy), interval: s.spawnHazard };
  };

  const early = probe(0);
  const late = probe(60);
  assert.ok(late.speed > early.speed, `speed ${late.speed} should exceed ${early.speed}`);
  assert.ok(late.interval < early.interval, `interval ${late.interval} should be below ${early.interval}`);
});
