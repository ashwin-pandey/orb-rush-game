'use strict';
// A stand-in for a 2D canvas context. Every method call is recorded in
// ctx.calls as {fn, args}; every assignment to a drawing property (fillStyle,
// globalAlpha, ...) is recorded in ctx.sets as {prop, value}. Gradients are
// stubs that accept addColorStop.

const METHODS = [
  'save', 'restore', 'translate', 'rotate', 'scale', 'setTransform', 'resetTransform',
  'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'rect', 'ellipse',
  'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText',
  'measureText', 'drawImage', 'clip', 'setLineDash', 'quadraticCurveTo', 'bezierCurveTo',
];

function makeGradient() {
  const stops = [];
  return {
    stops,
    addColorStop(offset, color) {
      stops.push({ offset, color });
    },
  };
}

function makeCtx(width = 800, height = 600) {
  const calls = [];
  const sets = [];
  const target = {
    canvas: { width, height },
    calls,
    sets,
    createLinearGradient(...args) {
      calls.push({ fn: 'createLinearGradient', args });
      return makeGradient();
    },
    createRadialGradient(...args) {
      calls.push({ fn: 'createRadialGradient', args });
      return makeGradient();
    },
  };
  for (const name of METHODS) {
    target[name] = function (...args) {
      calls.push({ fn: name, args });
    };
  }
  // Drawing properties are stored on the target and every assignment is logged.
  return new Proxy(target, {
    set(obj, prop, value) {
      if (typeof prop === 'string' && !(prop in obj && typeof obj[prop] === 'function')
          && prop !== 'calls' && prop !== 'sets' && prop !== 'canvas') {
        sets.push({ prop, value });
      }
      obj[prop] = value;
      return true;
    },
  });
}

module.exports = { makeCtx };
