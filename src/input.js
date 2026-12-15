(function (root) {
  'use strict';

  var SPEED = 320; // logical px per second for held keys

  var ARROW_DIRS = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  var WASD_DIRS = {
    w: [0, -1],
    s: [0, 1],
    a: [-1, 0],
    d: [1, 0],
  };

  function dirFor(key) {
    if (!key) return null;
    if (Object.prototype.hasOwnProperty.call(ARROW_DIRS, key)) return ARROW_DIRS[key];
    var lower = String(key).toLowerCase();
    if (Object.prototype.hasOwnProperty.call(WASD_DIRS, lower)) return WASD_DIRS[lower];
    return null;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function createInput(canvas, win, w, h, onAction) {
    var input = {
      target: { x: w / 2, y: h / 2 },
      update: null,
    };
    var held = {}; // direction key name -> [dx, dy]
    var started = false; // true once pointer or keyboard has set the target
    var act = typeof onAction === 'function' ? onAction : function () {};

    function toLogical(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var rw = rect.width || w;
      var rh = rect.height || h;
      return {
        x: clamp(((clientX - rect.left) * w) / rw, 0, w),
        y: clamp(((clientY - rect.top) * h) / rh, 0, h),
      };
    }

    function setTargetFromEvent(e) {
      var src = e;
      if (e && e.touches && e.touches.length > 0) src = e.touches[0];
      else if (e && e.changedTouches && e.changedTouches.length > 0) src = e.changedTouches[0];
      if (!src || typeof src.clientX !== 'number' || typeof src.clientY !== 'number') return;
      var p = toLogical(src.clientX, src.clientY);
      input.target.x = p.x;
      input.target.y = p.y;
      started = true;
    }

    function onMove(e) {
      setTargetFromEvent(e);
    }

    function onClick() {
      act('click');
    }

    function onKeyDown(e) {
      var key = e && (e.key || e.code);
      if (key === ' ' || key === 'Space' || (e && e.code === 'Space')) {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        act('space');
        return;
      }
      if (dirFor(key)) {
        held[key] = true;
        if (typeof e.preventDefault === 'function') e.preventDefault();
      }
    }

    function onKeyUp(e) {
      var key = e && (e.key || e.code);
      if (!key) return;
      delete held[key];
      if (Object.prototype.hasOwnProperty.call(ARROW_DIRS, key)) return;
      // WASD: remove the lowercase and uppercase forms.
      var lower = String(key).toLowerCase();
      delete held[lower];
      delete held[lower.toUpperCase()];
    }

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('touchmove', onMove);
    canvas.addEventListener('mousedown', onClick);
    canvas.addEventListener('touchstart', onClick);
    canvas.addEventListener('pointerdown', onClick);
    win.addEventListener('keydown', onKeyDown);
    win.addEventListener('keyup', onKeyUp);

    input.update = function (dt, playerPos) {
      var dx = 0;
      var dy = 0;
      var keys = Object.keys(held);
      var any = false;
      for (var i = 0; i < keys.length; i++) {
        var d = dirFor(keys[i]);
        if (!d) continue;
        dx += d[0];
        dy += d[1];
        any = true;
      }
      if (!any) return input.target;

      if (!started && playerPos) {
        input.target.x = playerPos.x;
        input.target.y = playerPos.y;
        started = true;
      }

      if (dx !== 0 && dy !== 0) {
        var inv = Math.SQRT1_2;
        dx *= inv;
        dy *= inv;
      }
      input.target.x = clamp(input.target.x + dx * SPEED * dt, 0, w);
      input.target.y = clamp(input.target.y + dy * SPEED * dt, 0, h);
      return input.target;
    };

    return input;
  }

  var api = { createInput: createInput };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbInput = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
