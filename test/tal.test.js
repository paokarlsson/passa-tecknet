// B12 (sprint 63, AI-delen): tal byggs ihop av delar. Uppdelningen är teamets ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { talTillDelar, delarSomSaknas } = require('../motor/tal.js');

test('talTillDelar: 0–20 har egen glosa', () => {
  assert.deepEqual(talTillDelar(0), ['0']);
  assert.deepEqual(talTillDelar(7), ['7']);
  assert.deepEqual(talTillDelar(13), ['13']);
  assert.deepEqual(talTillDelar(20), ['20']);
  for (let n = 0; n <= 20; n++) assert.deepEqual(talTillDelar(n), [String(n)]);
});

test('talTillDelar: tiotal och ental', () => {
  assert.deepEqual(talTillDelar(21), ['20', '1']);
  assert.deepEqual(talTillDelar(29), ['20', '9']);
  assert.deepEqual(talTillDelar(30), ['30']);
  assert.deepEqual(talTillDelar(45), ['40', '5']);
  assert.deepEqual(talTillDelar(90), ['90']);
  assert.deepEqual(talTillDelar(99), ['90', '9']);
});

test('talTillDelar: hundra och tusen med multiplikator, rest 0 hoppas över', () => {
  assert.deepEqual(talTillDelar(100), ['1', 'hundra']);
  assert.deepEqual(talTillDelar(305), ['3', 'hundra', '5']);
  assert.deepEqual(talTillDelar(1000), ['1', 'tusen']);
  assert.deepEqual(talTillDelar(2024), ['2', 'tusen', '20', '4']);
  assert.deepEqual(talTillDelar(1100), ['1', 'tusen', '1', 'hundra']);
  assert.deepEqual(talTillDelar(9999), ['9', 'tusen', '9', 'hundra', '90', '9']);
});

test('talTillDelar: alla tal 0–9999 ger icke-tomma listor med kända glosor', () => {
  const kanda = new Set(['hundra', 'tusen']);
  for (let n = 0; n <= 20; n++) kanda.add(String(n));
  for (let n = 30; n <= 90; n += 10) kanda.add(String(n));
  for (let n = 0; n <= 9999; n++) {
    const d = talTillDelar(n);
    assert.ok(d.length > 0);
    for (const g of d) assert.ok(kanda.has(g), `${n}: okänd glosa ${g}`);
  }
});

test('talTillDelar: felfall kastar RangeError', () => {
  assert.throws(() => talTillDelar(-1), RangeError);
  assert.throws(() => talTillDelar(10000), RangeError);
  assert.throws(() => talTillDelar(2.5), RangeError);
  assert.throws(() => talTillDelar(NaN), RangeError);
  assert.throws(() => talTillDelar('5'), RangeError);
});

test('delarSomSaknas: unika glosor utan recept, i ordning', () => {
  const delar = talTillDelar(2024);
  assert.deepEqual(delarSomSaknas(delar, new Set(['2', 'tusen'])), ['20', '4']);
  assert.deepEqual(delarSomSaknas(delar, { '20': {}, '4': {} }), ['2', 'tusen']);
  assert.deepEqual(delarSomSaknas(delar, new Set(delar)), []);
  assert.deepEqual(delarSomSaknas(['9', 'tusen', '9', 'hundra'], new Set()), ['9', 'tusen', 'hundra']);
  assert.deepEqual(delarSomSaknas(['5'], null), ['5']);
  assert.deepEqual(delarSomSaknas(['5', '7'], ['7']), ['5']);
  // Ärvda egenskaper räknas inte som recept.
  assert.deepEqual(delarSomSaknas(['toString'], {}), ['toString']);
  assert.throws(() => delarSomSaknas('2024', new Set()), TypeError);
});
