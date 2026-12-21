// A11: munbild som utkast för recept som saknade mun.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const lasJson = (...d) => JSON.parse(fs.readFileSync(path.join(rot, ...d), 'utf8'));
const recept = lasJson('data', 'tecken.json');
const Munbild = require('../motor/munbild.js');
const BaraMunnen = require('../app/baramunnen.js');
const Validera = require('../motor/validera.js');

const medOrd = Object.entries(recept).filter(([, r]) => typeof r.ord === 'string' && r.ord.trim() !== '');

test('varje recept med ord har mun, och de genererade har munKalla auto', () => {
  assert.ok(medOrd.length > 100);
  for (const [id, r] of medOrd) {
    assert.ok(r.mun && Array.isArray(r.mun.segment) && r.mun.segment.length >= 1, id + ': saknar mun');
  }
  const auto = medOrd.filter(([, r]) => r.munKalla === 'auto');
  assert.ok(auto.length > 0);
  for (const [id, r] of auto) {
    assert.deepEqual(r.mun, Munbild.franOrd(r.ord), id + ': mun stämmer inte med franOrd');
  }
  for (const [id, r] of Object.entries(recept)) {
    if (r.munKalla !== undefined) assert.equal(r.munKalla, 'auto', id);
  }
});

// De recept som hade handgjord mun innan skriptet kördes, med munnen som den var.
const HANDGJORDA = {
  hej: { segment: ['halvöppen'], start: -0.2, langd: 0.3 },
  tack: { segment: [{ form: 'öppen', vikt: 1.2 }, { form: 'glipa', vikt: 1 }], start: 0, langd: 0.6 },
  bil: { segment: ['bilabial', { form: 'utdragen', styrka: 0.7, vikt: 1.2 }, { form: 'glipa', vikt: 0.8 }], start: -0.08, langd: 0.62 },
  äta: { segment: [{ form: 'öppen', vikt: 0.8 }, { form: 'glipa', vikt: 1.6 }], start: -0.22, langd: 0.62 },
  dricka: { segment: [{ form: 'utdragen', vikt: 1 }, { form: 'öppen', vikt: 1.1 }], start: -0.1, langd: 1.05 },
  kaffe: { segment: ['öppen', { form: 'labiodental', vikt: 0.9 }, { form: 'glipa', vikt: 0.8 }], start: -0.1, langd: 0.75 },
};

test('recept som hade mun innan är oförändrade och utan munKalla', () => {
  for (const [id, mun] of Object.entries(HANDGJORDA)) {
    assert.deepEqual(recept[id].mun, mun, id + ': munnen är ändrad');
    assert.equal(recept[id].munKalla, undefined, id + ': ska inte ha munKalla');
  }
  // Alla recept utan munKalla är handgjorda.
  const utanKalla = Object.keys(recept).filter((id) => recept[id].munKalla === undefined).sort();
  assert.deepEqual(utanKalla, Object.keys(HANDGJORDA).sort());
});

test('BaraMunnen.garAttSpela(recept) är true', () => {
  assert.equal(BaraMunnen.garAttSpela(recept), true);
  assert.equal(BaraMunnen.medMun(recept).length, medOrd.length + Object.values(recept).filter((r) => r.mun && !(typeof r.ord === 'string' && r.ord.trim())).length);
});

test('data/kategorier/ stämmer med tecken.json', () => {
  const sammanslagen = {};
  const filer = fs.readdirSync(path.join(rot, 'data', 'kategorier')).filter((f) => f.endsWith('.json'));
  assert.ok(filer.length > 0);
  for (const f of filer) {
    for (const [id, r] of Object.entries(lasJson('data', 'kategorier', f))) {
      assert.ok(!(id in sammanslagen), id + ' finns i två kategorifiler');
      sammanslagen[id] = r;
    }
  }
  assert.deepEqual(Object.keys(sammanslagen).sort(), Object.keys(recept).sort());
  for (const id of Object.keys(recept)) assert.deepEqual(sammanslagen[id], recept[id], id);
});

test('validatorn godtar munKalla', () => {
  assert.ok(Validera.RECEPTFALT.includes('munKalla'));
});

test('munbild-fyll är idempotent och rör inte recept med mun', async () => {
  const { fyllMun, fyllAlla } = await import('../verktyg/munbild-fyll.mjs');
  assert.deepEqual(fyllAlla(recept), recept);
  const med = { ord: 'x', mun: { segment: ['öppen'] } };
  assert.equal(fyllMun(med), med);
  const utan = fyllMun({ ord: 'fika', lex: '1' });
  assert.deepEqual(utan.mun, Munbild.franOrd('fika'));
  assert.equal(utan.munKalla, 'auto');
  const utanOrd = { lex: '1' };
  assert.equal(fyllMun(utanOrd), utanOrd);
});
