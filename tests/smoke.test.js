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
  const required = [
    'src/logic.js',
    'src/render.js',
    'src/audio.js',
    'src/input.js',
    'src/game.js',
    'src/main.js',
  ];
  const srcs = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
  // The page may add scripts (e.g. scores.js, ui.js); required ones must appear in order.
  let next = 0;
  for (const src of srcs) {
    if (next < required.length && src === required[next]) next += 1;
  }
  assert.strictEqual(next, required.length, 'required scripts should appear in order');
  assert.strictEqual(srcs[srcs.length - 1], 'src/main.js');
});

test('style.css exists', () => {
  assert.ok(fs.existsSync(path.join(root, 'style.css')));
});
