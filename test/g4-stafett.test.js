// G4: logiken för läget Stafett.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../app/stafett.js');

test('modulen exporterar skapa, nastaFas, svara och bytSpelare', () => {
  for (const f of ['skapa', 'nastaFas', 'svara', 'bytSpelare', 'tecknare', 'svarare']) {
    assert.equal(typeof S[f], 'function', f);
  }
  assert.deepEqual(S.FASER, ['visa', 'lagg-ner', 'svara', 'resultat']);
});

test('en hel runda med tre spelare: faser, turordning och poäng', () => {
  let t = S.skapa(['Ana', 'Bo', 'Cia'], 'hej');
  assert.deepEqual(t.poang, { Ana: 0, Bo: 0, Cia: 0 });
  assert.equal(t.runda, 1);

  // Tur 1: Ana tecknar för Bo, rätt svar.
  assert.equal(S.tecknare(t), 'Ana');
  assert.equal(S.svarare(t), 'Bo');
  const faser = [t.fas];
  t = S.nastaFas(t); faser.push(t.fas);
  t = S.nastaFas(t); faser.push(t.fas);
  t = S.svara(t, ' Hej '); faser.push(t.fas);
  assert.deepEqual(faser, ['visa', 'lagg-ner', 'svara', 'resultat']);
  assert.equal(t.ratt, true);
  assert.deepEqual(t.poang, { Ana: 1, Bo: 1, Cia: 0 });

  // Tur 2: Bo tecknar för Cia, fel svar.
  t = S.bytSpelare(t, 'tack');
  assert.equal(t.fas, 'visa');
  assert.equal(S.tecknare(t), 'Bo');
  assert.equal(S.svarare(t), 'Cia');
  t = S.nastaFas(S.nastaFas(t));
  t = S.svara(t, 'bil');
  assert.equal(t.fas, 'resultat');
  assert.equal(t.ratt, false);
  assert.deepEqual(t.poang, { Ana: 1, Bo: 1, Cia: 0 });

  // Tur 3: Cia tecknar för Ana (turordningen går runt), rätt svar som boolean.
  t = S.nastaFas(t); // från resultat byts spelare
  assert.equal(t.fas, 'visa');
  assert.equal(S.tecknare(t), 'Cia');
  assert.equal(S.svarare(t), 'Ana');
  t = S.nastaFas(S.nastaFas(t));
  t = S.svara(t, true);
  assert.deepEqual(t.poang, { Ana: 2, Bo: 1, Cia: 1 });

  // Tillbaka till Ana, ny runda.
  t = S.bytSpelare(t);
  assert.equal(S.tecknare(t), 'Ana');
  assert.equal(t.runda, 2);
  assert.equal(t.fas, 'visa');
});

test('fel fas kastar och tillståndet ändras inte', () => {
  const t = S.skapa(['A', 'B', 'C']);
  assert.throws(() => S.svara(t, true));
  const u = S.nastaFas(S.nastaFas(t));
  assert.throws(() => S.nastaFas(u));
  const v = S.svara(u, true);
  assert.equal(u.fas, 'svara');
  assert.deepEqual(u.poang, { A: 0, B: 0, C: 0 });
  assert.deepEqual(v.poang, { A: 1, B: 1, C: 0 });
  assert.equal(t.fas, 'visa');
});

test('skapa kräver minst två unika spelare', () => {
  assert.throws(() => S.skapa(['A']));
  assert.throws(() => S.skapa(['A', 'A']));
});
