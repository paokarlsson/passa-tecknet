'use strict';
// N1: spelet räknar rätt och fel per tecken via Statistik.registrera.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Statistik = require('../app/statistik.js');
const PassaSpel = require('../app/spel.js');

const recept = { A: {}, B: {}, C: {}, D: {}, E: {} };

function minneslagring() {
  const data = {};
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

function nytt(lagring) {
  return PassaSpel.nyttSpel({ recept, slump: PassaSpel.skapaSlump(7), rundor: 5, spelare: ['Ada'], bomb: false, statistikLagring: lagring });
}

test('två svar räknas upp i statistiken med tecknets id och rätt/fel', () => {
  const lagring = minneslagring();
  const spel = nytt(lagring);

  const f1 = PassaSpel.nastaFraga(spel);
  const r1 = PassaSpel.svara(spel, f1.tecken);
  assert.equal(r1.ratt, true);

  const f2 = PassaSpel.nastaFraga(spel);
  const fel = f2.alternativ.find((id) => id !== f2.tecken);
  const r2 = PassaSpel.svara(spel, fel);
  assert.equal(r2.ratt, false);

  const stat = Statistik.las(lagring);
  if (f1.tecken === f2.tecken) {
    assert.deepEqual(stat[f1.tecken], { ratt: 1, totalt: 2 });
  } else {
    assert.deepEqual(stat[f1.tecken], { ratt: 1, totalt: 1 });
    assert.deepEqual(stat[f2.tecken], { ratt: 0, totalt: 1 });
  }
  const summa = Object.values(stat).reduce((s, p) => s + p.totalt, 0);
  assert.equal(summa, 2);
});

test('ett andra svar på samma fråga räknas inte', () => {
  const lagring = minneslagring();
  const spel = nytt(lagring);
  const f = PassaSpel.nastaFraga(spel);
  PassaSpel.svara(spel, f.tecken);
  assert.equal(PassaSpel.svara(spel, f.tecken), null);
  assert.deepEqual(Statistik.las(lagring)[f.tecken], { ratt: 1, totalt: 1 });
});

test('svar i en udda-runda räknas inte, en vanlig fråga räknas', () => {
  const lagring = minneslagring();
  const spel = nytt(lagring);

  // Udda-runda som gorUdda i index.html: f.udda sätts och f.tecken är det udda tecknet.
  const f1 = PassaSpel.nastaFraga(spel);
  f1.udda = { egenskap: 'handform', varde: 'x', uddaVarde: 'y' };
  const fel = f1.alternativ.find((id) => id !== f1.tecken);
  assert.equal(PassaSpel.svara(spel, fel).ratt, false);
  assert.deepEqual(Statistik.las(lagring), {});

  const f2 = PassaSpel.nastaFraga(spel);
  assert.ok(!f2.udda, 'nästa fråga är vanlig');
  assert.equal(PassaSpel.svara(spel, f2.tecken).ratt, true);

  const stat = Statistik.las(lagring);
  assert.deepEqual(Object.keys(stat), [f2.tecken]);
  assert.deepEqual(stat[f2.tecken], { ratt: 1, totalt: 1 });
});

test('spelet fungerar utan lagring och när lagringen kastar fel', () => {
  const utan = nytt(null);
  const f = PassaSpel.nastaFraga(utan);
  assert.equal(PassaSpel.svara(utan, f.tecken).ratt, true);

  const trasig = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  const spel = nytt(trasig);
  const g = PassaSpel.nastaFraga(spel);
  assert.equal(PassaSpel.svara(spel, g.tecken).ratt, true);
});

test('spel.js anropar Statistik.registrera med tecknets id och ratt', () => {
  const kod = fs.readFileSync(path.join(__dirname, '../app/spel.js'), 'utf8');
  assert.match(kod, /registrera\(spel\.statistikLagring, f\.tecken, ratt\)/);
});

test('index.html laddar statistik.js före spel.js', () => {
  const html = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');
  const s = html.indexOf('<script src="./statistik.js"></script>');
  const p = html.indexOf('<script src="./spel.js"></script>');
  assert.ok(s >= 0, 'statistik.js laddas');
  assert.ok(p >= 0, 'spel.js laddas');
  assert.ok(s < p, 'statistik.js före spel.js');
});
