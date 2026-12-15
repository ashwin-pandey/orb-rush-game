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
  'src/scores.js',
  'src/ui.js',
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
  const elements = {};
  function elementFor(id) {
    if (!elements[id]) {
      elements[id] = {
        textContent: '',
        innerHTML: '',
        classList: { add() {}, remove() {} },
      };
    }
    return elements[id];
  }
  const windowEvents = makeListenerStore();
  const frameQueue = [];
  const storageData = {};
  const sandbox = {
    document: {
      getElementById(id) {
        return id === 'game' ? canvas : elementFor(id);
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
  return { sandbox, ctx, canvas, canvasEvents, frameQueue, elements };
}

function loadAll(sandbox) {
  vm.createContext(sandbox);
  for (const rel of SCRIPTS) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sandbox, { filename: rel });
  }
}

test('eight scripts load and the stats panel is updated by a frame', () => {
  const { sandbox, canvasEvents, frameQueue, elements } = buildSandbox();
  assert.doesNotThrow(() => loadAll(sandbox));
  canvasEvents.fire('mousedown', { clientX: 400, clientY: 300 });
  for (let i = 0; i < 3; i++) {
    const fn = frameQueue.shift();
    assert.ok(fn, 'a frame callback is queued');
    assert.doesNotThrow(() => fn(16 * (i + 1)));
  }
  assert.ok(elements['stat-lives'], 'stat-lives element was requested');
  assert.notStrictEqual(elements['stat-lives'].textContent, '', 'stat-lives has text');
});

test('the leaderboard renders five rows at startup', () => {
  const { sandbox, elements } = buildSandbox();
  loadAll(sandbox);
  const html = elements['scores-list'].innerHTML;
  const count = html.split('score-row').length - 1;
  assert.strictEqual(count, 5, 'five score rows rendered');
});
