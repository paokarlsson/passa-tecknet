'use strict';
// B16: ett recept kan ärva ett annat (arver: 'id').
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const RV = require('../motor/validera.js');
const { losUppArv, slaIhop } = require('../motor/arv.js');
const TeckenRecept = require('./hjalp/data.js').recept;

const kopia = (x) => JSON.parse(JSON.stringify(x));
// Fast grundrecept, så att testet inte ändras när ett riktigt tecken skrivs om.
const grund = {
  ord: 'ja', lex: '09027', mun: { segment: ['öppen'] }, munKalla: 'auto',
  form: 'flattum', rikt: 'upp', vrid: 'vänster', start: { lage: 'neutral' },
  steg: [{ typ: 'håll', tid: 0.1 }, { typ: 'form', till: 'A', tid: 0.2 }, { typ: 'håll', tid: 0.1 }],
};

test('ett ärvt recept blir grunden med ändringarna pålagda', () => {
  const nyaSteg = [{ typ: 'för', hall: 'fram', tid: 0.3 }];
  const recept = {
    ja: kopia(grund),
    barn: { arver: 'ja', ord: 'barn', form: 'flat', start: { lage: 'panna' }, steg: nyaSteg },
  };
  const { recept: ut, fel } = losUppArv(recept);
  assert.deepStrictEqual(fel, []);
  const forvantat = Object.assign(kopia(grund), { ord: 'barn', form: 'flat', start: { lage: 'panna' }, steg: nyaSteg });
  assert.deepStrictEqual(ut.barn, forvantat);
  assert.strictEqual(ut.barn.arver, undefined, 'färdiga recept saknar arver');
  assert.strictEqual(ut.ja, recept.ja, 'recept utan arv lämnas orörda');
  assert.deepStrictEqual(recept.ja, grund, 'grunden ändras inte');
});

test('objekt slås ihop fält för fält, listor ersätts och null tar bort', () => {
  const g = { form: 'A', rikt: 'upp', vrid: 'vänster', start: { lage: 'neutral', lyft: 0.1 }, steg: [{ typ: 'håll' }], tempo: 'lugn' };
  const r = slaIhop(g, { start: { lage: 'panna' }, steg: [{ typ: 'form', till: 'flat' }], tempo: null });
  assert.deepStrictEqual(r, { form: 'A', rikt: 'upp', vrid: 'vänster', start: { lage: 'panna', lyft: 0.1 }, steg: [{ typ: 'form', till: 'flat' }] });
});

test('arv i flera led', () => {
  const { recept: ut, fel } = losUppArv({ a: kopia(grund), b: { arver: 'a', form: 'flat' }, c: { arver: 'b', rikt: 'fram' } });
  assert.deepStrictEqual(fel, []);
  assert.deepStrictEqual(ut.c, Object.assign(kopia(grund), { form: 'flat', rikt: 'fram' }));
});

test('okänt grundrecept och cirkulärt arv ger fel och tas bort', () => {
  const { recept: ut, fel } = losUppArv({ a: kopia(grund), x: { arver: 'finns-ej' }, p: { arver: 'q' }, q: { arver: 'p' }, s: { arver: 's' } });
  assert.ok(fel.some((f) => /^x: arver: okänt grundrecept 'finns-ej'/.test(f)), fel.join('\n'));
  assert.ok(fel.some((f) => /cirkulärt arv/.test(f) && /^[pq]: /.test(f)), fel.join('\n'));
  assert.ok(fel.some((f) => /^s: arver: cirkulärt arv s -> s/.test(f)), fel.join('\n'));
  assert.deepStrictEqual(Object.keys(ut), ['a']);
});

test('valideringen godtar arver och validerar det färdiga receptet', () => {
  const recept = { ja: kopia(grund), barn: { arver: 'ja', ord: 'barn', form: 'flat' } };
  assert.deepStrictEqual(RV.valideraAlla(recept), []);
  const { giltiga, fel } = RV.delaUpp(recept);
  assert.deepStrictEqual(fel, []);
  assert.strictEqual(giltiga.barn.form, 'flat');
  assert.strictEqual(giltiga.barn.rikt, grund.rikt);
  assert.strictEqual(giltiga.barn.arver, undefined);
  // Fel i det som ärvaren ändrar fångas efter upplösningen.
  const trasig = RV.valideraAlla({ ja: kopia(grund), b: { arver: 'ja', form: 'finnsinte' } });
  assert.ok(trasig.some((f) => /^b: form: okänd handform/.test(f)), trasig.join('\n'));
});

test('valideringen avvisar okänt grundrecept och cirkulärt arv', () => {
  const recept = { ja: kopia(grund), x: { arver: 'saknas' }, p: { arver: 'q' }, q: { arver: 'p' } };
  const fel = RV.valideraAlla(recept);
  assert.ok(fel.some((f) => /^x: arver: okänt grundrecept 'saknas'/.test(f)), fel.join('\n'));
  assert.ok(fel.some((f) => /cirkulärt arv/.test(f)), fel.join('\n'));
  const d = RV.delaUpp(recept);
  assert.deepStrictEqual(Object.keys(d.giltiga), ['ja']);
  assert.ok(d.fel.some((f) => /okänt grundrecept/.test(f)));
  assert.ok(d.fel.some((f) => /cirkulärt arv/.test(f)));
  assert.ok(RV.valideraRecept('z', { arver: 'z' }).some((f) => /cirkulärt arv/.test(f)));
  assert.ok(RV.valideraRecept('z', { arver: 3 }).some((f) => /^z: arver: måste vara id/.test(f)));
});

test('laddaren ger färdiga recept utan arver', () => {
  for (const id of Object.keys(TeckenRecept)) assert.strictEqual(TeckenRecept[id].arver, undefined, id);
});
