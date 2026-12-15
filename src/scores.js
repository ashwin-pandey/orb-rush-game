(function (root) {
  'use strict';

  var KEY = 'orbrush.top5';
  var MAX = 5;

  function clean(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (typeof v === 'number' && Number.isFinite(v) && Math.floor(v) === v && v > 0) {
        out.push(v);
      }
    }
    out.sort(function (a, b) { return b - a; });
    return out.slice(0, MAX);
  }

  function load(storage) {
    try {
      var raw = storage.getItem(KEY);
      if (raw === null || raw === undefined) return [];
      return clean(JSON.parse(raw));
    } catch (e) {
      return [];
    }
  }

  function save(storage, list) {
    try {
      storage.setItem(KEY, JSON.stringify(list));
    } catch (e) {
      // Storage may be full or unavailable; scores are best-effort.
    }
  }

  function add(list, score) {
    var next = clean(list);
    if (!(typeof score === 'number' && Number.isFinite(score) && score > 0)) {
      return { list: next, rank: -1 };
    }
    // Insert before the first strictly smaller value, so ties go after existing equals.
    var idx = next.length;
    for (var i = 0; i < next.length; i++) {
      if (score > next[i]) { idx = i; break; }
    }
    next.splice(idx, 0, score);
    var rank = idx < MAX ? idx : -1;
    return { list: next.slice(0, MAX), rank: rank };
  }

  var api = { KEY: KEY, MAX: MAX, load: load, save: save, add: add };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.OrbScores = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
