// C8: nekande huvudskakning över en hel fras (motordelen).
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const NEUTRAL = { nick: 0, vrid: 0, luta: 0, fram: 0 };

// Växlar vrid tecken inom [a, b]?
function vaxlar(spar, a, b) {
  let plus = false, minus = false;
  for (let t = a; t <= b; t += 0.005) {
    const v = Tecken.huvudVid(spar, t).vrid;
    assert.ok(Number.isFinite(v));
    if (v > 0.05) plus = true;
    if (v < -0.05) minus = true;
  }
  return plus && minus;
}

test('C8: frasHuvud exporteras och avvisar okända lägen', () => {
  assert.strictEqual(typeof Tecken.frasHuvud, 'function');
  assert.throws(() => Tecken.frasHuvud([bas({})], 'snurra'), /huvudläge/);
});

test('C8: fras med tre recept skakar i början, mitten och slutet och är neutral efter', () => {
  const fras = [bas({}), bas({}), bas({})];
  const spar = Tecken.frasHuvud(fras, 'skaka');
  assert.strictEqual(spar.delar.length, 3);
  const tl = fras.map((r) => Tecken.kompilera(r));
  spar.delar.forEach((d, i) => {
    assert.ok(vaxlar(spar, d.start + tl[i].slagStart, d.start + tl[i].slagSlut), 'tecken ' + i);
  });
  // Även i pauserna mellan tecknen är huvudet i rörelse (skakningen bryts inte).
  const glapp = spar.delar[0].slut;
  assert.ok(vaxlar(spar, glapp - 0.2, glapp + 0.2), 'glapp');
  assert.deepStrictEqual(Tecken.huvudVid(spar, 0), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(spar, spar.total), NEUTRAL);
  assert.deepStrictEqual(Tecken.huvudVid(spar, spar.total + 1), NEUTRAL);
});

test('C8: tecknens egna huvudlägen behålls i frasspåret', () => {
  const fras = [bas({}), bas({ huvud: ['luta-hoger'] }), bas({})];
  const spar = Tecken.frasHuvud(fras, 'skaka');
  const tl = Tecken.kompilera(fras[1]), d = spar.delar[1];
  assert.ok(Tecken.huvudVid(spar, d.start + (tl.slagStart + tl.slagSlut) / 2).luta < -0.1);
  // Egen nick före frasrörelsen behålls, men bara utanför frasens skakning.
  const nickSpar = Tecken.frasHuvud([bas({ huvud: ['nick'] })], 'skaka');
  nickSpar.svang.filter((s) => s.rorelse === 'nick').forEach((s) => {
    const fs = nickSpar.svang[0];
    assert.ok(s.b <= fs.a + 1e-9 || s.a >= fs.b - 1e-9);
  });
});

test('C8: enskilt recept med huvud skaka beter sig som förut', () => {
  const tl = Tecken.kompilera(bas({ huvud: ['skaka'] }));
  assert.ok(vaxlar(tl.huvud, tl.slagStart, tl.slagSlut));
  assert.deepStrictEqual(Tecken.huvudVid(tl.huvud, tl.total), NEUTRAL);
  assert.ok(!tl.huvud.svang.some((s) => s.perioder || s.ton));
});
