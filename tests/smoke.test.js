const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('index.html contains canvas#game', () => {
  assert.match(html, /<canvas[^>]*\bid="game"[^>]*>/);
});

test('index.html links style.css', () => {
  assert.match(html, /<link[^>]*rel="stylesheet"[^>]*href="style\.css"/);
});

test('index.html has a viewport meta tag', () => {
  assert.match(html, /<meta[^>]*name="viewport"[^>]*>/);
});

test('script srcs appear in the required order', () => {
  const expected = [
    'src/logic.js',
    'src/render.js',
    'src/audio.js',
    'src/input.js',
    'src/game.js',
    'src/main.js',
  ];
  const srcs = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(srcs, expected);
});

test('style.css exists', () => {
  assert.ok(fs.existsSync(path.join(root, 'style.css')));
});
