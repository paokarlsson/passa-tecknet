// J3: antalSomSitter och oppnaKategorier i app/plugg.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/plugg.js');

const kort = (id, lada) => ({ id, lada, nasta: 0 });
const tecken = [
  { id: 'a1', kategori: 'a' }, { id: 'a2', kategori: 'a' }, { id: 'a3', kategori: 'a' }, { id: 'a4', kategori: 'a' },
  { id: 'b1', kategori: 'b' }, { id: 'b2', kategori: 'b' }, { id: 'b3', kategori: 'b' },
  { id: 'c1', kategori: 'c' },
];
const ordning = ['a', 'b', 'c'];

test('funktionerna exporteras', () => {
  assert.equal(typeof P.antalSomSitter, 'function');
  assert.equal(typeof P.oppnaKategorier, 'function');
});

test('antalSomSitter: tom lagring ger 0', () => {
  assert.equal(P.antalSomSitter([]), 0);
  assert.equal(P.antalSomSitter(undefined), 0);
  assert.equal(P.antalSomSitter({}), 0);
  assert.equal(P.antalSomSitter(P.tolkaSparat(null).lador), 0);
});

test('antalSomSitter räknar grundkort i låda 2 eller högre, lista eller karta', () => {
  const lador = [kort('a1', 0), kort('a2', 1), kort('a3', 2), kort('a4', 5), kort('b1|ord-tecken', 3)];
  assert.equal(P.antalSomSitter(lador), 2);
  const karta = Object.fromEntries(lador.map((k) => [k.id, k]));
  assert.equal(P.antalSomSitter(karta), 2);
});

test('antalSomSitter: ett tecken som sitter åt båda hållen räknas en gång', () => {
  const lador = [kort('a1', 2), kort('a1|ord-tecken', 3)];
  assert.equal(P.antalSomSitter(lador), 1);
  assert.equal(P.antalSomSitter(lador, tecken), 1);
  const karta = Object.fromEntries(lador.map((k) => [k.id, k]));
  assert.equal(P.antalSomSitter(karta), 1);
  // Bara ord-tecken i låda 2+ räknas inte, samma som oppnaKategorier.
  assert.equal(P.antalSomSitter([kort('a1', 1), kort('a1|ord-tecken', 4)]), 0);
  // Siffran blir aldrig större än antalet tecken.
  const alla = tecken.flatMap((t) => [kort(t.id, 3), kort(`${t.id}|ord-tecken`, 3)]);
  assert.equal(P.antalSomSitter(alla, tecken), tecken.length);
});

test('antalSomSitter: tecken som inte längre finns räknas inte när tecknen ges', () => {
  const lador = [kort('a1', 3), kort('borta', 4), kort('borta|ord-tecken', 4)];
  assert.equal(P.antalSomSitter(lador), 2);
  assert.equal(P.antalSomSitter(lador, tecken), 1);
});

test('oppnaKategorier: tom lagring öppnar bara den första', () => {
  assert.deepEqual(P.oppnaKategorier(tecken, [], ordning), ['a']);
  assert.deepEqual(P.oppnaKategorier(tecken, undefined, ordning), ['a']);
});

test('oppnaKategorier: exakt hälften öppnar inte nästa', () => {
  const lador = [kort('a1', 2), kort('a2', 3), kort('a3', 1), kort('a4', 0)];
  assert.deepEqual(P.oppnaKategorier(tecken, lador, ordning), ['a']);
});

test('oppnaKategorier: en över hälften öppnar nästa', () => {
  const lador = [kort('a1', 2), kort('a2', 3), kort('a3', 2), kort('a4', 1)];
  assert.deepEqual(P.oppnaKategorier(tecken, lador, ordning), ['a', 'b']);
  // b: 2 av 3 sitter, mer än hälften, så c öppnas också.
  const mer = [...lador, kort('b1', 2), kort('b2', 4)];
  assert.deepEqual(P.oppnaKategorier(tecken, mer, ordning), ['a', 'b', 'c']);
});

test('oppnaKategorier: låda 1 och ord-tecken-kort räknas inte som att tecknet sitter', () => {
  const lador = [kort('a1', 2), kort('a2', 2), kort('a3', 1), kort('a3|ord-tecken', 5)];
  assert.deepEqual(P.oppnaKategorier(tecken, lador, ordning), ['a']);
});

test('oppnaKategorier: tom kategori spärrar inte nästa', () => {
  const lador = [kort('a1', 2), kort('a2', 2), kort('a3', 2)];
  assert.deepEqual(P.oppnaKategorier(tecken, lador, ['a', 'tom', 'b', 'c']), ['a', 'tom', 'b']);
  assert.deepEqual(P.oppnaKategorier(tecken, [], ['tom', 'a', 'b']), ['tom', 'a']);
});

test('oppnaKategorier: kort för tecken som inte längre finns räknas inte', () => {
  // Två av a sitter plus tre kort vars tecken är borta: fortfarande exakt hälften.
  const lador = [kort('a1', 2), kort('a2', 2), kort('borta1', 5), kort('borta2', 5), kort('borta3', 5)];
  assert.deepEqual(P.oppnaKategorier(tecken, lador, ordning), ['a']);
  // Kategorin vars alla tecken är borta är tom och spärrar inte.
  const kvar = tecken.filter((t) => t.kategori !== 'b');
  const full = [kort('a1', 2), kort('a2', 2), kort('a3', 2), kort('b1', 0)];
  assert.deepEqual(P.oppnaKategorier(kvar, full, ordning), ['a', 'b', 'c']);
});

test('oppnaKategorier tar ordningen som [{ id }] och tom ordning ger inget', () => {
  assert.deepEqual(P.oppnaKategorier(tecken, [], [{ id: 'a' }, { id: 'b' }]), ['a']);
  assert.deepEqual(P.oppnaKategorier(tecken, [], []), []);
});
