'use strict';
// Every script listed in index.html must exist and load as a classic script,
// and together they must define the Orb globals the page relies on.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadClassic } = require('./helpers/classic.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const scripts = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);

const originalScripts = [
  'src/logic.js',
  'src/render.js',
  'src/audio.js',
  'src/input.js',
  'src/game.js',
  'src/main.js',
];

const expectedGlobals = ['OrbLogic', 'OrbRender', 'OrbAudio', 'OrbScores', 'OrbUI', 'OrbInput', 'OrbGame'];

test('index.html lists the original six game scripts in order', () => {
  // The page may add scripts, so only require the original ones as a subsequence.
  let next = 0;
  for (const src of scripts) {
    if (next < originalScripts.length && src === originalScripts[next]) next += 1;
  }
  assert.strictEqual(
    next,
    originalScripts.length,
    `original scripts should appear in order; found subsequence up to ${originalScripts[next]}`
  );
});

test('src/main.js is the last script listed in index.html', () => {
  assert.strictEqual(scripts[scripts.length - 1], 'src/main.js');
});

test('each listed script exists and loads via loadClassic without throwing', () => {
  // Chain the globals forward so later scripts see earlier ones, as in a page.
  let globals = {};
  for (const src of scripts) {
    assert.ok(fs.existsSync(path.join(root, src)), `${src} should exist`);
    let sandbox;
    assert.doesNotThrow(() => {
      sandbox = loadClassic(src, globals);
    }, `${src} should load without throwing`);
    globals = Object.assign({}, globals, sandbox);
  }

  for (const name of expectedGlobals) {
    assert.notStrictEqual(typeof globals[name], 'undefined', `global ${name} should be defined`);
  }
});
