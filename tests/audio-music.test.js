const { test } = require('node:test');
const assert = require('node:assert');
const { createAudio } = require('../src/audio.js');

class FakeAudioContext {
  constructor() {
    this.destination = {};
    this.currentTime = 0;
    this.oscillatorCalls = 0;
    this.oscillators = [];
    this.gains = [];
  }

  createOscillator() {
    this.oscillatorCalls += 1;
    const osc = {
      type: '',
      frequency: { value: 0, linearRampToValueAtTime() {} },
      started: null,
      stopped: null,
      connect() {},
      start(t) { this.started = t; },
      stop(t) { this.stopped = t; },
    };
    this.oscillators.push(osc);
    return osc;
  }

  createGain() {
    const gainNode = {
      initialGain: null,
      gain: {
        setValueAtTime(v) { gainNode.initialGain = v; },
        exponentialRampToValueAtTime() {},
      },
      connect() {},
    };
    this.gains.push(gainNode);
    return gainNode;
  }
}

function makeFakeTimers() {
  const state = {
    fn: null,
    ms: null,
    calls: 0,
    cleared: false,
    clearedId: null,
  };
  const timers = {
    setInterval(fn, ms) {
      state.fn = fn;
      state.ms = ms;
      state.calls += 1;
      return 1;
    },
    clearInterval(id) {
      state.cleared = true;
      state.clearedId = id;
    },
  };
  return { timers, state };
}

test('startMusic schedules one interval', () => {
  const ctx = new FakeAudioContext();
  const { timers, state } = makeFakeTimers();
  const audio = createAudio(function () { return ctx; }, timers);

  audio.startMusic();

  assert.strictEqual(state.calls, 1);
  assert.strictEqual(state.ms, 300);
  assert.strictEqual(typeof state.fn, 'function');
});

test('a tick plays a note', () => {
  const ctx = new FakeAudioContext();
  const { timers, state } = makeFakeTimers();
  const audio = createAudio(function () { return ctx; }, timers);

  audio.startMusic();
  assert.strictEqual(ctx.oscillatorCalls, 0);

  state.fn();
  assert.strictEqual(ctx.oscillatorCalls, 1);
  assert.strictEqual(ctx.oscillators[0].type, 'sine');
  assert.strictEqual(ctx.oscillators[0].frequency.value, 261.63);
  assert.strictEqual(ctx.gains[0].initialGain, 0.04);

  state.fn();
  assert.strictEqual(ctx.oscillatorCalls, 2);
  assert.strictEqual(ctx.oscillators[1].frequency.value, 329.63);
});

test('startMusic twice only schedules once', () => {
  const ctx = new FakeAudioContext();
  const { timers, state } = makeFakeTimers();
  const audio = createAudio(function () { return ctx; }, timers);

  audio.startMusic();
  audio.startMusic();

  assert.strictEqual(state.calls, 1);
});

test('stopMusic clears the interval', () => {
  const ctx = new FakeAudioContext();
  const { timers, state } = makeFakeTimers();
  const audio = createAudio(function () { return ctx; }, timers);

  audio.startMusic();
  audio.stopMusic();

  assert.strictEqual(state.cleared, true);
  assert.strictEqual(state.clearedId, 1);

  audio.startMusic();
  assert.strictEqual(state.calls, 2);
});

test('no AudioContext means music is a no-op', () => {
  const { timers, state } = makeFakeTimers();
  const audio = createAudio(null, timers);

  audio.startMusic();
  assert.strictEqual(state.calls, 0);

  audio.stopMusic();
  assert.strictEqual(state.cleared, false);
});
