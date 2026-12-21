// A11: synonymer per tecken som räknas som rätt.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
const S = require('../app/spel.js');
const R = require('../app/pluggriktning.js');

const bas = () => ({
  ord: 'bil', form: 'B', rikt: 'fram', vrid: 'ned',
  steg: [{ typ: 'håll' }],
});
const med = (synonymer) => Object.assign(bas(), { synonymer });
const fel = (r) => valideraRecept('x', r);

test('validera: recept utan synonymer och med giltiga synonymer är giltiga', () => {
  assert.deepStrictEqual(fel(bas()), []);
  assert.deepStrictEqual(fel(med([])), []);
  assert.deepStrictEqual(fel(med(['personbil', 'automobil'])), []);
});

test('validera: synonymer som inte är en lista med strängar ger fel', () => {
  assert.ok(fel(med('personbil')).some((f) => f.startsWith('x: synonymer:')));
  assert.ok(fel(med({ a: 1 })).some((f) => f.startsWith('x: synonymer:')));
  assert.ok(fel(med([1])).some((f) => f.startsWith('x: synonymer[0]:')));
  assert.ok(fel(med(['bra', null])).some((f) => f.startsWith('x: synonymer[1]:')));
  assert.ok(fel(med([''])).some((f) => f.startsWith('x: synonymer[0]:')));
});

test('validera: dubbletter och glosan själv ger fel, skiftläge oväsentligt', () => {
  assert.ok(fel(med(['bil'])).some((f) => f.includes('synonymer[0]') && f.includes('glosan')));
  assert.ok(fel(med(['Bil'])).some((f) => f.includes('glosan')));
  assert.ok(fel(med(['auto', 'auto'])).some((f) => f.includes('synonymer[1]') && f.includes('dubblett')));
  assert.ok(fel(med(['auto', 'Auto'])).some((f) => f.includes('dubblett')));
});

test('validera: ingen fil i data/kategorier har ogiltiga synonymer', () => {
  const dir = path.join(__dirname, '..', 'data', 'kategorier');
  if (!fs.existsSync(dir)) return;
  for (const fil of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, fil), 'utf8'));
    const poster = d && typeof d === 'object' && d.tecken && typeof d.tecken === 'object' ? d.tecken : d;
    for (const [id, r] of Object.entries(poster)) {
      if (r && typeof r === 'object' && r.synonymer !== undefined) {
        assert.deepStrictEqual(fel(r).filter((f) => f.includes('synonymer')), [], fil + ':' + id);
      }
    }
  }
});

// Fyra recept som delar ord eller synonym med 'bil' (a, b, c) plus några oskyldiga.
const lista = () => ({
  bil: { ord: 'bil', synonymer: ['Personbil'], form: 'B' },
  a: { ord: 'personbil', form: 'B' },
  b: { ord: 'auto', synonymer: ['PERSONBIL'], form: 'B' },
  c: { ord: 'BIL', form: 'B' },
  d: { ord: 'hus', form: 'B' },
  e: { ord: 'katt', synonymer: ['kisse'], form: 'B' },
  f: { ord: 'hund', form: 'B' },
  g: { ord: 'ko', form: 'B' },
});

test('valjAlternativ väljer aldrig ett felsvar som delar ord eller synonym med rätt svar', () => {
  const r = lista();
  for (let fro = 1; fro <= 60; fro++) {
    for (const grad of [0, 0.5, 1]) {
      const alt = S.valjAlternativ(r, 'bil', S.skapaSlump(fro), 4, null, grad);
      assert.strictEqual(alt.length, 4);
      assert.ok(alt.includes('bil'));
      for (const id of alt) assert.ok(!['a', 'b', 'c'].includes(id), id);
    }
  }
});

test('rangordnaFelsvar utesluter felsvar som delar ord eller synonym', () => {
  const ids = S.rangordnaFelsvar(lista(), 'bil', S.skapaSlump(1), null).map((x) => x.id).sort();
  assert.deepStrictEqual(ids, ['d', 'e', 'f', 'g']);
});

test('fyraAlternativ väljer aldrig ett felsvar som delar ord eller synonym med rätt svar', () => {
  const r = lista();
  const alla = Object.keys(r);
  for (let fro = 1; fro <= 60; fro++) {
    for (const rec of [r, undefined]) {
      const alt = R.fyraAlternativ('bil', alla, S.skapaSlump(fro), rec);
      if (rec) {
        assert.strictEqual(alt.length, 4);
        for (const id of alt) assert.ok(!['a', 'b', 'c'].includes(id), id);
      }
      assert.ok(alt.includes('bil'));
    }
  }
});

test('tecken utan synonymer påverkas inte: olika ord ger fyra alternativ som förut', () => {
  const r = { x: { ord: 'x' }, y: { ord: 'y' }, z: { ord: 'z' }, w: { ord: 'w' }, v: { ord: 'v' } };
  assert.strictEqual(S.valjAlternativ(r, 'x', S.skapaSlump(3)).length, 4);
  assert.strictEqual(R.fyraAlternativ('x', Object.keys(r), S.skapaSlump(3), r).length, 4);
});
