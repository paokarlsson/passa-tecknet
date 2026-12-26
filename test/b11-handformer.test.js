// B6/B11: handalfabetets bokstäver pekar på handformer som finns i motorn, och fingervärdena ligger inom
// de gränser som motorns övriga handformer använder. Formerna och riktningarna är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');
const alfabet = require('../data/handalfabet.json');

const { V } = Tecken;
const NYA = ['B', 'C', 'F', 'G', 'H', 'I', 'P', 'R', 'U', 'X', 'Y'];
const BORDE_SAKNAS = [];
const RIKTNINGAR = ['upp', 'ned', 'fram', 'in', 'vänster', 'höger'];
const kand = (v) => [].concat(v).every((x) => RIKTNINGAR.includes(x)); // en riktning eller en blandning av flera
const MAX_AVSTAND = 0.25;   // meter från handleden till en fingertopp

// Gränserna tas ur de handformer som fanns före de nya: min och max per värdeplats.
const GAMLA = Object.keys(Tecken.HANDFORM).filter((n) => !NYA.includes(n));
const spann = (hamta) => {
  const v = GAMLA.flatMap((n) => hamta(Tecken.HANDFORM[n]));
  return [Math.min(...v), Math.max(...v)];
};
const FINGER_GRANS = [0, 1, 2, 3].map((j) => spann((h) => h.f.map((f) => f[j])));
const TUM_GRANS = [0, 1, 2, 3].map((j) => spann((h) => [h.t[j]]));

test('B11-handformer: alla nya bokstäver finns i alfabetet med en handform som finns i motorn', () => {
  for (const b of NYA) {
    const rad = alfabet.bokstaver[b];
    assert.ok(rad, `${b} saknar rad i data/handalfabet.json`);
    assert.ok(Tecken.HANDFORM[rad.form], `${b}: handformen ${rad.form} finns inte i HANDFORM`);
    assert.strictEqual(Tecken.handform(rad.form), Tecken.HANDFORM[rad.form]);
    assert.ok(kand(rad.rikt) && kand(rad.vrid), `${b}: riktning ${rad.rikt}/${rad.vrid}`);
  }
  assert.ok(NYA.length >= 10);
});

test('B11-handformer: varje mappad bokstav pekar på en handform som finns', () => {
  for (const [b, rad] of Object.entries(alfabet.bokstaver)) {
    assert.ok(Tecken.HANDFORM[rad.form], `${b}: handformen ${rad.form} finns inte`);
  }
});

test('B11-handformer: saknas är kortare med de nya bokstäverna och överlappar inte bokstaver', () => {
  assert.deepStrictEqual(alfabet.saknas, BORDE_SAKNAS);
  assert.strictEqual(alfabet.saknas.length, 0);
  for (const b of ['Q', 'Å', 'Ä', 'Ö']) assert.ok(alfabet.bokstaver[b], `${b} saknar rad`);
  for (const b of NYA) assert.ok(!alfabet.saknas.includes(b), `${b} står kvar i saknas`);
  for (const b of alfabet.saknas) assert.ok(!(b in alfabet.bokstaver), `${b} är både mappad och saknas`);
});

test('B11-handformer: fingervärdena ligger inom de övriga handformernas gränser', () => {
  for (const b of Object.keys(alfabet.bokstaver)) {
    const h = Tecken.HANDFORM[alfabet.bokstaver[b].form];
    assert.strictEqual(h.f.length, 4, `${b}: fyra fingrar`);
    assert.strictEqual(h.t.length, 4, `${b}: fyra tumvärden`);
    h.f.forEach((f, i) => {
      assert.strictEqual(f.length, 4, `${b}: fyra värden för finger ${i}`);
      f.forEach((x, j) => assert.ok(Number.isFinite(x) && x >= FINGER_GRANS[j][0] && x <= FINGER_GRANS[j][1],
        `${b}: finger ${i} värde ${j} = ${x} utanför ${FINGER_GRANS[j]}`));
    });
    h.t.forEach((x, j) => assert.ok(Number.isFinite(x) && x >= TUM_GRANS[j][0] && x <= TUM_GRANS[j][1],
      `${b}: tumvärde ${j} = ${x} utanför ${TUM_GRANS[j]}`));
  }
});

test('B11-handformer: handGeom ger ändliga leder och fingertoppar inom räckhåll för båda händerna', () => {
  for (const b of NYA) {
    for (const sida of [1, -1]) {
      const g = Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(alfabet.bokstaver[b].form));
      for (const led of [g.W, ...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts]) {
        led.forEach((x) => assert.ok(Number.isFinite(x), `${b}: ändlig led`));
      }
      for (const p of [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]]) {
        const a = V.len(V.sub(p, g.W));
        assert.ok(a <= MAX_AVSTAND && a > 0.03, `${b} sida ${sida}: topp ${a.toFixed(3)} m från handleden`);
      }
    }
  }
});

test('B11-handformer: de nya formerna skiljer sig åt där handalfabetet gör det', () => {
  const v = (n) => JSON.stringify(Tecken.HANDFORM[n]);
  // B är en öppen hand, G och P har rakt pekfinger/spretande par, F en ring med tre raka fingrar.
  for (const [a, b] of [['B', 'F'], ['B', 'C'], ['G', 'P'], ['R', 'U'], ['C', 'O'], ['I', 'Y']]) {
    assert.notStrictEqual(v(a), v(b), `${a} och ${b} ska inte ha samma värden`);
  }
  assert.ok(Tecken.HANDFORM.B.f.every((f) => f[0] === 0 && f[1] === 0 && f[2] === 0), 'B: alla fingrar raka');
  assert.ok(Tecken.HANDFORM.F.f[0][0] > 40 && Tecken.HANDFORM.F.f[1][1] === 0, 'F: pekfingret böjt, långfingret rakt');
  assert.ok(Tecken.HANDFORM.R.f[0][3] < 0 && Tecken.HANDFORM.R.f[1][3] > 0, 'R: pek- och långfinger korsade');
});
