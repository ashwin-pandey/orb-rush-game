(function (root) {
  'use strict';

  var BEST_KEY = 'orbrush.best';
  var MAX_DT = 0.05; // seconds; longer frames are clamped so the sim never jumps
  var DEFAULT_W = 800;
  var DEFAULT_H = 600;
  var ORB_COLOR = '#ffd34d';
  var HIT_COLOR = '#e02020';
  var HIT_SHAKE = 6;
  var MAX_SHAKE = 20;

  // All collaborators are injected so the controller can be tested with stubs.
  //   logic:  { createState(w, h), step(state, dt, target) }
  //   render: { createFx(), spawnBurst(fx, x, y, color), updateFx(fx, dt), draw(ctx, state, fx, best) }
  //   audio:  { play(name, combo), resume() }
  //   input:  { update(dt, playerPos) -> target }
  //   storage: { getItem(key), setItem(key, value) } (may throw)
  //   raf(fn), now() -> ms
  //   scores (optional): { load(storage), add(list, score) -> {list, rank}, save(storage, list) }
  //   ui (optional): { update(stats), showScores(list, highlightRank), celebrate(on) }
  function createGame(deps) {
    var canvas = deps.canvas;
    var ctx = deps.ctx;
    var logic = deps.logic;
    var render = deps.render;
    var audio = deps.audio;
    var input = deps.input;
    var storage = deps.storage;
    var raf = deps.raf;
    var now = deps.now;
    var scores = deps.scores || null;
    var ui = deps.ui || null;

    var w = (canvas && canvas.width) || DEFAULT_W;
    var h = (canvas && canvas.height) || DEFAULT_H;

    var phase = 'start';
    var state = logic.createState(w, h);
    state.phase = phase;
    var fx = render.createFx();
    var best = readBest();
    var top = loadTop();
    var lastTs = null;
    var prevMult = 1;

    function loadTop() {
      try {
        return scores ? scores.load(storage) : [];
      } catch (e) {
        return [];
      }
    }

    function callUi(method, args) {
      try {
        if (ui && typeof ui[method] === 'function') ui[method].apply(ui, args);
      } catch (e) {
        // UI failures must not stop the game loop.
      }
    }

    function callScores(method, args) {
      try {
        if (scores && typeof scores[method] === 'function') return scores[method].apply(scores, args);
      } catch (e) {
        // Score persistence failures must not stop the game loop.
      }
      return undefined;
    }

    callUi('showScores', [top, -1]);

    function readBest() {
      try {
        var n = parseInt(storage.getItem(BEST_KEY), 10);
        return isFinite(n) && n > 0 ? n : 0;
      } catch (e) {
        return 0;
      }
    }

    function writeBest(value) {
      try {
        storage.setItem(BEST_KEY, String(value));
      } catch (e) {
        // Persisting the best score is best effort only.
      }
    }

    function playAudio(name, combo) {
      try {
        audio.play(name, combo);
      } catch (e) {
        // Sound failures must not stop the game.
      }
    }

    function callAudio(method) {
      try {
        if (audio && typeof audio[method] === 'function') audio[method]();
      } catch (e) {
        // Music failures must not stop the game.
      }
    }

    function begin() {
      state = logic.createState(w, h);
      state.phase = 'play';
      fx = render.createFx();
      phase = 'play';
      prevMult = 1;
      callUi('celebrate', [false]);
      callUi('showScores', [top, -1]);
      try {
        if (audio && typeof audio.resume === 'function') audio.resume();
      } catch (e) {
        // Resume can fail without a user gesture; ignore.
      }
      callAudio('startMusic');
      playAudio('start');
    }

    function handleEvents() {
      var events = state.events;
      var p = state.player;
      for (var i = 0; i < events.length; i++) {
        var kind = events[i];
        if (kind === 'orb') {
          playAudio('orb', state.combo);
          if (state.multiplier > prevMult) playAudio('levelup');
          prevMult = state.multiplier;
          render.spawnBurst(fx, p.x, p.y, ORB_COLOR);
        } else if (kind === 'hit') {
          playAudio('hit');
          render.spawnBurst(fx, p.x, p.y, HIT_COLOR);
          fx.shake = Math.min(MAX_SHAKE, fx.shake + HIT_SHAKE);
        } else if (kind === 'over') {
          callAudio('stopMusic');
          playAudio('over');
          if (state.score > best) {
            best = state.score;
            writeBest(best);
          }
          var res = callScores('add', [top, state.score]);
          if (res && Array.isArray(res.list)) {
            top = res.list;
            callScores('save', [storage, top]);
            callUi('showScores', [top, res.rank]);
            if (res.rank === 0 && state.score > 0) {
              callUi('celebrate', [true]);
              playAudio('record');
            }
          }
        }
      }
      events.length = 0;
      if (state.over) phase = 'over';
    }

    function onAction(kind) {
      if (phase === 'start') {
        if (kind === 'click') begin();
        return;
      }
      if (phase === 'over') {
        if (kind === 'click' || kind === 'space') begin();
      }
    }

    function frame(ts) {
      var t = typeof ts === 'number' ? ts : (typeof now === 'function' ? now() : 0);
      var dt = lastTs === null ? 0 : (t - lastTs) / 1000;
      lastTs = t;
      if (!(dt > 0)) dt = 0;
      dt = Math.min(dt, MAX_DT);

      if (phase === 'play') {
        var target = input.update(dt, state.player);
        logic.step(state, dt, target);
        handleEvents();
      }
      render.updateFx(fx, dt);

      state.phase = phase;
      callUi('update', [{
        score: state.score || 0,
        best: best,
        lives: state.lives || 0,
        combo: state.combo || 0,
        multiplier: state.multiplier || 1,
      }]);
      render.draw(ctx, state, fx, best);
      raf(frame);
    }

    function start() {
      raf(frame);
    }

    return {
      start: start,
      frame: frame,
      onAction: onAction,
      getPhase: function () { return phase; },
      getState: function () { return state; },
    };
  }

  var api = { createGame: createGame };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbGame = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
