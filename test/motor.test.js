// Motortester: recepten kompilerar på alla förvalda tecknare utan NaN och inom räckhåll.
const { test, after } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
require('../motor/signs.js');
require('../motor/utseende.js');

const { Tecken, TeckenRecept, TeckenUtseende } = globalThis;
const { V, FIG } = Tecken;
const MARGINAL = 0.005;

/** Går rekursivt genom x och kastar ett fel med sökvägen vid NaN eller Infinity. */
function arAndlig(x, vag) {
  if (typeof x === 'number') {
    if (!Number.isFinite(x)) throw new Error(`${vag}: ${x}`);
  } else if (Array.isArray(x)) {
    x.forEach((y, i) => arAndlig(y, `${vag}[${i}]`));
  } else if (x && typeof x === 'object') {
    for (const k of Object.keys(x)) arAndlig(x[k], `${vag}.${k}`);
  }
}

after(() => Tecken.sattFigur());

test('motorn och recepten laddar', () => {
  assert.ok(Tecken && typeof Tecken.kompilera === 'function');
  assert.ok(TeckenRecept && Object.keys(TeckenRecept).length > 0);
});

test('arAndlig hittar NaN och Infinity med sökväg', () => {
  assert.throws(() => arAndlig({ H: [{ W: [0, NaN, 0] }] }, 'x'), /x\.H\[0\]\.W\[1\]/);
  assert.throws(() => arAndlig({ a: Infinity }, 'y'), /y\.a/);
  assert.doesNotThrow(() => arAndlig({ a: [1, 2, { b: 'text' }] }, 'z'));
});

test('tio förvalda tecknare finns', () => {
  assert.strictEqual(TeckenUtseende.FORVAL.length, 10);
});

for (const u of TeckenUtseende.FORVAL) {
  test(`tecknare ${u.namn}`, () => {
    try {
      Tecken.sattFigur(TeckenUtseende.los(u).matt);
      const arm = FIG.overarm + FIG.underarm + MARGINAL;
      for (const [id, r] of Object.entries(TeckenRecept)) {
        const namn = `${u.namn}/${id}`;
        const tl = Tecken.kompilera(r);
        arAndlig(tl, namn);
        assert.ok(tl.total > 0, `${namn}: total ska vara > 0 (${tl.total})`);
        assert.ok(tl.slagSlut > tl.slagStart, `${namn}: slagSlut (${tl.slagSlut}) ska vara > slagStart (${tl.slagStart})`);
        assert.ok(Array.isArray(tl.H) && tl.H.length > 0, `${namn}: H är tom`);
        assert.ok(Array.isArray(tl.V) && tl.V.length > 0, `${namn}: V är tom`);
        for (const sida of ['H', 'V']) {
          tl[sida].forEach((k, i) => {
            const d = V.len(V.sub(k.W, FIG.axel[sida]));
            assert.ok(d <= arm, `${namn}: handled utanför räckvidd (${d.toFixed(3)} > ${arm.toFixed(3)}) i ${sida}[${i}]`);
          });
        }
        for (let i = 0; i < 20; i++) {
          const t = (tl.total * i) / 19;
          arAndlig(Tecken.poseVid(tl.H, t), `${namn}/poseVid(H, ${t.toFixed(3)})`);
          arAndlig(Tecken.poseVid(tl.V, t), `${namn}/poseVid(V, ${t.toFixed(3)})`);
          arAndlig(Tecken.munVid(tl.mun, t), `${namn}/munVid(${t.toFixed(3)})`);
        }
      }
    } finally {
      Tecken.sattFigur();
    }
  });
}
