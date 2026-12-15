const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const { createUI } = require(path.join(__dirname, '..', 'src', 'ui.js'));

function fakeEl() {
  const classes = new Set();
  return {
    textContent: '',
    innerHTML: '',
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
    },
    _classes: classes,
  };
}

function fakeDoc(ids) {
  const map = {};
  ids.forEach((id) => { map[id] = fakeEl(); });
  return {
    els: map,
    getElementById: (id) => (Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null),
  };
}

const ALL_IDS = ['stat-score', 'stat-best', 'stat-lives', 'stat-combo', 'stat-mult', 'scores-list', 'record-banner'];

test('update writes the stats', () => {
  const doc = fakeDoc(ALL_IDS);
  const ui = createUI(doc);
  ui.update({ score: 42, best: 99, lives: 2, combo: 7, multiplier: 3 });
  assert.strictEqual(doc.els['stat-score'].textContent, '42');
  assert.strictEqual(doc.els['stat-best'].textContent, '99');
  assert.strictEqual(doc.els['stat-combo'].textContent, '7');
  assert.strictEqual(doc.els['stat-mult'].textContent, 'x3');
});

test('lives render as hearts', () => {
  const doc = fakeDoc(ALL_IDS);
  const ui = createUI(doc);
  ui.update({ score: 0, best: 0, lives: 3, combo: 0, multiplier: 1 });
  assert.strictEqual(doc.els['stat-lives'].textContent, '♥♥♥');
  ui.update({ score: 0, best: 0, lives: 0, combo: 0, multiplier: 1 });
  assert.strictEqual(doc.els['stat-lives'].textContent, '–');
});

test('showScores renders five rows sorted as given', () => {
  const doc = fakeDoc(ALL_IDS);
  const ui = createUI(doc);
  ui.showScores([500, 300, 120], -1);
  const html = doc.els['scores-list'].innerHTML;
  const items = html.match(/<li /g) || [];
  assert.strictEqual(items.length, 5);
  assert.ok(html.includes('<li class="score-row rank-1"><span class="rank">1</span><span class="val">500</span></li>'));
  assert.ok(html.includes('<li class="score-row rank-2"><span class="rank">2</span><span class="val">300</span></li>'));
  assert.ok(html.includes('<li class="score-row rank-3"><span class="rank">3</span><span class="val">120</span></li>'));
  assert.ok(html.includes('<li class="score-row rank-4"><span class="rank">4</span><span class="val">—</span></li>'));
  assert.ok(html.includes('<li class="score-row rank-5"><span class="rank">5</span><span class="val">—</span></li>'));
  assert.ok(html.indexOf('500') < html.indexOf('300'));
  assert.ok(html.indexOf('300') < html.indexOf('120'));
});

test('showScores marks the highlighted row', () => {
  const doc = fakeDoc(ALL_IDS);
  const ui = createUI(doc);
  ui.showScores([9, 8, 7, 6, 5], 2);
  const html = doc.els['scores-list'].innerHTML;
  assert.ok(html.includes('<li class="score-row rank-3 new">'));
  assert.strictEqual((html.match(/ new"/g) || []).length, 1);
});

test('celebrate toggles show class', () => {
  const doc = fakeDoc(ALL_IDS);
  const ui = createUI(doc);
  const banner = doc.els['record-banner'];
  ui.celebrate(true);
  assert.ok(banner._classes.has('show'));
  ui.celebrate(false);
  assert.ok(!banner._classes.has('show'));
});

test('missing elements are ignored', () => {
  const empty = createUI(fakeDoc([]));
  assert.doesNotThrow(() => {
    empty.update({ score: 1, best: 1, lives: 1, combo: 1, multiplier: 1 });
    empty.showScores([1, 2], 0);
    empty.celebrate(true);
    empty.celebrate(false);
  });
  const nullDoc = createUI(null);
  assert.doesNotThrow(() => {
    nullDoc.update({ score: 1, best: 1, lives: 1, combo: 1, multiplier: 1 });
    nullDoc.showScores([1], 0);
    nullDoc.celebrate(true);
  });
});
