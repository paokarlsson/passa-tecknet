// H2: logiken för sorten Bara munnen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const B = require('../app/baramunnen.js');
const recept = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));

function lcg(frö) {
  let s = frö >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const MUN = { segment: ['öppen'] };
// Varje tecken får en egen mun och ett eget ord, så att alla kan skiljas åt.
function lista(n, medMun, kategori) {
  return Array.from({ length: n }, (_, i) => {
    const id = (medMun ? 'm' : 'h') + i + (kategori || '');
    return { id, ord: 'ord' + id, kategori: kategori || null, mun: medMun ? { segment: ['s' + id] } : undefined };
  });
}

test('modulen exporterar sin API', () => {
  for (const f of ['medMun', 'garAttSpela', 'kort', 'ratta']) assert.equal(typeof B[f], 'function', f);
  assert.equal(B.ANTAL_ALTERNATIV, 4);
  assert.equal(B.MIN_TECKEN, 4);
});

test('medMun tar bara tecken vars recept har fältet mun', () => {
  const forvantat = Object.keys(recept).filter((id) => recept[id].mun);
  const m = B.medMun(recept);
  assert.ok(forvantat.length >= 4);
  assert.deepEqual(m.map((x) => x.id).sort(), forvantat.sort());
  assert.ok(m.every((x) => recept[x.id].mun));
});

test('L10: godkanda tar bara tecken vars mun är godkänd, inte bara handen', () => {
  const r = { a: { mun: MUN }, b: { mun: MUN }, c: { mun: MUN }, d: { mun: MUN } };
  const g = { tecken: { a: { status: 'godkant', mun: { ok: true } }, b: { status: 'godkant' }, c: { status: 'godkant', mun: { ok: false } } } };
  assert.deepEqual(Object.keys(B.godkanda(r, g)), ['a']);
  assert.deepEqual(B.godkanda(r, null), {});
  assert.deepEqual(B.godkanda(null, g), {});
});

test('kort ger 4 olika alternativ där exakt ett är rätt, alla med mun', () => {
  for (let frö = 1; frö <= 50; frö++) {
    const k = B.kort(recept, lcg(frö));
    assert.equal(k.alternativ.length, 4);
    assert.equal(new Set(k.alternativ.map((a) => a.id)).size, 4);
    assert.equal(k.alternativ.filter((a) => a.id === k.facit.id).length, 1);
    for (const a of k.alternativ) assert.ok(recept[a.id].mun, a.id + ' saknar mun');
    assert.equal(k.facit.ord, recept[k.facit.id].ord);
  }
});

test('kort med givet facit använder det, och facit utan mun nekas', () => {
  const m = B.medMun(recept);
  const id = m[3].id;
  assert.equal(B.kort(recept, lcg(7), id).facit.id, id);
  const utan = Object.keys(recept).find((x) => !recept[x].mun);
  if (utan) assert.throws(() => B.kort(recept, lcg(7), utan), /mun/);
});

test('tecken utan mun blir aldrig felsvar eller facit', () => {
  const urval = lista(6, true).concat(lista(10, false));
  for (let frö = 1; frö <= 40; frö++) {
    const k = B.kort(urval, lcg(frö));
    assert.ok(k.alternativ.every((a) => a.id.startsWith('m')));
  }
});

test('felsvar ur samma kategori som facit går först', () => {
  const urval = lista(3, true, 'a').concat(lista(5, true, 'b'));
  for (let frö = 1; frö <= 30; frö++) {
    const k = B.kort(urval, lcg(frö), 'm0a');
    assert.deepEqual(k.alternativ.map((a) => a.id).sort(), ['m0a', 'm1a', 'm2a', k.alternativ.find((a) => a.id.endsWith('b')).id].sort());
  }
});

test('samma slump ger samma kort och indata ändras inte', () => {
  const urval = lista(8, true);
  const fore = JSON.stringify(urval);
  assert.deepEqual(B.kort(urval, lcg(3)), B.kort(urval, lcg(3)));
  assert.equal(JSON.stringify(urval), fore);
});

test('färre än 4 tecken med mun går inte att spela', () => {
  assert.equal(B.garAttSpela(lista(3, true)), false);
  assert.equal(B.garAttSpela(lista(3, true).concat(lista(20, false))), false);
  assert.equal(B.garAttSpela([]), false);
  assert.equal(B.garAttSpela(undefined), false);
  assert.equal(B.garAttSpela(lista(4, true)), true);
  assert.equal(B.garAttSpela(recept), true);
  assert.throws(() => B.kort(lista(3, true), lcg(1)), /minst 4/);
});

const nyckel = (m) => JSON.stringify(m);
const omfang = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'omfang.json'), 'utf8'));

test('felsvar har aldrig samma mun som facit, för varje facit i data/tecken.json', () => {
  const m = B.medMun(recept);
  for (const x of m) {
    const k = B.kort(recept, lcg(11), x.id);
    assert.equal(k.facit.id, x.id);
    assert.equal(k.alternativ.length, 4);
    for (const a of k.alternativ.filter((a) => a.id !== x.id)) {
      assert.notEqual(nyckel(recept[a.id].mun), nyckel(recept[x.id].mun), x.id + ' och ' + a.id + ' har samma mun');
    }
  }
});

