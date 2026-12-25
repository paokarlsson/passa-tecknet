// J3: antalKan i app/plugg.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/plugg.js');

const kort = (id, lada) => ({ id, lada, nasta: 0 });
const tecken = [
  { id: 'a1', kategori: 'a' }, { id: 'a2', kategori: 'a' }, { id: 'a3', kategori: 'a' }, { id: 'a4', kategori: 'a' },
  { id: 'b1', kategori: 'b' }, { id: 'b2', kategori: 'b' }, { id: 'b3', kategori: 'b' },
  { id: 'c1', kategori: 'c' },
];

test('antalKan: tom lagring ger 0', () => {
  assert.equal(P.antalKan([]), 0);
  assert.equal(P.antalKan(undefined), 0);
  assert.equal(P.antalKan({}), 0);
  assert.equal(P.antalKan(P.tolkaSparat(null).lador), 0);
});

test('antalKan räknar grundkort i låda 2 eller högre, lista eller karta', () => {
  const lador = [kort('a1', 0), kort('a2', 1), kort('a3', 2), kort('a4', 5), kort('b1|ord-tecken', 3)];
  assert.equal(P.antalKan(lador), 2);
  const karta = Object.fromEntries(lador.map((k) => [k.id, k]));
  assert.equal(P.antalKan(karta), 2);
});

test('antalKan: ett tecken man kan åt båda hållen räknas en gång', () => {
  const lador = [kort('a1', 2), kort('a1|ord-tecken', 3)];
  assert.equal(P.antalKan(lador), 1);
  assert.equal(P.antalKan(lador, tecken), 1);
  const karta = Object.fromEntries(lador.map((k) => [k.id, k]));
  assert.equal(P.antalKan(karta), 1);
  // Bara ord-tecken i låda 2+ räknas inte.
  assert.equal(P.antalKan([kort('a1', 1), kort('a1|ord-tecken', 4)]), 0);
  // Siffran blir aldrig större än antalet tecken.
  const alla = tecken.flatMap((t) => [kort(t.id, 3), kort(`${t.id}|ord-tecken`, 3)]);
  assert.equal(P.antalKan(alla, tecken), tecken.length);
});

test('antalKan: tecken som inte längre finns räknas inte när tecknen ges', () => {
  const lador = [kort('a1', 3), kort('borta', 4), kort('borta|ord-tecken', 4)];
  assert.equal(P.antalKan(lador), 2);
  assert.equal(P.antalKan(lador, tecken), 1);
});
