const { test } = require('node:test');
const assert = require('node:assert');
const { createAudio } = require('../src/audio.js');

class FakeAudioContext {
  constructor() {
    this.destination = {};
    this.currentTime = 0;
    this.oscillatorCalls = 0;
    this.oscillators = [];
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
    return {
      gain: {
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect() {},
    };
  }
}

test('start plays two voices', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('start');
  assert.strictEqual(ctx.oscillatorCalls, 2);
  assert.strictEqual(ctx.oscillators[0].type, 'sine');
  assert.strictEqual(ctx.oscillators[0].frequency.value, 523.25);
  assert.strictEqual(ctx.oscillators[0].started, 0);
  assert.strictEqual(ctx.oscillators[0].stopped, 0.1);
  assert.strictEqual(ctx.oscillators[1].type, 'sine');
  assert.strictEqual(ctx.oscillators[1].frequency.value, 783.99);
  assert.strictEqual(ctx.oscillators[1].started, 0.1);
  assert.strictEqual(ctx.oscillators[1].stopped, 0.2);
});

test('levelup plays two voices', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('levelup');
  assert.strictEqual(ctx.oscillatorCalls, 2);
  assert.strictEqual(ctx.oscillators[0].type, 'sine');
  assert.strictEqual(ctx.oscillators[0].frequency.value, 659.25);
  assert.strictEqual(ctx.oscillators[0].started, 0);
  assert.strictEqual(ctx.oscillators[0].stopped, 0.08);
  assert.strictEqual(ctx.oscillators[1].type, 'sine');
  assert.strictEqual(ctx.oscillators[1].frequency.value, 987.77);
  assert.strictEqual(ctx.oscillators[1].started, 0.08);
  assert.strictEqual(ctx.oscillators[1].stopped, 0.16);
});

test('record plays four voices', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('record');
  assert.strictEqual(ctx.oscillatorCalls, 4);
  const expectedFreqs = [523.25, 659.25, 783.99, 1046.5];
  const expectedStarts = [0, 0.15, 0.3, 0.45];
  for (let i = 0; i < 4; i++) {
    assert.strictEqual(ctx.oscillators[i].type, 'triangle');
    assert.strictEqual(ctx.oscillators[i].frequency.value, expectedFreqs[i]);
    assert.ok(Math.abs(ctx.oscillators[i].started - expectedStarts[i]) < 1e-9);
    assert.ok(Math.abs(ctx.oscillators[i].stopped - (expectedStarts[i] + 0.15)) < 1e-9);
  }
});

test('unknown sound plays nothing', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('unknown_sfx');
  assert.strictEqual(ctx.oscillatorCalls, 0);
});
