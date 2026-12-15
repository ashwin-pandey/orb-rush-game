(function (root) {
  'use strict';

  var ORB_R = 9;
  var ORB_LIFE = 6;
  var PLAYER_R = 12;
  var SPAWN_INTERVAL = 0.9;
  var SPAWN_MARGIN = 16;
  var MAX_MULTIPLIER = 8;
  var FOLLOW_RATE = 10;
  var HAZARD_R = 10;
  var HAZARD_GRACE = 1.5;
  var HAZARD_BASE_SPEED = 90;
  var HAZARD_SPEED_RAMP = 2.5;
  var HAZARD_MAX_SPEED = 260;
  var HAZARD_BASE_INTERVAL = 2.2;
  var HAZARD_INTERVAL_RAMP = 0.03;
  var HAZARD_MIN_INTERVAL = 0.45;
  var INVULN_TIME = 1;

  function multiplierFor(combo) {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / 5));
  }

  // Hazard speed rises linearly with elapsed time, up to a cap.
  function hazardSpeed(time) {
    return Math.min(HAZARD_MAX_SPEED, HAZARD_BASE_SPEED + HAZARD_SPEED_RAMP * time);
  }

  // Gap between hazard spawns shrinks linearly with elapsed time, down to a floor.
  function hazardInterval(time) {
    return Math.max(HAZARD_MIN_INTERVAL, HAZARD_BASE_INTERVAL - HAZARD_INTERVAL_RAMP * time);
  }

  function createState(w, h, rng = Math.random) {
    return {
      w: w,
      h: h,
      player: { x: w / 2, y: h / 2, r: PLAYER_R },
      orbs: [],
      hazards: [],
      score: 0,
      combo: 0,
      multiplier: 1,
      time: 0,
      lives: 3,
      over: false,
      spawnOrb: 0,
      spawnHazard: HAZARD_GRACE,
      invuln: 0,
      events: [],
    };
  }

  function spawnOrb(state, rng) {
    var m = SPAWN_MARGIN;
    var x = m + rng() * (state.w - 2 * m);
    var y = m + rng() * (state.h - 2 * m);
    state.orbs.push({ x: x, y: y, r: ORB_R, life: ORB_LIFE, age: 0 });
  }

  // Spawns a hazard centred on a random arena edge, aimed at a point in the
  // middle of the arena so it always starts moving inward.
  function spawnHazard(state, rng) {
    var speed = hazardSpeed(state.time) * (0.85 + 0.3 * rng());
    var w = state.w;
    var h = state.h;
    var x;
    var y;
    var edge = Math.floor(rng() * 4);
    if (edge === 0) { x = 0; y = rng() * h; }
    else if (edge === 1) { x = w; y = rng() * h; }
    else if (edge === 2) { x = rng() * w; y = 0; }
    else { x = rng() * w; y = h; }
    var tx = w * (0.2 + 0.6 * rng());
    var ty = h * (0.2 + 0.6 * rng());
    var dx = tx - x;
    var dy = ty - y;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    state.hazards.push({
      x: x,
      y: y,
      r: HAZARD_R,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
    });
  }

  function step(state, dt, target, rng) {
    if (state.over) return state;
    if (typeof rng !== 'function') rng = Math.random;
    state.events.length = 0;

    var p = state.player;

    // Move toward target with exponential smoothing, then clamp to arena.
    if (target) {
      var k = Math.min(1, dt * FOLLOW_RATE);
      p.x += (target.x - p.x) * k;
      p.y += (target.y - p.y) * k;
    }
    p.x = Math.min(Math.max(p.x, p.r), state.w - p.r);
    p.y = Math.min(Math.max(p.y, p.r), state.h - p.r);

    state.time += dt;

    // Age orbs; expired ones break the combo.
    var alive = [];
    for (var i = 0; i < state.orbs.length; i++) {
      var o = state.orbs[i];
      o.age += dt;
      if (o.age >= o.life) {
        state.combo = 0;
        state.multiplier = 1;
        state.events.push('expire');
      } else {
        alive.push(o);
      }
    }

    // Collect orbs touching the player.
    var rest = [];
    for (var j = 0; j < alive.length; j++) {
      var q = alive[j];
      var dx = q.x - p.x;
      var dy = q.y - p.y;
      var reach = p.r + q.r;
      if (dx * dx + dy * dy <= reach * reach) {
        state.score += 10 * state.multiplier;
        state.combo += 1;
        state.multiplier = multiplierFor(state.combo);
        state.events.push('orb');
      } else {
        rest.push(q);
      }
    }
    state.orbs = rest;

    // Spawn orbs on a fixed cadence.
    state.spawnOrb -= dt;
    while (state.spawnOrb <= 0) {
      spawnOrb(state, rng);
      state.spawnOrb += SPAWN_INTERVAL;
    }

    // Invulnerability counts down before hazards are checked.
    state.invuln = Math.max(0, state.invuln - dt);

    // Spawn hazards on a cadence that tightens over time.
    state.spawnHazard -= dt;
    while (state.spawnHazard <= 0) {
      spawnHazard(state, rng);
      state.spawnHazard += hazardInterval(state.time);
    }

    // Move hazards and drop the ones that have fully left the arena.
    var liveHazards = [];
    for (var n = 0; n < state.hazards.length; n++) {
      var hz = state.hazards[n];
      hz.x += hz.vx * dt;
      hz.y += hz.vy * dt;
      var gone = hz.x + hz.r < 0 || hz.x - hz.r > state.w ||
                 hz.y + hz.r < 0 || hz.y - hz.r > state.h;
      if (!gone) liveHazards.push(hz);
    }
    state.hazards = liveHazards;

    // A hazard touching the player costs one life and grants invulnerability.
    // The loop stops at the first hit, so one step can never cost two lives.
    for (var m = 0; m < state.hazards.length; m++) {
      if (state.invuln > 0) break;
      var h2 = state.hazards[m];
      var hx = h2.x - p.x;
      var hy = h2.y - p.y;
      var reach2 = p.r + h2.r;
      if (hx * hx + hy * hy <= reach2 * reach2) {
        state.lives -= 1;
        state.combo = 0;
        state.multiplier = 1;
        state.invuln = INVULN_TIME;
        state.events.push('hit');
        if (state.lives <= 0) {
          state.lives = 0;
          state.over = true;
          state.events.push('over');
        }
      }
    }

    return state;
  }

  var api = { createState: createState, step: step };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
