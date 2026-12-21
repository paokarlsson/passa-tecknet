// D7: rollbyte i meningsformatet (motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Tecken = require('../motor/engine.js');
const T = Tecken;
const Mening = require('./hjalp/mening.js');
const data = require('../data/meningar.json');

const mening = (plats, extra) => Object.assign({
  id: 'r', svenska: 'Mamma där säger: jag är trött.',
  tecken: ['mamma', { id: 'där', stall: 'mamma', plats }, 'jag', 'trött'],
  rollbyte: [{ plats, fran: 2, till: 3 }],
}, extra);
const mitt = (tl, i) => (tl.delar[i].slagStart + tl.delar[i].slagSlut) / 2;
const nara = (a, b) => Math.abs(a - b) < 1e-9;

for (const [plats, tecken] of [['vanster', 1], ['fram-vanster', 1], ['hoger', -1], ['fram-hoger', -1]]) {
  test(`D7: under rollbyte mot ${plats} är kropp och blick vridna åt platsens sida, efteråt tillbaka`, () => {
    const tl = Mening.tidslinje(mening(plats));
    const lage = Mening.rollLage(plats);
    assert.equal(Math.sign(lage.kropp.vrid), tecken);
    assert.equal(Math.sign(lage.blick.x), tecken);
    // Före spannet: neutralt.
    assert.ok(nara(T.kroppVid(tl, mitt(tl, 0)).vrid, 0));
    assert.ok(nara(T.blickVid(tl.blick, mitt(tl, 0)).x, 0));
    // Under spannet, i båda tecknen.
    for (const i of [2, 3]) {
      const k = T.kroppVid(tl, mitt(tl, i)), b = T.blickVid(tl.blick, mitt(tl, i));
      assert.ok(nara(k.vrid, lage.kropp.vrid) && Math.sign(k.vrid) === tecken, `vrid ${k.vrid} i tecken ${i}`);
      assert.ok(nara(b.x, lage.blick.x) && Math.sign(b.x) === tecken, `blick ${b.x} i tecken ${i}`);
    }
    // Efter spannet (efter intoningen): tillbaka.
    const efter = tl.rollbyte[0].b + Mening.RAMP + 0.01;
    assert.ok(efter <= tl.total);
    assert.ok(nara(T.kroppVid(tl, efter).vrid, 0));
    assert.ok(nara(T.blickVid(tl.blick, efter).x, 0));
    assert.ok(nara(T.kroppVid(tl, tl.total).vrid, 0));
    // Axeln följer kroppen: högeraxeln står annorlunda under spannet än före.
    const S = (t) => T.axelVid(tl, 'H', t);
    assert.ok(S(mitt(tl, 2)) && Math.abs(S(mitt(tl, 2))[2] - S(mitt(tl, 0))[2]) > 1e-3);
  });
}

test('D7: samma sida för kropp och blick som för pekningens plats (+x är tecknarens vänster)', () => {
  const tl = Mening.tidslinje(mening('vanster'));
  const p = tl.platser[0];
  assert.ok(p.punkt[0] > 0);
  assert.ok(T.kroppVid(tl, mitt(tl, 2)).vrid > 0);
  assert.ok(T.blickVid(tl.blick, mitt(tl, 2)).x > 0);
  assert.deepEqual(tl.rollbyte.map((r) => [r.plats, r.fran, r.till]), [['vanster', 2, 3]]);
  for (const f of ['kropp', 'blick']) for (let i = 1; i < tl[f].length; i++) assert.ok(tl[f][i].t >= tl[f][i - 1].t, `${f}[${i}]`);
});

test('D7: en okänd plats i rollbytet ger fel i valideringen', () => {
  const fel = Mening.valideraMening(mening('vanster', { rollbyte: [{ plats: 'uppe', fran: 2, till: 3 }] }));
  assert.ok(fel.some((f) => /rollbyte\[0\]\.plats: okänd plats "uppe"/.test(f)), fel.join('\n'));
  assert.throws(() => Mening.tidslinje(mening('vanster', { rollbyte: [{ plats: 'uppe', fran: 2, till: 3 }] })), /okänd plats/);
  const utanPlats = Mening.valideraMening(mening('vanster', { rollbyte: [{ fran: 2, till: 3 }] }));
  assert.ok(utanPlats.some((f) => /rollbyte\[0\]\.plats: okänd plats/.test(f)));
});

test('D7: övriga valideringsfel för rollbyte', () => {
  const v = (rb, extra) => Mening.valideraMening(mening('vanster', Object.assign({ rollbyte: rb }, extra)));
  assert.deepEqual(v([{ plats: 'vanster', fran: 2, till: 3 }]), []);
  assert.ok(v({}).some((f) => /rollbyte: måste vara en lista/.test(f)));
  assert.ok(v([{ plats: 'vanster', fran: 2, till: 9 }]).some((f) => /rollbyte\[0\]: spannet 2–9 ligger utanför/.test(f)));
  assert.ok(v([{ plats: 'vanster', fran: 2, till: 3, vem: 'x' }]).some((f) => /rollbyte\[0\]\.vem: okänt fält/.test(f)));
  assert.ok(v([{ plats: 'vanster', fran: 0, till: 2 }, { plats: 'hoger', fran: 2, till: 3 }]).some((f) => /rollbyte\[1\]: överlappar rollbyte\[0\]/.test(f)));
  assert.ok(v([{ plats: 'vanster', fran: 2, till: 3 }], { blick: [{ lage: 'upp', fran: 3, till: 3 }] }).some((f) => /rollbyte\[0\]: överlappar blick\[0\]/.test(f)));
});

test('D7: exempelmeningen i data/meningar.json har rollbyte och klarar valideringen', () => {
  const m = data.meningar.find((x) => Array.isArray(x.rollbyte) && x.rollbyte.length);
  assert.ok(m);
  assert.deepEqual(Mening.valideraMening(m), []);
  const tl = Mening.tidslinje(m);
  const s = m.rollbyte[0], lage = Mening.rollLage(s.plats);
  assert.ok(nara(T.kroppVid(tl, mitt(tl, s.fran)).vrid, lage.kropp.vrid));
});
