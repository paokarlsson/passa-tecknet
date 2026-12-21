'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const VadSager = require('../app/vadsager.js');
const { meningar } = require(path.join(__dirname, '..', 'data', 'meningar.json'));

test('frågan har en mening, fyra unika alternativ och ett rätt', () => {
  for (let fro = 1; fro <= 200; fro++) {
    const f = VadSager.skapaFraga(meningar, fro);
    assert.ok(meningar.includes(f.mening));
    assert.equal(f.alternativ.length, 4);
    assert.equal(new Set(f.alternativ).size, 4);
    assert.equal(f.alternativ[f.ratt], f.mening.svenska);
    assert.equal(f.alternativ.filter(a => a === f.mening.svenska).length, 1);
  }
});

test('felaktiga alternativ kommer från andra meningar, aldrig från den rätta', () => {
  const lista = [
    { id: 'a', svenska: 'Ett.' }, { id: 'b', svenska: 'Ett.' }, { id: 'c', svenska: 'Två.' },
    { id: 'd', svenska: 'Tre.' }, { id: 'e', svenska: 'Fyra.' }, { id: 'f', svenska: 'Fem.' }
  ];
  for (let fro = 1; fro <= 100; fro++) {
    const f = VadSager.skapaFraga(lista, fro, { mening: 'a' });
    assert.equal(f.mening.id, 'a');
    assert.equal(new Set(f.alternativ).size, 4);
    f.alternativ.forEach((a, i) => {
      if (i === f.ratt) return;
      const kalla = lista.filter(m => m.svenska === a);
      assert.ok(kalla.length > 0 && kalla.every(m => m.id !== 'a' && m.svenska !== 'Ett.'));
    });
  }
  for (const m of meningar) {
    const f = VadSager.skapaFraga(meningar, 7, { mening: m.id });
    f.alternativ.forEach((a, i) => { if (i !== f.ratt) assert.notEqual(a, m.svenska); });
  }
});

test('samma frö ger samma fråga, slumpfunktion går att ange', () => {
  assert.deepEqual(VadSager.skapaFraga(meningar, 42), VadSager.skapaFraga(meningar, 42));
  const a = VadSager.skapaFraga(meningar, () => 0);
  const b = VadSager.skapaFraga(meningar, () => 0);
  assert.deepEqual(a, b);
  assert.equal(a.mening, meningar[0]);
  const olika = new Set();
  for (let fro = 1; fro <= 50; fro++) olika.add(VadSager.skapaFraga(meningar, fro).ratt);
  assert.ok(olika.size > 1, 'rätt svar hamnar på olika platser');
});

test('rättning med index och text', () => {
  const f = VadSager.skapaFraga(meningar, 3);
  assert.equal(VadSager.ratta(f, f.ratt), true);
  assert.equal(VadSager.ratta(f, (f.ratt + 1) % 4), false);
  assert.equal(VadSager.ratta(f, '  ' + f.mening.svenska.toUpperCase() + ' '), true);
  assert.equal(VadSager.ratta(f, f.alternativ[(f.ratt + 2) % 4]), false);
  assert.equal(VadSager.ratta(f, null), false);
});

test('för få meningar ger fel', () => {
  assert.throws(() => VadSager.skapaFraga([{ id: 'a', svenska: 'A' }, { id: 'b', svenska: 'B' }], 1));
  assert.throws(() => VadSager.skapaFraga([], 1));
  assert.throws(() => VadSager.skapaFraga(meningar, 1, { mening: 'finns-inte' }));
});
