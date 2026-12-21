'use strict';
const test = require('node:test');
const assert = require('node:assert');
const K = require('../app/klassrum.js');

const recept = { mamma: {}, pappa: {}, hund: {}, katt: {}, ko: {}, hej: {} };
const omfang = {
  kategorier: [
    { id: 'familj', namn: 'Familj', tecken: ['mamma', 'pappa', 'saknas'] },
    { id: 'djur', namn: 'Djur', tecken: ['hund', 'katt', 'ko', 'mamma'] },
    { id: 'raddning', namn: 'Räddning', tecken: ['hej'] },
  ],
};
const granskning = {
  tecken: {
    mamma: { status: 'granskat' }, pappa: { status: 'godkant' }, hund: { status: 'granskat' },
    katt: { status: 'utkast' }, ko: { status: 'godkant' }, hej: { status: 'okänd' },
  },
};
const bygg = (valda, extra = {}) => K.byggLista({ recept, omfang, granskning, valda, ...extra });

test('bygger listan ur valda kategorier i jämn ordning och hoppar över tecken som inte får visas', () => {
  assert.deepStrictEqual(bygg(['familj', 'djur']), ['mamma', 'pappa', 'hund', 'ko']);
  assert.deepStrictEqual(bygg(['djur']), ['hund', 'ko', 'mamma']);
  assert.deepStrictEqual(bygg(['raddning']), []);
  assert.strictEqual(K.byggLista({ recept, omfang, valda: ['familj'] }).length, 0, 'utan granskning visas inget');
});

test('alla kategorier är öppna', () => {
  assert.deepStrictEqual(K.kategorier(omfang).map((k) => k.id), ['familj', 'djur', 'raddning']);
});

test('tomt val ger tom lista och tom visning', () => {
  assert.deepStrictEqual(bygg([]), []);
  assert.deepStrictEqual(bygg(undefined), []);
  const v = K.skapaVisning(bygg([]));
  assert.strictEqual(K.aktuellt(v), null);
  assert.strictEqual(K.aktuellt(K.nasta(v)), null);
  assert.strictEqual(K.aktuellt(K.forra(v)), null);
  assert.strictEqual(K.hoppaTill(v, 3).index, 0);
  assert.strictEqual(K.katTillParam([]), '');
  assert.deepStrictEqual(K.paramTillKat(''), []);
  assert.deepStrictEqual(K.paramTillKat('?annat=1'), []);
  assert.strictEqual(K.delaLank('https://x/klassrum.html', []), 'https://x/klassrum.html');
});

test('okänd kategori ignoreras', () => {
  assert.deepStrictEqual(bygg(['finnsinte']), []);
  assert.deepStrictEqual(bygg(['finnsinte', 'familj']), ['mamma', 'pappa']);
});

test('blandad ordning med injicerbar slump', () => {
  const jamn = bygg(['familj', 'djur']);
  const a = bygg(['familj', 'djur'], { blanda: true, slump: () => 0 });
  const b = bygg(['familj', 'djur'], { blanda: true, slump: () => 0 });
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual([...a].sort(), [...jamn].sort());
  assert.notDeepStrictEqual(a, jamn);
  assert.deepStrictEqual(bygg(['familj', 'djur'], { blanda: true, slump: () => 0.9999 }), jamn);
});

test('bläddring förbi början och slutet stannar vid kanten', () => {
  let v = K.skapaVisning(bygg(['familj', 'djur']));
  assert.strictEqual(K.aktuellt(v), 'mamma');
  v = K.forra(v);
  assert.strictEqual(v.index, 0);
  assert.ok(K.iBorjan(v));
  v = K.nasta(K.nasta(K.nasta(v)));
  assert.strictEqual(K.aktuellt(v), 'ko');
  assert.ok(K.iSlutet(v));
  v = K.nasta(v);
  assert.strictEqual(K.aktuellt(v), 'ko');
  assert.strictEqual(K.aktuellt(K.hoppaTill(v, 1)), 'pappa');
  assert.strictEqual(K.aktuellt(K.hoppaTill(v, 99)), 'ko');
  assert.strictEqual(K.aktuellt(K.hoppaTill(v, -5)), 'mamma');
});

test('kategorivalet går fram och tillbaka via URL-parameter utan förlust', () => {
  for (const val of [['familj'], ['familj', 'djur'], ['pekningar-personer', 'å ä ö', 'a&b=c']]) {
    const p = K.katTillParam(val);
    assert.deepStrictEqual(K.paramTillKat(p), val);
    assert.deepStrictEqual(K.paramTillKat('?kat=' + p), val);
    const lank = K.delaLank('https://x/klassrum.html', val);
    assert.deepStrictEqual(K.paramTillKat(new URL(lank).searchParams), val);
    assert.deepStrictEqual(K.paramTillKat(new URL(lank).search), val);
  }
  assert.strictEqual(K.katTillParam(['familj', 'djur']), 'familj,djur');
  assert.strictEqual(K.katTillParam(['familj', 'familj', ' ', 'a,b']), 'familj', 'dubbletter, tomma och komma-id tas bort');
  assert.deepStrictEqual(K.paramTillKat('?kat=familj,djur&x=1'), ['familj', 'djur']);
  assert.strictEqual(K.delaLank('https://x/k.html?a=1', ['djur']), 'https://x/k.html?a=1&kat=djur');
});

test('fungerar med riktiga data', () => {
  const omf = require('../data/omfang.json');
  const rec = require('../data/tecken.json');
  const gr = require('../data/granskning.json');
  const alla = K.kategorier(omf).map((k) => k.id);
  assert.ok(alla.length > 0);
  const lista = K.byggLista({ recept: rec, omfang: omf, granskning: gr, valda: alla });
  for (const id of lista) assert.ok(K.farVisas(gr, id));
  assert.deepStrictEqual(K.paramTillKat(K.katTillParam(alla)), alla);
});
