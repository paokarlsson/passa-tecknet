'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const B = require('../app/bokstavera.js');
const Sorter = require('../app/sorter.js');
const { skapaSlump } = require('../app/spel.js');

const ALFABET = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'handalfabet.json'), 'utf8'));
const TILLATNA = new Set(Object.keys(ALFABET.bokstaver));
const SAKNAS = new Set(ALFABET.saknas);

test('B11: ordlistan har bara bokstäver som finns i handalfabetet och inte i saknas', () => {
  const ord = B.lampligaOrd(ALFABET);
  assert.ok(ord.length >= 10);
  // Hela ordlistan ska vara stavbar, så inget ord filtreras bort.
  assert.equal(ord.length, new Set(B.ORD).size);
  for (const o of ord) {
    for (const c of o) {
      assert.ok(TILLATNA.has(c), `${o}: ${c} saknas i bokstaver`);
      assert.ok(!SAKNAS.has(c), `${o}: ${c} står i saknas`);
    }
  }
});

test('B11: kanStavas och lampligaOrd sållar bort ord med saknade bokstäver', () => {
  assert.equal(B.kanStavas('Anna', ALFABET), true);
  assert.equal(B.kanStavas('QUIZ', ALFABET), true);
  assert.equal(B.kanStavas('Örjan', ALFABET), true);
  assert.equal(B.kanStavas('K9', ALFABET), false);
  assert.equal(B.kanStavas('A-B', ALFABET), false);
  assert.equal(B.kanStavas('', ALFABET), false);
  assert.deepEqual(B.lampligaOrd(ALFABET, ['anna', 'ANNA', 'Quiz', 'Åke', 'Eva', 'K9', 'A-B']), ['ANNA', 'QUIZ', 'ÅKE', 'EVA']);
  assert.throws(() => B.bokstaver({}), /handalfabetet/);
  assert.throws(() => B.valjOrd(ALFABET, skapaSlump(1), ['K9']), /inga ord/);
  assert.throws(() => B.valjOrd(ALFABET, skapaSlump(1), ['ANNA', 'ALMA', 'DAN']), /inga ord/);
});

test('B11: valjOrd är seedat och väljer bara ord som går att stava', () => {
  assert.equal(B.valjOrd(ALFABET, skapaSlump(42)), B.valjOrd(ALFABET, skapaSlump(42)));
  const valda = new Set();
  for (let fro = 1; fro <= 200; fro++) {
    const o = B.valjOrd(ALFABET, skapaSlump(fro));
    assert.ok(B.kanStavas(o, ALFABET), o);
    valda.add(o);
  }
  assert.ok(valda.size > 5, 'olika frön ger olika ord');
});

test('B11: felsvar ger tre unika andra ord med samma längd eller samma första bokstav', () => {
  for (let fro = 1; fro <= 100; fro++) {
    const slump = skapaSlump(fro);
    const ratt = B.valjOrd(ALFABET, slump);
    const f = B.felsvar(ratt, ALFABET, slump);
    assert.equal(f.length, 3);
    assert.equal(new Set(f).size, 3);
    for (const o of f) {
      assert.notEqual(o, ratt);
      assert.ok(B.kanStavas(o, ALFABET), o);
      assert.ok(o.length === ratt.length || o[0] === ratt[0], `${o} liknar inte ${ratt}`);
    }
  }
});

test('B11: felsvar med fast frö är stabila', () => {
  assert.deepEqual(B.felsvar('ANNA', ALFABET, skapaSlump(7)), B.felsvar('ANNA', ALFABET, skapaSlump(7)));
  const lista = ['ANNA', 'ALMA', 'ALVA', 'ELLA', 'ASK', 'EVA', 'DAN'];
  const f = B.felsvar('ANNA', ALFABET, skapaSlump(7), lista);
  // ALMA, ALVA och ELLA har fyra bokstäver, ASK börjar på A: bara två har båda drag, men tre krävs.
  assert.equal(f.length, 3);
  assert.ok(f.every((o) => lista.includes(o) && o !== 'ANNA'));
  assert.throws(() => B.felsvar('ANNA', ALFABET, skapaSlump(7), ['ANNA', 'ALMA', 'DAN']), /för få/);
});

test('B11: felsvar med samma längd och första bokstav går före de som bara har ett av dragen', () => {
  const lista = ['ANNA', 'ALMA', 'ALVA', 'ASK', 'ELSA', 'ELLA', 'EVA'];
  for (let fro = 1; fro <= 30; fro++) {
    const f = B.felsvar('ANNA', ALFABET, skapaSlump(fro), lista);
    assert.ok(f.includes('ALMA') && f.includes('ALVA'));
  }
});

test('B11: skapaFraga ger fyra olika alternativ med rätt ord på index ratt', () => {
  for (let fro = 1; fro <= 100; fro++) {
    const q = B.skapaFraga(ALFABET, skapaSlump(fro));
    assert.equal(q.alternativ.length, 4);
    assert.equal(new Set(q.alternativ).size, 4);
    assert.equal(q.alternativ[q.ratt], q.ord);
    assert.deepEqual(q.bokstaver, Array.from(q.ord));
    assert.ok(q.alternativ.every((o) => B.kanStavas(o, ALFABET)));
  }
});

test('B11: skapaFraga med fast frö ger samma fråga och blandar alternativen', () => {
  assert.deepEqual(B.skapaFraga(ALFABET, skapaSlump(5)), B.skapaFraga(ALFABET, skapaSlump(5)));
  const platser = new Set();
  for (let fro = 1; fro <= 100; fro++) platser.add(B.skapaFraga(ALFABET, skapaSlump(fro)).ratt);
  assert.deepEqual([...platser].sort(), [0, 1, 2, 3]);
});

test('B11: ratta godtar index och ord, och ändrar inte frågan', () => {
  const q = B.skapaFraga(ALFABET, skapaSlump(3));
  const kopia = JSON.parse(JSON.stringify(q));
  assert.deepEqual(B.ratta(q, q.ratt), { ratt: true, valt: q.ord, facit: q.ord });
  assert.equal(B.ratta(q, q.ord.toLowerCase()).ratt, true);
  const fel = (q.ratt + 1) % 4;
  assert.deepEqual(B.ratta(q, fel), { ratt: false, valt: q.alternativ[fel], facit: q.ord });
  assert.equal(B.ratta(q, q.alternativ[fel]).ratt, false);
  assert.equal(B.ratta(q, 9).ratt, false);
  assert.equal(B.ratta(q, 9).valt, null);
  assert.equal(B.ratta(q, 'HEJ').ratt, false);
  assert.equal(B.ratta(q, undefined).ratt, false);
  assert.throws(() => B.ratta(null, 0), /frågan/);
  assert.deepEqual(q, kopia);
});

test('B11: sorten finns i RUNDSORTER och valj ger en fråga med fast frö', () => {
  const s = Sorter.RUNDSORTER.bokstavera;
  assert.equal(s.id, 'bokstavera');
  assert.equal(s.namn, 'Bokstavera');
  assert.equal(typeof s.beskrivning, 'string');
  assert.equal(s.valj, Sorter.bokstavera);
  assert.deepEqual(s.valj(ALFABET, skapaSlump(9)), B.skapaFraga(ALFABET, skapaSlump(9)));
  assert.equal(s.valj(null, skapaSlump(9)), null);
  assert.ok(!Object.keys(Sorter.SORTER).includes('bokstavera'));
});
