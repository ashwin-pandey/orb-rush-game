const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadClassic } = require('./helpers/classic.js');

const audioPath = path.join(__dirname, '..', 'src', 'audio.js');
const { createAudio } = require(audioPath);

// Fake AudioContext: records every oscillator it creates, its frequency and
// its start/stop calls, plus the gain automation applied to each voice.
class FakeAudioContext {
  constructor() {
    this.currentTime = 1;
    this.destination = {};
    this.oscillators = [];
    this.gains = [];
    this.resumed = 0;
  }
  createOscillator() {
    const ctx = this;
    const osc = {
      type: 'sine',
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
    const gain = {
      gain: {
        value: 1,
        events: [],
        setValueAtTime(v, t) { this.events.push(['set', v, t]); },
        exponentialRampToValueAtTime(v, t) { this.events.push(['exp', v, t]); },
      },
      connect() {},
    };
    this.gains.push(gain);
    return gain;
  }
  resume() { this.resumed += 1; return Promise.resolve(); }
}

test('orb frequency rises with combo and is capped', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  const freqAt = (combo) => {
    ctx.oscillators.length = 0;
    audio.play('orb', combo);
    return ctx.oscillators[0].frequency.value;
  };
  const f0 = freqAt(0);
  const f1 = freqAt(1);
  const f5 = freqAt(5);
  const f12 = freqAt(12);
  const f99 = freqAt(99);
  assert.ok(f1 > f0, 'combo 1 should be higher than combo 0');
  assert.ok(f5 > f1, 'combo 5 should be higher than combo 1');
  assert.ok(f12 > f5, 'combo 12 should be higher than combo 5');
  assert.strictEqual(f99, f12, 'pitch should be capped at combo 12');
});

test('each play starts and stops an oscillator and ramps gain down', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('hit');
  audio.play('over');
  assert.strictEqual(ctx.oscillators.length, 2);
  for (const osc of ctx.oscillators) {
    assert.strictEqual(osc.started, 1);
    assert.ok(osc.stopped > osc.started);
  }
  for (const gain of ctx.gains) {
    const last = gain.gain.events[gain.gain.events.length - 1];
    assert.strictEqual(last[0], 'exp');
    assert.ok(last[1] < 0.01, 'gain should ramp to near zero');
  }
});

test('hit plays a low buzz and over plays a descending tone', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.play('hit');
  assert.ok(ctx.oscillators[0].frequency.value < 200, 'hit should be low');
  audio.play('over');
  assert.ok(ctx.oscillators[1].frequency.value > 0);
});

test('play is a no-op when no AudioContext constructor is given', () => {
  const audio = createAudio(undefined);
  assert.doesNotThrow(() => audio.play('orb', 3));
  assert.doesNotThrow(() => audio.resume());
});

test('play is a no-op when the constructor throws', () => {
  const audio = createAudio(function () { throw new Error('no audio'); });
  assert.doesNotThrow(() => audio.play('hit'));
  assert.doesNotThrow(() => audio.resume());
});

test('unknown sound names do not throw and make no sound', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  assert.doesNotThrow(() => audio.play('nope'));
  assert.doesNotThrow(() => audio.play('constructor'));
  assert.strictEqual(ctx.oscillators.length, 0);
});

test('resume forwards to the context', () => {
  const ctx = new FakeAudioContext();
  const audio = createAudio(function () { return ctx; });
  audio.resume();
  assert.strictEqual(ctx.resumed, 1);
});

test('classic-load exposes OrbAudio with createAudio', () => {
  const sandbox = loadClassic(audioPath);
  assert.ok(sandbox.OrbAudio, 'OrbAudio should be defined globally');
  assert.strictEqual(typeof sandbox.OrbAudio.createAudio, 'function');
  const ctx = new FakeAudioContext();
  const audio = sandbox.OrbAudio.createAudio(function () { return ctx; });
  audio.play('orb', 2);
  assert.strictEqual(ctx.oscillators.length, 1);
});
