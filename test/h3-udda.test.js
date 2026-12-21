'use strict';
// H3: sorten Udda fågeln (app/sorter.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Sorter = require('../app/sorter.js');
const S = require('../app/spel.js');

const RECEPT = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tecken.json'), 'utf8'));

test('uddaFageln exporteras', () => {
  assert.equal(typeof Sorter.uddaFageln, 'function');
  assert.equal(Sorter.RUNDSORTER.udda.namn, 'Udda fågeln');
  assert.equal(Sorter.RUNDSORTER.udda.valj, Sorter.uddaFageln);
});

test('tre av fyra delar handform och det udda tecknet avviker', () => {
  for (let fro = 1; fro <= 30; fro++) {
    const v = Sorter.uddaFageln(RECEPT, S.skapaSlump(fro));
    assert.ok(v, 'tecken.json ska räcka till en runda');
    assert.equal(v.egenskap, 'handform');
    assert.equal(v.tecken.length, 4);
    assert.equal(new Set(v.tecken).size, 4);
    assert.equal(v.tecken[v.uddaIndex], v.udda);
    const former = v.tecken.map((id) => RECEPT[id].form);
    const lika = v.tecken.filter((id) => id !== v.udda);
    assert.equal(lika.length, 3);
    for (const id of lika) assert.equal(RECEPT[id].form, v.varde);
    assert.notEqual(RECEPT[v.udda].form, v.varde);
    assert.equal(former.filter((f) => f === v.varde).length, 3);
  }
});

test('samma slump ger samma val', () => {
  for (let fro = 1; fro <= 10; fro++) {
    assert.deepEqual(Sorter.uddaFageln(RECEPT, S.skapaSlump(fro)), Sorter.uddaFageln(RECEPT, S.skapaSlump(fro)));
  }
  const olika = new Set();
  for (let fro = 1; fro <= 20; fro++) olika.add(Sorter.uddaFageln(RECEPT, S.skapaSlump(fro)).tecken.join());
  assert.ok(olika.size > 1, 'olika frön ska kunna ge olika val');
});

test('för få tecken ger null', () => {
  assert.equal(Sorter.uddaFageln({}, S.skapaSlump(1)), null);
  assert.equal(Sorter.uddaFageln(null, S.skapaSlump(1)), null);
  const tre = { a: { form: 'flat' }, b: { form: 'flat' }, c: { form: 'knuten' } };
  assert.equal(Sorter.uddaFageln(tre, S.skapaSlump(1)), null);
  const allaLika = { a: { form: 'flat' }, b: { form: 'flat' }, c: { form: 'flat' }, d: { form: 'flat' } };
  assert.equal(Sorter.uddaFageln(allaLika, S.skapaSlump(1)), null);
});

test('faller tillbaka på läge när handformen inte räcker', () => {
  const r = {
    a: { form: 'flat', start: { lage: 'neutral' } },
    b: { form: 'knuten', start: { lage: 'neutral' } },
    c: { form: 'T', start: { lage: 'neutral' } },
    d: { form: 'flat', start: { kontakt: 'pannsida' } },
  };
  const v = Sorter.uddaFageln(r, S.skapaSlump(3));
  assert.equal(v.egenskap, 'läge');
  assert.equal(v.udda, 'd');
  assert.equal(v.varde, 'neutral');
});
