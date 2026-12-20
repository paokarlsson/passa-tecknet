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

// B8 (sprint 19): nya rörelsesteg sicksack, spiral och upprepa med krymp.
const crypto = require('node:crypto');
const bas = (steg) => ({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg });
// Nycklarna börjar med två vilonycklar och slutar med håll + två vilonycklar.
const nycklarH = (steg) => Tecken.kompilera(bas(steg)).H.slice(2, -3);
const avstand = (a, b) => V.len(V.sub(a, b));
const inomArm = (tl) => {
  const arm = FIG.overarm + FIG.underarm + MARGINAL;
  for (const sida of ['H', 'V']) for (const k of tl[sida]) assert.ok(V.len(V.sub(k.W, FIG.axel[sida])) <= arm, `utanför räckvidd i ${sida}`);
};

test('B8: befintliga recept ger identiska nycklar som före de nya stegen', () => {
  const fore = require('./fixtur/nycklar-fore-b8.json');
  for (const [id, r] of Object.entries(TeckenRecept)) {
    const h = crypto.createHash('sha1').update(JSON.stringify(Tecken.kompilera(r))).digest('hex');
    assert.strictEqual(h, fore[id], `${id} har ändrade nycklar`);
  }
  assert.deepStrictEqual(Object.keys(fore).sort(), Object.keys(TeckenRecept).sort());
});

test('B8: sicksack ger en nyckel per hörn och växlar sida', () => {
  const k = nycklarH([{ typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 5, langd: 0.12, bredd: 0.04, tid: 0.5 }]);
  assert.strictEqual(k.length, 1 + 5);
  const y0 = k[0].W[1];
  const sidor = k.slice(1, -1).map((x) => Math.sign(Math.round((x.W[1] - y0) * 1e6)));
  assert.deepStrictEqual(sidor, [1, -1, 1, -1]);
  // Framåt längs hall hela tiden, och sista nyckeln landar på linjen.
  const xs = k.map((x) => x.W[0]);
  for (let i = 1; i < xs.length; i++) assert.ok(Math.abs(xs[i] - xs[i - 1]) > 0.01);
  assert.ok(Math.abs(k[5].W[1] - y0) < 1e-9);
  assert.ok(Math.abs(avstand(k[5].W, k[0].W) - 0.12) < 1e-9);
  assert.ok(k.slice(1).every((x) => x.mjuk === 'lin'));
});

test('B8: spiralens radie ändras monotont mot slutradien', () => {
  const r0 = 0.05, r1 = 0.01;
  const k = nycklarH([{ typ: 'spiral', u: 'höger', w: 'upp', varv: 2, radie: r0, slutradie: r1, tid: 1 }]);
  assert.strictEqual(k.length, 1 + 20);
  const mitt = V.sub(k[0].W, V.mul(Tecken.hall('höger'), r0));
  const radier = k.map((x) => avstand(x.W, mitt));
  assert.ok(Math.abs(radier[0] - r0) < 1e-9);
  assert.ok(Math.abs(radier[20] - r1) < 1e-9);
  for (let i = 1; i < radier.length; i++) assert.ok(radier[i] < radier[i - 1], `radien ska krympa vid ${i}`);
  // Växande spiral åt andra hållet.
  const v = nycklarH([{ typ: 'spiral', u: 'höger', w: 'upp', radie: 0.01, slutradie: 0.04 }]);
  const m2 = V.sub(v[0].W, V.mul(Tecken.hall('höger'), 0.01));
  const rv = v.map((x) => avstand(x.W, m2));
  for (let i = 1; i < rv.length; i++) assert.ok(rv[i] > rv[i - 1]);
});

test('B8: upprepa med krymp gör varje upprepning kortare, utan krymp som förut', () => {
  const steg = [{ typ: 'för', hall: 'höger', langd: 0.08, tid: 0.2 }, { typ: 'för', hall: 'vänster', langd: 0.08, tid: 0.2 }];
  const utan = nycklarH([{ typ: 'upprepa', n: 3, steg }]);
  const forr = nycklarH([...steg, ...steg, ...steg]);
  assert.deepStrictEqual(utan.map((x) => x.W), forr.map((x) => x.W));
  const k = nycklarH([{ typ: 'upprepa', n: 3, krymp: 0.5, steg }]);
  const langder = [1, 3, 5].map((i) => avstand(k[i].W, k[i - 1].W));
  assert.ok(Math.abs(langder[0] - 0.08) < 1e-9);
  assert.ok(Math.abs(langder[1] - 0.04) < 1e-9);
  assert.ok(Math.abs(langder[2] - 0.02) < 1e-9);
  // Krymp verkar också på cirkelns radie och på standardlängder.
  const c = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg: [{ typ: 'cirkel', u: 'höger', w: 'upp' }] }]);
  const halv = (i) => avstand(c[i].W, c[i + 5].W); // diameter efter ett halvt varv
  assert.ok(Math.abs(halv(0) - 0.06) < 1e-9 && Math.abs(halv(10) - 0.03) < 1e-9);
});

test('B8: de nya stegen håller händerna inom armlängd utan NaN', () => {
  const r = bas([
    { typ: 'sicksack', hall: 'ned', 'tvär': 'höger', antal: 4, langd: 0.15, bredd: 0.05 },
    { typ: 'spiral', u: 'höger', w: 'upp', varv: 1.5, radie: 0.02, slutradie: 0.06, fram: 'fram', langd: 0.05 },
    { typ: 'upprepa', n: 3, krymp: 0.3, steg: [{ typ: 'sicksack', hall: 'upp', 'tvär': 'höger', antal: 3, langd: 0.06, bredd: 0.03 }] },
  ]);
  const tl = Tecken.kompilera(r);
  arAndlig(tl, 'b8');
  inomArm(tl);
});

test('B8 (testare): krymp skalar sicksackens standardlängd och bredd, och krymp 0 är som utan', () => {
  const steg = [{ typ: 'sicksack', hall: 'höger', 'tvär': 'upp', antal: 2 }];
  const k = nycklarH([{ typ: 'upprepa', n: 2, krymp: 0.5, steg }]);
  // Varv 1: 0,1 m framåt; varv 2: 0,05 m. Hörnens utslag: 0,015 och 0,0075.
  assert.strictEqual(k.length, 1 + 4);
  assert.ok(Math.abs(avstand(k[2].W, k[0].W) - 0.1) < 1e-9);
  assert.ok(Math.abs(avstand(k[4].W, k[2].W) - 0.05) < 1e-9);
  assert.ok(Math.abs(Math.abs(k[1].W[1] - k[0].W[1]) - 0.015) < 1e-9);
  assert.ok(Math.abs(Math.abs(k[3].W[1] - k[2].W[1]) - 0.0075) < 1e-9);
  assert.deepStrictEqual(nycklarH([{ typ: 'upprepa', n: 2, krymp: 0, steg }]).map((x) => x.W),
    nycklarH([{ typ: 'upprepa', n: 2, steg }]).map((x) => x.W));
});
