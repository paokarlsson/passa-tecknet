// C1 och C2 (sprint 21): ögonbrynen i data och huvudets eget spår.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept, valideraAlla } = require('../motor/validera.js');
const recept = require('../data/tecken.json');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const NEUTRAL = { nick: 0, vrid: 0, luta: 0, fram: 0 };

test('C1: brynVid ger lyft mitt i ett tecken med [lyft] och neutralt före och efter', () => {
  const tl = Tecken.kompilera(bas({ bryn: ['lyft'] }));
  assert.ok(Tecken.brynVid(tl.bryn, (tl.slagStart + tl.slagSlut) / 2).lyft > 0);
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, 0), { lyft: 0, ihop: 0 });
  assert.deepStrictEqual(Tecken.brynVid(tl.bryn, tl.total), { lyft: 0, ihop: 0 });
});

test('C1: minst ett utkastrecept i data har ett bryn-fält och klarar valideringen', () => {
  const med = Object.keys(recept).filter((id) => recept[id].bryn);
  assert.ok(med.length >= 1);
  med.forEach((id) => assert.deepStrictEqual(valideraRecept(id, recept[id]), []));
  assert.deepStrictEqual(valideraAlla(recept), []);
});

test('C2: HUVUDLAGE och huvudVid exporteras, utan spår är huvudet neutralt', () => {
  for (const k of ['neutral', 'nick', 'skaka', 'luta-vanster', 'luta-hoger', 'fram', 'bak']) assert.ok(Tecken.HUVUDLAGE[k], k);
  assert.deepStrictEqual(Tecken.huvudVid(undefined, 1), NEUTRAL);
  const tl = Tecken.kompilera(bas({}));
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, (tl.slagStart + tl.slagSlut) / 2), NEUTRAL);
});

test('C2: nick ger nick-vinkel mitt i tecknet och är neutralt vid t=0 och efter slutet', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['nick'] }));
  const mitt = Tecken.huvudVid(tl.huvud, (tl.slagStart + tl.slagSlut) / 2);
  assert.ok(Math.abs(mitt.nick) > 0.1, JSON.stringify(mitt));
  assert.ok(mitt.nick <= 25 * Math.PI / 180);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, 0), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, tl.total), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, tl.total + 1), NEUTRAL);
});

test('C2: skaka växlar tecken på vrid under slaget', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['skaka'] }));
  let plus = false, minus = false;
  for (let t = tl.slagStart; t <= tl.slagSlut; t += 0.01) {
    const v = Tecken.huvudVid(tl.huvud, t).vrid;
    assert.ok(Number.isFinite(v));
    if (v > 0.1) plus = true;
    if (v < -0.1) minus = true;
  }
  assert.ok(plus && minus);
});

test('C2: forlopp med luta och fram ger lutning och framskjutning', () => {
  const tl = Tecken.kompilera(bas({ huvud: { forlopp: ['luta-hoger', 'fram'] } }));
  const d = (tl.slagSlut - tl.slagStart) / 2;
  assert.ok(Tecken.huvudVid(tl.huvud, tl.slagStart + d * 0.5).luta < -0.1);
  assert.ok(Tecken.huvudVid(tl.huvud, tl.slagStart + d * 1.6).fram > 0.01);
  assert.throws(() => Tecken.kompilera(bas({ huvud: ['snurra'] })), /huvudläge/);
});

test('C2: huvud ändrar inte händernas nycklar', () => {
  const utan = Tecken.kompilera(bas({})), med = Tecken.kompilera(bas({ huvud: ['skaka'] }));
  assert.deepStrictEqual(med.H, utan.H);
  assert.deepStrictEqual(med.V, utan.V);
  assert.deepStrictEqual(med.bryn, utan.bryn);
});

test('C2: validera ger fel för okända huvudlägen, tom lista och fel typ', () => {
  const r = (huvud) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [], huvud });
  assert.deepStrictEqual(valideraRecept('x', r(['nick'])), []);
  assert.deepStrictEqual(valideraRecept('x', r({ forlopp: ['luta-vanster', 'bak'] })), []);
  assert.ok(valideraRecept('x', r(['nicka'])).some((x) => x.includes("huvud[0]: okänt huvudläge 'nicka'") && x.includes('tillåtna')));
  assert.ok(valideraRecept('x', r([])).some((x) => x.includes('minst ett huvudläge')));
  assert.ok(valideraRecept('x', r('nick')).some((x) => x.startsWith('x: huvud: måste vara')));
  assert.ok(valideraRecept('x', r({ forlopp: 3 })).some((x) => x.includes('huvud.forlopp: måste vara en lista')));
});

// Testaren, sprint 21: gränser och kantfall.
test('C2: alla huvudlägen håller sig inom ca 25 grader och 4 cm och är ändliga', () => {
  const max = 25 * Math.PI / 180;
  for (const namn of Object.keys(Tecken.HUVUDLAGE)) {
    const tl = Tecken.kompilera(bas({ huvud: { forlopp: [namn, 'skaka', namn] } }));
    for (let t = 0; t <= tl.total + 0.2; t += 0.01) {
      const v = Tecken.huvudVid(tl.huvud, t);
      for (const k of ['nick', 'vrid', 'luta']) assert.ok(Number.isFinite(v[k]) && Math.abs(v[k]) <= max, `${namn} ${k}=${v[k]} vid ${t}`);
      assert.ok(Math.abs(v.fram) <= 0.04, `${namn} fram=${v.fram}`);
    }
  }
});

test('C2: nick rör sig bara nedåt, och validera avvisar null och icke-strängar', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['nick'] }));
  for (let t = 0; t <= tl.total; t += 0.01) assert.ok(Tecken.huvudVid(tl.huvud, t).nick >= 0);
  const r = (huvud) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', steg: [], huvud });
  assert.ok(valideraRecept('x', r(null)).some((x) => x.includes('huvud: måste vara')));
  assert.ok(valideraRecept('x', r([3])).some((x) => x.includes('okänt huvudläge')));
  assert.ok(valideraRecept('x', r({ forlopp: [] })).some((x) => x.includes('minst ett huvudläge')));
});
