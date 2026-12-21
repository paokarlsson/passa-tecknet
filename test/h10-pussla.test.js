// H10: logiken för sorten Pussla meningen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const P = require('../app/pussla.js');
const { meningar } = require('../data/meningar.json');

test('exporterar blanda och kontrollera', () => {
  assert.equal(typeof P.blanda, 'function');
  assert.equal(typeof P.kontrollera, 'function');
});

test('blandningen är deterministisk med samma frö', () => {
  for (const m of meningar) {
    for (const fro of [1, 42, 'abc']) {
      assert.deepEqual(P.blanda(m, fro), P.blanda(m, fro));
    }
  }
});

test('blandningen skiljer sig från facit men har samma tecken', () => {
  const sorterad = (l) => l.map((x) => JSON.stringify(x)).sort();
  for (const m of meningar) {
    if (new Set(m.tecken.map((x) => JSON.stringify(x))).size < 2) continue;
    for (let fro = 0; fro < 50; fro++) {
      const b = P.blanda(m, fro);
      assert.notDeepEqual(b, m.tecken, m.id + ' frö ' + fro);
      assert.deepEqual(sorterad(b), sorterad(m.tecken));
    }
  }
  // Även med upprepade tecken och för en tvåteckensmening.
  for (let fro = 0; fro < 50; fro++) {
    assert.notDeepEqual(P.blanda(['a', 'b'], fro), ['a', 'b']);
    assert.notDeepEqual(P.blanda(['a', 'a', 'b', 'a'], fro), ['a', 'a', 'b', 'a']);
  }
});

test('blanda ändrar inte meningen', () => {
  const m = { tecken: ['jag', 'kaffe', 'dricka', 'inte'] };
  P.blanda(m, 7);
  assert.deepEqual(m.tecken, ['jag', 'kaffe', 'dricka', 'inte']);
});

test('kontrollera ger rätt för facit', () => {
  for (const m of meningar) {
    const r = P.kontrollera(m, m.tecken.slice());
    assert.equal(r.ratt, true);
    assert.deepEqual(r.fel, []);
    assert.ok(r.platser.every(Boolean));
  }
});

test('kontrollera markerar fel platser i en fel ordning', () => {
  const m = { tecken: ['jag', 'kaffe', 'dricka', 'inte'] };
  const r = P.kontrollera(m, ['jag', 'dricka', 'kaffe', 'inte']);
  assert.equal(r.ratt, false);
  assert.deepEqual(r.platser, [true, false, false, true]);
  assert.deepEqual(r.fel, [1, 2]);
  const kort = P.kontrollera(m, ['jag']);
  assert.equal(kort.ratt, false);
  assert.deepEqual(kort.fel, [1, 2, 3]);
});

test('kontrollera jämför tecken som är objekt på värde', () => {
  const m = { tecken: [{ id: 'där', plats: 'fram-hoger' }, 'hund', { id: 'där', plats: 'fram-vanster' }] };
  assert.equal(P.kontrollera(m, [{ plats: 'fram-hoger', id: 'där' }, 'hund', { id: 'där', plats: 'fram-vanster' }]).ratt, true);
  const r = P.kontrollera(m, [{ id: 'där', plats: 'fram-vanster' }, 'hund', { id: 'där', plats: 'fram-hoger' }]);
  assert.deepEqual(r.fel, [0, 2]);
});
