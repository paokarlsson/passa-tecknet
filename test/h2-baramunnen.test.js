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
function lista(n, medMun, kategori) {
  return Array.from({ length: n }, (_, i) => ({ id: (medMun ? 'm' : 'h') + i + (kategori || ''), ord: 'ord' + i, kategori: kategori || null, mun: medMun ? MUN : undefined }));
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

test('ratta godtar id eller ord och nekar fel och tomt svar', () => {
  const k = B.kort(recept, lcg(5));
  const fel = k.alternativ.find((a) => a.id !== k.facit.id);
  assert.equal(B.ratta(k, k.facit.id), true);
  assert.equal(B.ratta(k, ' ' + k.facit.ord.toUpperCase() + ' '), true);
  assert.equal(B.ratta(k, fel.id), false);
  assert.equal(B.ratta(k, null), false);
  assert.equal(B.ratta(k, undefined), false);
});
