(function (root) {
  'use strict';

  var SHAKE_DECAY = 30; // shake units lost per second
  var PARTICLE_LIFE = 0.5;
  var PARTICLE_COUNT = 14;
  var BLINK_RATE = 10; // blink toggles per second

  function createFx() {
    return { particles: [], shake: 0 };
  }

  function spawnBurst(fx, x, y, color) {
    for (var i = 0; i < PARTICLE_COUNT; i++) {
      var a = (i / PARTICLE_COUNT) * Math.PI * 2;
      var sp = 60 + ((i * 37) % 60);
      fx.particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: PARTICLE_LIFE,
        max: PARTICLE_LIFE,
        r: 2 + (i % 3),
        color: color,
      });
    }
    fx.shake = Math.min(20, fx.shake + 4);
    return fx;
  }

  function updateFx(fx, dt) {
    var alive = [];
    for (var i = 0; i < fx.particles.length; i++) {
      var p = fx.particles[i];
      p.life -= dt;
      if (p.life > 0) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        alive.push(p);
      }
    }
    fx.particles = alive;
    fx.shake = Math.max(0, fx.shake - SHAKE_DECAY * dt);
    return fx;
  }

  function drawBackground(ctx, w, h) {
    var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) / 1.2);
    g.addColorStop(0, '#1b1030');
    g.addColorStop(1, '#05040a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawOrbs(ctx, state) {
    var pulse = 1 + 0.15 * Math.sin(state.time * 6);
    ctx.fillStyle = '#ffd34d';
    for (var i = 0; i < state.orbs.length; i++) {
      var o = state.orbs[i];
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHazards(ctx, state) {
    ctx.fillStyle = '#e02020';
    ctx.strokeStyle = '#ff6060';
    for (var i = 0; i < state.hazards.length; i++) {
      var h = state.hazards[i];
      var r = h.r || 12;
      var spikes = 8;
      ctx.beginPath();
      for (var s = 0; s < spikes * 2; s++) {
        var rad = s % 2 === 0 ? r * 1.6 : r * 0.7;
        var a = (s / (spikes * 2)) * Math.PI * 2;
        var px = h.x + Math.cos(a) * rad;
        var py = h.y + Math.sin(a) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(h.x, h.y, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawParticles(ctx, fx) {
    for (var i = 0; i < fx.particles.length; i++) {
      var p = fx.particles[i];
      var t = Math.max(0, p.life / p.max);
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(ctx, state) {
    var pl = state.player;
    var alpha = 1;
    if (state.invuln > 0) {
      // Blink: alternate between faint and solid on a fixed cadence.
      alpha = Math.floor(state.time * BLINK_RATE) % 2 === 0 ? 0.25 : 1;
    }
    ctx.globalAlpha = alpha;
    var g = ctx.createRadialGradient(pl.x, pl.y, pl.r * 0.5, pl.x, pl.y, pl.r * 2.5);
    g.addColorStop(0, 'rgba(120,220,255,0.6)');
    g.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, pl.r * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fe0ff';
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawHud(ctx, state, best) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Score: ' + (state.score || 0), 16, 16);
    ctx.fillText('Best: ' + (best || 0), 16, 40);
    ctx.fillText('Lives: ' + (state.lives || 0), 16, 64);
    var mult = state.multiplier || 1;
    ctx.fillText('Combo: ' + (state.combo || 0) + ' x' + mult, 16, 88);
    ctx.restore();
  }

  function drawCentered(ctx, state, title, subtitle) {
    var cx = state.w / 2;
    var cy = state.h / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(title, cx, cy - 20);
    ctx.font = '20px sans-serif';
    ctx.fillText(subtitle, cx, cy + 30);
    ctx.restore();
  }

  function drawGameOver(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, state.w, state.h);
    ctx.restore();
    drawCentered(ctx, state, 'Game Over', 'Click or press Space to restart');
  }

  function draw(ctx, state, fx, best) {
    var w = state.w;
    var h = state.h;
    ctx.save();
    drawBackground(ctx, w, h);

    // Screen shake: a deterministic offset that scales with fx.shake.
    var amp = fx.shake;
    var ox = amp > 0 ? Math.sin(state.time * 90) * amp : 0;
    var oy = amp > 0 ? Math.cos(state.time * 77) * amp : 0;
    ctx.translate(ox, oy);

    drawOrbs(ctx, state);
    drawHazards(ctx, state);
    drawParticles(ctx, fx);
    drawPlayer(ctx, state);

    ctx.restore();

    if (state.phase === 'start') {
      drawCentered(ctx, state, 'Orb Rush', 'Click or tap to start');
      return best;
    }

    drawHud(ctx, state, best);
    if (state.over) drawGameOver(ctx, state);
    return best;
  }

  var api = {
    createFx: createFx,
    spawnBurst: spawnBurst,
    updateFx: updateFx,
    draw: draw,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
