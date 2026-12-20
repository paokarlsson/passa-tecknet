// G12 (grund): nivågrupper per spelare i app/spel.js. Ren logik, inget UI ännu.
const { test } = require('node:test');
const assert = require('node:assert');
const S = require('../app/spel.js');

const ETT_TILL_TIO = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function lasatsLagring() {
  const data = {};
  return {
    data,
    setItem(k, v) { data[k] = String(v); },
    getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
  };
}

test('NIVAGRUPPER är Lätt, Medel och Svår', () => {
  assert.deepStrictEqual(S.NIVAGRUPPER, ['Lätt', 'Medel', 'Svår']);
});

test('tre grupper på 1–10 täcker alla nivåer utan överlapp', () => {
  const sedda = [];
  let forra = 0;
  for (const g of S.NIVAGRUPPER) {
    const r = S.nivaForGrupp(g, ETT_TILL_TIO);
    assert.ok(r.min <= r.max, g);
    assert.strictEqual(r.min, forra + 1, `${g} börjar inte direkt efter förra gruppen`);
    assert.ok(r.start >= r.min && r.start <= r.max, g);
    for (let n = r.min; n <= r.max; n++) sedda.push(n);
    forra = r.max;
  }
  assert.deepStrictEqual(sedda, ETT_TILL_TIO);
  assert.deepStrictEqual(S.nivaForGrupp('Lätt', ETT_TILL_TIO), { min: 1, max: 3, start: 1 });
  assert.deepStrictEqual(S.nivaForGrupp('Medel', ETT_TILL_TIO), { min: 4, max: 6, start: 4 });
  assert.deepStrictEqual(S.nivaForGrupp('Svår', ETT_TILL_TIO), { min: 7, max: 10, start: 7 });
});

test('utan nivåer används reserven 1–10, och omfang.json-poster godtas', () => {
  assert.deepStrictEqual(S.nivaForGrupp('Lätt'), S.nivaForGrupp('Lätt', ETT_TILL_TIO));
  assert.deepStrictEqual(S.nivaForGrupp('Svår', []), S.nivaForGrupp('Svår', ETT_TILL_TIO));
  const poster = ETT_TILL_TIO.map((niva) => ({ niva }));
  assert.deepStrictEqual(S.nivaForGrupp('Medel', poster), { min: 4, max: 6, start: 4 });
  const omfang = require('../data/omfang.json');
  const nivaer = omfang.nivaer.map((n) => n.niva);
  const tackta = new Set();
  for (const g of S.NIVAGRUPPER) {
    const r = S.nivaForGrupp(g, nivaer);
    for (const n of nivaer) if (n >= r.min && n <= r.max) { assert.ok(!tackta.has(n), 'överlapp ' + n); tackta.add(n); }
  }
  assert.strictEqual(tackta.size, new Set(nivaer).size);
});

test('okänd grupp ger Medel', () => {
  const medel = S.nivaForGrupp('Medel', ETT_TILL_TIO);
  for (const okand of ['Expert', '', null, undefined, 3, 'lätt']) {
    assert.deepStrictEqual(S.nivaForGrupp(okand, ETT_TILL_TIO), medel, String(okand));
  }
});

test('sparaSpelarniva och lasSpelarniva fungerar med en låtsaslagring', () => {
  const l = lasatsLagring();
  assert.strictEqual(S.lasSpelarniva(l, 'Ada'), 'Medel');
  assert.strictEqual(S.sparaSpelarniva(l, 'Ada', 'Svår'), true);
  S.sparaSpelarniva(l, 'Bo', 'Lätt');
  assert.strictEqual(l.data['passa-tecknet-niva:Ada'], 'Svår');
  assert.strictEqual(S.lasSpelarniva(l, 'Ada'), 'Svår');
  assert.strictEqual(S.lasSpelarniva(l, 'Bo'), 'Lätt');
  S.sparaSpelarniva(l, 'Ada', 'Okänd');
  assert.strictEqual(S.lasSpelarniva(l, 'Ada'), 'Medel');
  l.data['passa-tecknet-niva:Cia'] = 'skräp';
  assert.strictEqual(S.lasSpelarniva(l, 'Cia'), 'Medel');
});

test('fel i lagringen ger Medel', () => {
  const trasig = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  assert.strictEqual(S.sparaSpelarniva(trasig, 'Ada', 'Svår'), false);
  assert.strictEqual(S.lasSpelarniva(trasig, 'Ada'), 'Medel');
  assert.strictEqual(S.lasSpelarniva(null, 'Ada'), 'Medel');
  assert.strictEqual(S.lasSpelarniva(lasatsLagring(), ''), 'Medel');
});

test('få nivåer: varje grupp ger ett intervall inom listan (testaren, sprint 45)', () => {
  for (const nivaer of [[3], [2, 5], [1, 2, 3, 4], [4, 1, 1, 2]]) {
    const giltiga = new Set(nivaer);
    for (const g of S.NIVAGRUPPER) {
      const r = S.nivaForGrupp(g, nivaer);
      assert.ok(giltiga.has(r.min) && giltiga.has(r.max) && giltiga.has(r.start), `${g} ${nivaer}: ${JSON.stringify(r)}`);
      assert.ok(r.min <= r.start && r.start <= r.max);
    }
    const sorterad = [...giltiga].sort((a, b) => a - b);
    assert.strictEqual(S.nivaForGrupp('Lätt', nivaer).min, sorterad[0]);
    assert.strictEqual(S.nivaForGrupp('Svår', nivaer).max, sorterad[sorterad.length - 1]);
  }
});
