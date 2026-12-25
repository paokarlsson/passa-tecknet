// L8: inställningar som sparas på mobilen (fart, vänsterhänt, tecknare, ljud).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const I = require('../app/installningar.js');
const Ljud = require('../app/ljud.js');

function minneslagring() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
}
const STANDARD = { fart: 1, vansterhant: false, tecknare: null, vibration: true, ljud: false };

test('exporterar las och spara', () => {
  assert.equal(typeof I.las, 'function');
  assert.equal(typeof I.spara, 'function');
});

test('tom lagring och ingen lagring ger standardvärden', () => {
  assert.deepEqual(I.las(minneslagring()), STANDARD);
  assert.deepEqual(I.las(null), STANDARD);
});

test('ett sparat val läses tillbaka', () => {
  const l = minneslagring();
  const ny = I.spara(l, { fart: 0.75, vansterhant: true, tecknare: 'anna' });
  assert.deepEqual(ny, { fart: 0.75, vansterhant: true, tecknare: 'anna', vibration: true, ljud: false });
  assert.deepEqual(I.las(l), ny);
  // En ändring behåller resten.
  I.spara(l, { fart: 1.5 });
  assert.deepEqual(I.las(l), { fart: 1.5, vansterhant: true, tecknare: 'anna', vibration: true, ljud: false });
  I.spara(l, { tecknare: null });
  assert.equal(I.las(l).tecknare, null);
});

test('egen nyckel; ljudnyckeln från ljud.js läses och behålls', () => {
  const l = minneslagring();
  assert.equal(I.LJUDNYCKEL, Ljud.NYCKEL);
  assert.notEqual(I.NYCKEL, Ljud.NYCKEL);
  l.setItem(Ljud.NYCKEL, 'pa');
  assert.equal(I.las(l).ljud, true);
  I.spara(l, { fart: 0.5 });
  assert.equal(l.m.get(Ljud.NYCKEL), 'pa');
  assert.ok(l.m.has(I.NYCKEL));
  I.spara(l, { ljud: false });
  assert.equal(l.m.get(Ljud.NYCKEL), 'av');
  assert.equal(Ljud.skapaLjud({ lagring: l }).paSlaget(), false);
});

test('trasig JSON ger standard', () => {
  for (const text of ['{trasig', 'null', '[]', '42', '"text"']) {
    const l = minneslagring();
    l.setItem(I.NYCKEL, text);
    assert.deepEqual(I.las(l), STANDARD, text);
  }
});

test('felaktiga värden ger standard per fält', () => {
  const l = minneslagring();
  l.setItem(I.NYCKEL, JSON.stringify({ fart: 3, vansterhant: 'ja', tecknare: 5 }));
  assert.deepEqual(I.las(l), STANDARD);
  l.setItem(I.NYCKEL, JSON.stringify({ fart: 0.4, vansterhant: true, tecknare: '' }));
  assert.deepEqual(I.las(l), { ...STANDARD, vansterhant: true });
  // Felaktig ändring skriver inte över ett giltigt val.
  const l2 = minneslagring();
  I.spara(l2, { fart: 1.25 });
  I.spara(l2, { fart: 'snabb', vansterhant: 1 });
  assert.deepEqual(I.las(l2), { ...STANDARD, fart: 1.25 });
});

test('lagring som kastar fel kraschar inte', () => {
  const kastar = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); },
  };
  assert.deepEqual(I.las(kastar), STANDARD);
  let ny;
  assert.doesNotThrow(() => { ny = I.spara(kastar, { fart: 0.5, vansterhant: true, ljud: true }); });
  assert.deepEqual(ny, { fart: 0.5, vansterhant: true, tecknare: null, vibration: true, ljud: true });
});

// Handen växlar i spelet i stället för att väljas.
const S = require('../app/spel.js');
const recept = Object.fromEntries('abcdef'.split('').map((k, i) => [k, { ord: k.toUpperCase(), form: 'f' + i }]));
function handerPerSpelare(antal, rundor, mellan = (s) => s) {
  let spel = S.nyttSpel({ recept, slump: S.skapaSlump(1), rundor, spelare: Array.from({ length: antal }, (_, i) => 'S' + i), bomb: false, statistikLagring: null });
  const ut = Array.from({ length: antal }, () => '');
  while (S.nastaFraga(spel)) {
    ut[spel.fraga.spelare] += S.vansterhantFraga(spel) ? 'V' : 'H';
    S.svara(spel, spel.fraga.tecken);
    spel = mellan(spel);
  }
  return ut;
}

test('tecknaren växlar hand för varje spelare, oavsett antal spelare', () => {
  assert.deepEqual(handerPerSpelare(1, 4), ['HVHV']);
  assert.deepEqual(handerPerSpelare(2, 4), ['HVHV', 'VHVH']);
  assert.deepEqual(handerPerSpelare(3, 4), ['HVHV', 'VHVH', 'HVHV']);
});

test('växlingen fortsätter när en sparad match läses in', () => {
  const omlast = (spel) => S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept, slump: S.skapaSlump(2) });
  assert.deepEqual(handerPerSpelare(2, 4, omlast), ['HVHV', 'VHVH']);
});

test('vansterhantFraga utan fråga ger högerhänt', () => {
  assert.equal(S.vansterhantFraga(null), false);
  assert.equal(S.vansterhantFraga({ fraga: null, spelare: [] }), false);
});
