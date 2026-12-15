(function (root) {
  'use strict';

  var ORB_R = 9;
  var ORB_LIFE = 6;
  var PLAYER_R = 12;
  var SPAWN_INTERVAL = 0.9;
  var SPAWN_MARGIN = 16;
  var MAX_MULTIPLIER = 8;
  var FOLLOW_RATE = 10;

  function multiplierFor(combo) {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(combo / 5));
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
      spawnHazard: 0,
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

    return state;
  }

  var api = { createState: createState, step: step };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
