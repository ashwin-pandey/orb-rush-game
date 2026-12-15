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

const expectedScripts = [
  'src/logic.js',
  'src/render.js',
  'src/audio.js',
  'src/input.js',
  'src/game.js',
  'src/main.js',
];

const expectedGlobals = ['OrbLogic', 'OrbRender', 'OrbAudio', 'OrbInput', 'OrbGame'];

test('index.html lists the six game scripts', () => {
  assert.deepStrictEqual(scripts, expectedScripts);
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
