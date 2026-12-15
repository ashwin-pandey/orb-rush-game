(function (root) {
  'use strict';

  var BASE_ORB_FREQ = 523.25; // C5
  var MAX_COMBO_STEPS = 12; // pitch rises one semitone per combo, capped at one octave
  var HIT_FREQ = 70;
  var OVER_START_FREQ = 330;
  var OVER_END_FREQ = 55;
  var PEAK_GAIN = 0.2;
  var MIN_GAIN = 0.0001;

  function orbFrequency(combo) {
    var steps = Math.max(0, Math.min(MAX_COMBO_STEPS, Math.floor(Number(combo) || 0)));
    return BASE_ORB_FREQ * Math.pow(2, steps / 12);
  }

  // Each sound describes one oscillator voice: type, duration and pitch path.
  var SOUNDS = {
    orb: function (ctx, t, combo) {
      return voice(ctx, t, { type: 'sine', freq: orbFrequency(combo), dur: 0.12 });
    },
    hit: function (ctx, t) {
      return voice(ctx, t, { type: 'sawtooth', freq: HIT_FREQ, dur: 0.3 });
    },
    over: function (ctx, t) {
      return voice(ctx, t, {
        type: 'triangle',
        freq: OVER_START_FREQ,
        endFreq: OVER_END_FREQ,
        dur: 0.8,
      });
    },
    start: function (ctx, t) {
      voice(ctx, t, { type: 'sine', freq: 523.25, dur: 0.1 });
      return voice(ctx, t + 0.1, { type: 'sine', freq: 783.99, dur: 0.1 });
    },
    levelup: function (ctx, t) {
      voice(ctx, t, { type: 'sine', freq: 659.25, dur: 0.08 });
      return voice(ctx, t + 0.08, { type: 'sine', freq: 987.77, dur: 0.08 });
    },
    record: function (ctx, t) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      var last;
      for (var i = 0; i < notes.length; i++) {
        last = voice(ctx, t + i * 0.15, { type: 'triangle', freq: notes[i], dur: 0.15 });
      }
      return last;
    },
  };

  // Creates one oscillator -> gain -> destination voice, ramps its gain
  // down to silence, and starts and stops it.
  function voice(ctx, t, spec) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = spec.type;
    osc.frequency.value = spec.freq;
    if (spec.endFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(spec.endFreq, t + spec.dur);
    }
    gain.gain.setValueAtTime(PEAK_GAIN, t);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t + spec.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + spec.dur);
    return osc;
  }

  function createAudio(AudioCtor) {
    var ctx = null;
    if (typeof AudioCtor === 'function') {
      try {
        ctx = new AudioCtor();
      } catch (e) {
        ctx = null;
      }
    }

    return {
      play: function (name, combo) {
        if (!ctx) return;
        var sound = Object.prototype.hasOwnProperty.call(SOUNDS, name) ? SOUNDS[name] : null;
        if (!sound) return;
        try {
          sound(ctx, ctx.currentTime || 0, combo || 0);
        } catch (e) {
          // Audio must never break the game loop.
        }
      },
      resume: function () {
        if (!ctx || typeof ctx.resume !== 'function') return;
        try {
          ctx.resume();
        } catch (e) {
          // Ignore resume failures (e.g. no user gesture yet).
        }
      },
    };
  }

  var api = { createAudio: createAudio, orbFrequency: orbFrequency };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbAudio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
