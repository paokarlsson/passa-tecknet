'use strict';
// Smart läge i Pluggkort: alla ord, från vanliga och lätta till ovanliga och svåra.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../app/plugg.js');
const Sm = require('../app/smart.js');
const recept = require('../data/tecken.json');
const omfang = require('../data/omfang.json');
const { zipf } = require('../data/ordfrekvens.json');

const NU = 1_000_000;
const tecken = P.teckenMedNiva(recept, omfang);
const hamta = async (url) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', url.replace('../data/', '')), 'utf8'));

test('varje tecken har ett tal för hur vanligt ordet är', () => {
  const saknas = Object.keys(recept).filter((id) => !Number.isFinite(zipf[id]));
  assert.deepStrictEqual(saknas, [], 'kör python3 verktyg/ordfrekvens.py');
});

test('svarighet: två händer, handform och rörelse gör tecknet svårare', () => {
  const hall = { typ: 'håll' }, for1 = { typ: 'för' };
  assert.strictEqual(Sm.svarighet({ form: 'pek', steg: [hall, for1, hall] }), 0);
  assert.strictEqual(Sm.svarighet({ form: 'klo', steg: [for1] }), 1, 'ovanlig handform');
  assert.strictEqual(Sm.svarighet({ form: 'flat', hander: 'båda', steg: [for1] }), 1, 'två händer');
  assert.strictEqual(Sm.svarighet({ form: 'flat', V: { form: 'pek', steg: [] }, steg: [for1] }), 2, 'olika händer');
  assert.strictEqual(Sm.svarighet({ form: 'flat', steg: [{ typ: 'för', form: 'pek' }] }), 1, 'handen byter form');
  assert.strictEqual(Sm.svarighet({ form: 'flat', steg: [{ typ: 'upprepa', steg: [for1, for1] }] }), 1, 'flera rörelser');
  assert.strictEqual(Sm.svarighet({ form: 'flat', steg: [{ typ: 'cirkel' }] }), 1, 'cirkel');
  for (const [id, r] of Object.entries(recept)) assert.ok(Sm.svarighet(r) <= Sm.MAX_SVARIGHET, id);
});

test('smartOrdning: vanligt före ovanligt, och lätt före svårt när orden är lika vanliga', () => {
  const r = { a: { form: 'flat' }, b: { form: 'klo' }, c: { form: 'flat' }, d: { form: 'flat' } };
  const lista = ['d', 'c', 'b', 'a'].map((id) => ({ id }));
  assert.deepStrictEqual(Sm.smartOrdning(lista, r, { a: 7, b: 7, c: 3 }).map((t) => t.id), ['a', 'b', 'd', 'c']);
  assert.deepStrictEqual(lista.map((t) => t.id), ['d', 'c', 'b', 'a'], 'listan ändras inte på plats');
  assert.strictEqual(Sm.smartOrdning(lista, r, null).at(-1).id, 'b', 'utan frekvenser gäller lätt till svår');
});

test('alla ord är med, och början är vanligare och lättare än slutet', () => {
  const ut = Sm.smartOrdning(tecken, recept, zipf).map((t) => t.id);
  assert.strictEqual(new Set(ut).size, Object.keys(recept).length);
  const snitt = (l, f) => l.reduce((n, id) => n + f(id), 0) / l.length;
  assert.ok(snitt(ut.slice(0, 40), (id) => zipf[id]) > snitt(ut.slice(-40), (id) => zipf[id]) + 1);
  assert.ok(snitt(ut.slice(0, 40), (id) => Sm.svarighet(recept[id])) < snitt(ut.slice(-40), (id) => Sm.svarighet(recept[id])));
  assert.ok(ut.indexOf('får') > 100, 'djuret får räknas inte som verbet');
});

test('nya kort kommer i smart ordning, efter korten att repetera', () => {
  const ordnade = Sm.smartOrdning(tecken, recept, zipf);
  const sist = ordnade.at(-1).id;
  const kort = P.kortForTecken(ordnade, [{ id: sist, lada: 3, nasta: NU - 1 }], NU);
  const ko = P.omgang(kort, NU, P.amnen(tecken, omfang).map((a) => a.id));
  assert.deepStrictEqual(ko.map((k) => k.id), [sist, ...ordnade.slice(0, 19).map((t) => t.id)]);
});

test('valet sparas, och utan det ser sparade data ut som förut', () => {
  assert.strictEqual(P.sparatTillText({ valda: ['a'], lador: [], smart: false }), '{"valda":["a"],"lador":[]}');
  const s = P.tolkaSparat(P.sparatTillText({ valda: ['a'], lador: [], smart: true }));
  assert.deepStrictEqual(s, { valda: ['a'], lador: [], smart: true });
});

test('starta hämtar alla ämnen och frekvenserna i smart läge, annars bara de valda', async () => {
  const av = await P.starta({ hamta, text: JSON.stringify({ valda: ['djur'], lador: [] }) });
  assert.strictEqual(av.frekvens, null);
  assert.ok(!av.laddad('familj'));
  const pa = await P.starta({ hamta, text: JSON.stringify({ valda: ['djur'], lador: [], smart: true }) });
  assert.deepStrictEqual(pa.frekvens, zipf);
  assert.ok(pa.kategorier.every((k) => pa.laddad(k)));
  assert.deepStrictEqual([...pa.valda], ['djur'], 'de valda ämnena finns kvar');
  const utan = await P.starta({ hamta: (u) => (u.includes('ordfrekvens') ? Promise.reject(new Error('offline')) : hamta(u)), text: '{"smart":true}' });
  assert.strictEqual(utan.frekvens, null, 'utan filen startar sidan ändå');
});
