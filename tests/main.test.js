'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { makeCtx } = require('./helpers/fakectx.js');

const root = path.join(__dirname, '..');
const SCRIPTS = [
  'src/logic.js',
  'src/render.js',
  'src/audio.js',
  'src/input.js',
  'src/game.js',
  'src/main.js',
];

function makeListenerStore() {
  const store = {};
  return {
    store,
    addEventListener(type, fn) {
      (store[type] = store[type] || []).push(fn);
    },
    fire(type, event) {
      (store[type] || []).forEach((fn) => fn(event || {}));
    },
  };
}

function buildSandbox() {
  const canvasEvents = makeListenerStore();
  const ctx = makeCtx(800, 600);
  const canvas = {
    width: 0,
    height: 0,
    getContext(kind) {
      assert.strictEqual(kind, '2d');
      return ctx;
    },
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 800, height: 600 };
    },
    addEventListener: canvasEvents.addEventListener,
  };
  const windowEvents = makeListenerStore();
  const frameQueue = [];
  const storageData = {};
  const sandbox = {
    document: {
      getElementById(id) {
        return id === 'game' ? canvas : null;
      },
    },
    window: {
      addEventListener: windowEvents.addEventListener,
    },
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(storageData, k) ? storageData[k] : null; },
      setItem(k, v) { storageData[k] = String(v); },
    },
    requestAnimationFrame(fn) {
      frameQueue.push(fn);
      return frameQueue.length;
    },
    Date,
  };
  sandbox.window.document = sandbox.document;
  sandbox.window.localStorage = sandbox.localStorage;
  sandbox.window.requestAnimationFrame = sandbox.requestAnimationFrame;
  return { sandbox, ctx, canvas, canvasEvents, frameQueue };
}

test('main.js runs all six scripts in order without throwing', () => {
  const { sandbox, ctx, frameQueue, canvasEvents } = buildSandbox();
  vm.createContext(sandbox);
  for (const rel of SCRIPTS) {
    const code = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotThrow(() => vm.runInContext(code, sandbox, { filename: rel }), rel);
  }
  assert.ok(frameQueue.length >= 1, 'a frame is requested');
  assert.ok(canvasEvents.store.mousedown && canvasEvents.store.mousedown.length > 0,
    'a mousedown handler is attached to the canvas');
  assert.strictEqual(ctx.calls.length, 0, 'no drawing before the first frame runs');
});

test('firing the stored mousedown handler moves the game to play', () => {
  const { sandbox, canvasEvents } = buildSandbox();
  vm.createContext(sandbox);
  for (const rel of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
  }
  assert.strictEqual(sandbox.window.OrbApp.game.getPhase(), 'start');
  canvasEvents.fire('mousedown', { clientX: 400, clientY: 300 });
  assert.strictEqual(sandbox.window.OrbApp.game.getPhase(), 'play');
});

test('running several queued frames does not throw and draws to ctx', () => {
  const { sandbox, ctx, canvasEvents, frameQueue } = buildSandbox();
  vm.createContext(sandbox);
  for (const rel of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
  }
  canvasEvents.fire('mousedown', { clientX: 400, clientY: 300 });
  let ts = 0;
  for (let i = 0; i < 30; i++) {
    const fn = frameQueue.shift();
    assert.ok(fn, 'a frame callback is queued');
    ts += 16;
    assert.doesNotThrow(() => fn(ts));
  }
  assert.ok(frameQueue.length >= 1, 'the loop keeps requesting frames');
  assert.ok(ctx.calls.length > 0, 'ctx draw calls were made');
});

test('main.js alone runs without error in an empty sandbox with no document', () => {
  const code = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
  assert.doesNotThrow(() => vm.runInNewContext(code, {}, { filename: 'src/main.js' }));
});
