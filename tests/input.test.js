'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadClassic } = require('./helpers/classic.js');

const inputPath = path.join(__dirname, '..', 'src', 'input.js');

function fakeTarget(rect) {
  const listeners = {};
  return {
    rect,
    listeners,
    addEventListener(type, fn) {
      (listeners[type] = listeners[type] || []).push(fn);
    },
    getBoundingClientRect() {
      return this.rect;
    },
    fire(type, ev) {
      (listeners[type] || []).forEach((fn) => fn(ev));
    },
    count(type) {
      return (listeners[type] || []).length;
    },
  };
}

function setup(rect = { left: 0, top: 0, width: 400, height: 300 }) {
  const { OrbInput } = loadClassic(inputPath);
  const canvas = fakeTarget(rect);
  const win = fakeTarget({});
  const actions = [];
  const input = OrbInput.createInput(canvas, win, 400, 300, (a) => actions.push(a));
  return { input, canvas, win, actions };
}

test('registers listeners only through addEventListener', () => {
  const { canvas, win } = setup();
  for (const t of ['mousemove', 'pointermove', 'touchmove', 'mousedown', 'touchstart', 'pointerdown']) {
    assert.strictEqual(canvas.count(t), 1, t);
  }
  assert.strictEqual(win.count('keydown'), 1);
  assert.strictEqual(win.count('keyup'), 1);
});

test('mousemove maps client coords through a scaled rect', () => {
  // Canvas displayed at half size, offset by (100, 50) on screen.
  const { input, canvas } = setup({ left: 100, top: 50, width: 200, height: 150 });
  canvas.fire('mousemove', { clientX: 200, clientY: 125 });
  // (200-100)*400/200 = 200, (125-50)*300/150 = 150
  assert.strictEqual(input.target.x, 200);
  assert.strictEqual(input.target.y, 150);
});

test('pointermove and touchmove also set target', () => {
  const { input, canvas } = setup({ left: 0, top: 0, width: 800, height: 600 });
  canvas.fire('pointermove', { clientX: 400, clientY: 300 });
  assert.deepStrictEqual({ x: input.target.x, y: input.target.y }, { x: 200, y: 150 });
  canvas.fire('touchmove', { touches: [{ clientX: 80, clientY: 60 }] });
  assert.deepStrictEqual({ x: input.target.x, y: input.target.y }, { x: 40, y: 30 });
});

test('pointer target is clamped to the arena', () => {
  const { input, canvas } = setup();
  canvas.fire('mousemove', { clientX: 9999, clientY: -50 });
  assert.strictEqual(input.target.x, 400);
  assert.strictEqual(input.target.y, 0);
});

test('click actions fire on mousedown, touchstart and pointerdown', () => {
  const { canvas, actions } = setup();
  canvas.fire('mousedown', {});
  canvas.fire('touchstart', {});
  canvas.fire('pointerdown', {});
  assert.deepStrictEqual(actions, ['click', 'click', 'click']);
});

test('Space key calls onAction("space") and other keys do not', () => {
  const { win, actions } = setup();
  win.fire('keydown', { key: ' ', code: 'Space' });
  win.fire('keydown', { key: 'Enter', code: 'Enter' });
  assert.deepStrictEqual(actions, ['space']);
});

test('held arrow key moves target from playerPos at fixed speed', () => {
  const { input, win } = setup();
  const player = { x: 100, y: 100 };
  win.fire('keydown', { key: 'ArrowRight' });
  input.update(0.5, player);
  // starts at playerPos, speed 320 px/s, 0.5 s => +160
  assert.strictEqual(input.target.x, 260);
  assert.strictEqual(input.target.y, 100);
});

test('WASD keys move the target', () => {
  const { input, win } = setup();
  win.fire('keydown', { key: 'w' });
  input.update(0.1, { x: 200, y: 200 });
  assert.ok(Math.abs(input.target.y - (200 - 32)) < 1e-9);
  assert.strictEqual(input.target.x, 200);
});

test('key-held movement is clamped to the arena', () => {
  const { input, win } = setup();
  win.fire('keydown', { key: 'ArrowLeft' });
  input.update(10, { x: 50, y: 50 });
  assert.strictEqual(input.target.x, 0);
  assert.strictEqual(input.target.y, 50);
  win.fire('keydown', { key: 'ArrowDown' });
  input.update(10, { x: 50, y: 50 });
  assert.strictEqual(input.target.y, 300);
});

test('keyup stops movement', () => {
  const { input, win } = setup();
  win.fire('keydown', { key: 'ArrowRight' });
  input.update(0.1, { x: 100, y: 100 });
  const afterMove = input.target.x;
  assert.ok(afterMove > 100);
  win.fire('keyup', { key: 'ArrowRight' });
  input.update(1, { x: 100, y: 100 });
  assert.strictEqual(input.target.x, afterMove);
});

test('WASD keyup stops movement regardless of case', () => {
  const { input, win } = setup();
  win.fire('keydown', { key: 'D' });
  input.update(0.1, { x: 100, y: 100 });
  const afterMove = input.target.x;
  win.fire('keyup', { key: 'D' });
  input.update(1, { x: 100, y: 100 });
  assert.strictEqual(input.target.x, afterMove);
});
