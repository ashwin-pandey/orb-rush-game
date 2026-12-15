(function (root) {
  'use strict';

  var HEART = '♥';
  var EMPTY = '–';
  var DASH = '—';
  var ROWS = 5;

  // Writes textContent only when it differs, so repeated frames do no DOM work.
  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function createUI(doc) {
    function byId(id) {
      if (!doc || typeof doc.getElementById !== 'function') return null;
      return doc.getElementById(id) || null;
    }

    function update(stats) {
      if (!stats) return;
      var lives = Math.max(0, Math.floor(Number(stats.lives) || 0));
      var hearts = lives > 0 ? new Array(lives + 1).join(HEART) : EMPTY;
      setText(byId('stat-score'), String(stats.score));
      setText(byId('stat-best'), String(stats.best));
      setText(byId('stat-lives'), hearts);
      setText(byId('stat-combo'), String(stats.combo));
      setText(byId('stat-mult'), 'x' + stats.multiplier);
    }

    function showScores(list, highlightRank) {
      var el = byId('scores-list');
      if (!el) return;
      var items = [];
      for (var i = 0; i < ROWS; i++) {
        var has = list && i < list.length && list[i] !== undefined && list[i] !== null;
        var value = has ? list[i] : DASH;
        var cls = 'score-row rank-' + (i + 1) + (i === highlightRank ? ' new' : '');
        items.push(
          '<li class="' + cls + '"><span class="rank">' + (i + 1) +
          '</span><span class="val">' + value + '</span></li>'
        );
      }
      el.innerHTML = items.join('');
    }

    function celebrate(on) {
      var el = byId('record-banner');
      if (!el || !el.classList) return;
      if (on) el.classList.add('show');
      else el.classList.remove('show');
    }

    return { update: update, showScores: showScores, celebrate: celebrate };
  }

  var api = { createUI: createUI };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
