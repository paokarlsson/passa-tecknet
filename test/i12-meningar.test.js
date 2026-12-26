'use strict';
// I12: läget Meningar (app/meningar.js) och tecknarnas presentationer (data/berattelser.json).
const test = require('node:test');
const assert = require('node:assert');
const M = require('../app/meningar.js');
const Mening = require('./hjalp/mening.js');
const { NAMN } = require('../motor/personer.js');
const recept = require('../data/tecken.json');
const { meningar } = require('../data/meningar.json');
const { personer } = require('../data/berattelser.json');

/** En fast slumpföljd, så att testet ger samma pass varje gång. */
function froslump(fro = 7) {
  let s = fro;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const minne = () => { const d = {}; return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = v; } }; };

test('I12: varje längd räcker till ett helt pass och ger rätt antal tecken', () => {
  for (const l of M.LANGDER) {
    const pass = M.skapaPass(meningar, { langd: l.id }, froslump());
    assert.strictEqual(pass.length, M.ANTAL, l.id);
    assert.strictEqual(new Set(pass.map((m) => m.id)).size, M.ANTAL, l.id + ': ingen mening två gånger');
    assert.ok(pass.every((m) => m.tecken.length >= l.min && m.tecken.length <= l.max), l.id);
  }
});

test('I12: passet börjar kort, tar det man kan först och det man nyss läst sist', () => {
  const m = (id, ...tecken) => ({ id, tecken });
  const alla = [m('a', 'hej', 'du', 'jag'), m('b', 'hej', 'du'), m('c', 'katt', 'hund'), m('d', 'jag', 'du')];
  const val = { antal: 2, kan: new Set(['hej', 'du', 'jag']) };
  assert.deepStrictEqual(M.skapaPass(alla, { ...val, senaste: ['d'] }, froslump()).map((x) => x.id), ['b', 'a']);
  // Allt är nyss läst: det som lästes för längst sedan kommer tillbaka först.
  assert.deepStrictEqual(M.skapaPass(alla, { antal: 1, senaste: ['a', 'b', 'c', 'd'] }, froslump()).map((x) => x.id), ['d']);
});

test('I12: varje tecken i varje mening får fyra olika ord med det rätta bland dem', () => {
  for (const mening of meningar) {
    for (const r of M.nyRunda(mening, recept, NAMN, froslump()).rutor) {
      assert.strictEqual(r.alternativ.length, 4, mening.id);
      assert.strictEqual(new Set(r.alternativ.map((a) => a.ord)).size, 4, `${mening.id}: ${r.alternativ.map((a) => a.ord)}`);
      assert.ok(r.alternativ.some((a) => a.id === r.id && a.ord === r.ord), mening.id);
    }
  }
});

test('I12: svaren rättas ett tecken i taget och resultatet samlar missade tecken men inte namn', () => {
  const runda = M.nyRunda({ id: 'x', tecken: ['jag', 'namn', { bokstavera: 'OLA' }] }, recept, NAMN, froslump());
  assert.strictEqual(runda.rutor[2].ord, 'Ola');
  assert.deepStrictEqual([M.svara(runda, 'jag')].map((s) => [s.ratt, s.klar]), [[true, false]]);
  assert.strictEqual(M.svara(runda, 'jag').ratt, false);
  assert.deepStrictEqual([M.svara(runda, 'ALMA')].map((s) => [s.ratt, s.klar]), [[false, true]]);
  assert.strictEqual(M.svara(runda, 'jag'), null);
  const r = M.resultat([runda]);
  assert.deepStrictEqual([r.meningar, r.heltRatt, r.tecken, r.ratt], [1, 0, 3, 1]);
  assert.deepStrictEqual(r.missade.map((x) => x.id), ['namn']);
});

test('I12: delVid och klipp följer tecknen i tidslinjen', () => {
  const tl = { total: 4, overgang: 0.2, delar: [
    { start: 0.3, slagStart: 0.4, slagSlut: 1 }, { start: 1.3, slagStart: 1.5, slagSlut: 2 }, { start: 2.3, slagStart: 2.5, slagSlut: 3 }] };
  assert.deepStrictEqual([0, 0.5, 1.2, 1.3, 2.9, 3.9].map((t) => M.delVid(tl.delar, t)), [-1, 0, 0, 1, 2, -1]);
  const k = tl.delar.map((_, i) => M.klipp(tl, i));
  assert.strictEqual(k[0].fran, 0);
  assert.strictEqual(k[2].till, 4);
  k.forEach((x, i) => assert.ok(x.fran <= tl.delar[i].slagStart && x.till >= tl.delar[i].slagSlut, 'hela tecknet ryms'));
});

test('I12: valet sparas, och trasig eller spärrad lagring stoppar inte läget', () => {
  const l = minne();
  M.spara(l, { langd: 'kort', last: 'a' });
  M.spara(l, { last: 'b' });
  M.spara(l, { last: 'a' });
  assert.deepStrictEqual(M.las(l), { langd: 'kort', senaste: ['a', 'b'] });
  l.setItem(M.NYCKEL, '{trasig');
  assert.deepStrictEqual(M.las(l), { langd: 'blandat', senaste: [] });
  const sparrad = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  assert.strictEqual(M.spara(sparrad, { langd: 'lang' }).langd, 'lang');
});

test('K8: varje tecknare presenterar sig: namnet först, var hen bor och sist en fråga till dig', () => {
  assert.deepStrictEqual(Object.keys(personer).sort(), [...NAMN].sort());
  for (const namn of NAMN) {
    const alla = personer[namn];
    assert.ok(alla.length >= 5 && alla.length <= 6, namn);
    assert.strictEqual(alla[0].svenska, `Hej, jag heter ${namn}.`);
    assert.ok(alla[0].tecken.some((t) => t.bokstavera === namn.toUpperCase()), namn + ' bokstaverar sitt namn');
    assert.match(alla[1].svenska, /^Jag bor (i|på) /);
    assert.strictEqual(alla[alla.length - 1].svenska, 'Vad heter du?');
    for (const m of alla) assert.ok(m.tecken.length <= 4, `${m.id}: högst fyra tecken`);
  }
});

test('K8: presentationerna följer meningsformatet', () => {
  const alla = Object.values(personer).flat();
  assert.strictEqual(new Set(alla.map((m) => m.id)).size, alla.length, 'unika id');
  assert.deepStrictEqual(Mening.valideraAlla({ meningar: alla.map((m) => ({ ...m, niva: 1 })) }), []);
});