test('felsvar har aldrig samma mun som facit med familj som kategori', () => {
  const kat = (id) => (omfang.kategorier.find((k) => k.tecken.includes(id)) || {}).id || null;
  const urval = B.medMun(recept).map((x) => ({ id: x.id, ord: x.ord, mun: x.mun, kategori: x.id === 'mamma' || x.id === 'pappa' ? 'familj' : kat(x.id) }));
  assert.equal(nyckel(recept.mamma.mun), nyckel(recept.pappa.mun), 'förutsättning: samma mun');
  for (const [a, b] of [['mamma', 'pappa'], ['pappa', 'mamma']]) {
    for (let frö = 1; frö <= 60; frö++) {
      const k = B.kort(urval, lcg(frö), a);
      assert.ok(!k.alternativ.some((x) => x.id === b), a + ' och ' + b + ' på samma kort');
    }
  }
  const fam = urval.filter((x) => x.kategori === 'familj');
  for (const x of urval.filter((x) => x.kategori === 'familj')) {
    for (let frö = 1; frö <= 20; frö++) {
      const k = B.kort(urval, lcg(frö), x.id);
      for (const a of k.alternativ.filter((y) => y.id !== x.id)) {
        assert.notEqual(nyckel(urval.find((y) => y.id === a.id).mun), nyckel(x.mun));
      }
    }
  }
  assert.ok(fam.length >= 2);
});

test('felsvar med samma mun som facit väljs inte i ett litet urval', () => {
  const urval = lista(5, true);
  urval[1].mun = urval[0].mun; // m1 har samma mun som m0
  for (let frö = 1; frö <= 40; frö++) {
    const k = B.kort(urval, lcg(frö), 'm0');
    assert.deepEqual(k.alternativ.map((a) => a.id).sort(), ['m0', 'm2', 'm3', 'm4']);
  }
  // Nyckelordningen i munnen spelar ingen roll.
  const u2 = lista(5, true);
  u2[0].mun = { a: 1, segment: ['x'] };
  u2[1].mun = { segment: ['x'], a: 1 };
  assert.ok(!B.kort(u2, lcg(2), 'm0').alternativ.some((a) => a.id === 'm1'));
});

test('felsvar som delar ord eller synonym med facit väljs inte, oavsett skiftläge', () => {
  const urval = lista(7, true);
  urval[0].synonymer = ['Glad'];
  urval[1].ord = ' ORD' + 'm0'; // samma ord som m0 (ord = "ordm0")
  urval[2].ord = 'glad'; // delar synonym med m0
  urval[3].synonymer = ['  ORDM0  ']; // synonym lika med m0:s ord
  for (let frö = 1; frö <= 40; frö++) {
    const k = B.kort(urval, lcg(frö), 'm0');
    assert.deepEqual(k.alternativ.map((a) => a.id).sort(), ['m0', 'm4', 'm5', 'm6']);
  }
  // Samma regel för receptkartan.
  const karta = { a: { ord: 'Hus', mun: { s: 1 } }, b: { ord: 'hem', synonymer: ['HUS'], mun: { s: 2 } }, c: { ord: 'x', mun: { s: 3 } }, d: { ord: 'y', mun: { s: 4 } }, e: { ord: 'z', mun: { s: 5 } }, f: { ord: 'w', mun: { s: 6 } } };
  for (let frö = 1; frö <= 20; frö++) {
    assert.ok(!B.kort(karta, lcg(frö), 'a').alternativ.some((a) => a.id === 'b'));
  }
});

test('ett urval där alla har samma munbild går inte att spela', () => {
  const urval = Array.from({ length: 8 }, (_, i) => ({ id: 't' + i, ord: 'o' + i, mun: MUN }));
  assert.equal(B.garAttSpela(urval), false);
  assert.throws(() => B.kort(urval, lcg(1)), /felsvar/);
  assert.throws(() => B.kort(urval, lcg(1), 't0'), /felsvar/);
});

test('garAttSpela kräver minst tre felsvar som går att skilja från något facit', () => {
  // 4 tecken i två par med samma mun: varje facit får bara två felsvar.
  const fyra = lista(4, true);
  fyra[1].mun = fyra[0].mun;
  fyra[3].mun = fyra[2].mun;
  assert.equal(B.garAttSpela(fyra), false);
  assert.throws(() => B.kort(fyra, lcg(1)), /felsvar/);
  assert.throws(() => B.kort(fyra, lcg(1), 'm0'), /felsvar/);
  // Fyra tecken där bara ett par delar mun: m2 och m3 har ändå tre felsvar.
  const par = lista(4, true);
  par[1].mun = par[0].mun;
  assert.equal(B.garAttSpela(par), true);
  assert.throws(() => B.kort(par, lcg(1), 'm0'), /felsvar/);
  for (let frö = 1; frö <= 40; frö++) {
    const k = B.kort(par, lcg(frö));
    assert.ok(k.facit.id === 'm2' || k.facit.id === 'm3');
    assert.equal(new Set(k.alternativ.map((a) => a.id)).size, 4);
  }
  // Delat ord räknas på samma sätt.
  const ord = lista(4, true);
  ord[1].ord = ord[0].ord;
  ord[3].ord = ord[2].ord;
  assert.equal(B.garAttSpela(ord), false);
});

test('medMun tar med mun och synonymer', () => {
  const m = B.medMun([{ id: 'a', ord: 'a', mun: { s: 1 }, synonymer: ['b'] }]);
  assert.deepEqual(m[0].mun, { s: 1 });
  assert.deepEqual(m[0].synonymer, ['b']);
});

test('ratta godtar id eller ord och nekar fel och tomt svar', () => {
  const k = B.kort(recept, lcg(5));
  const fel = k.alternativ.find((a) => a.id !== k.facit.id);
  assert.equal(B.ratta(k, k.facit.id), true);
  assert.equal(B.ratta(k, ' ' + k.facit.ord.toUpperCase() + ' '), true);
  assert.equal(B.ratta(k, fel.id), false);
  assert.equal(B.ratta(k, null), false);
  assert.equal(B.ratta(k, undefined), false);
});
