// Handformstester (B31, B32): de nya handformerna ger ändliga leder och fingertoppar inom räckhåll från handleden.
const { test } = require('node:test');
const assert = require('node:assert');
const Tecken = require('../motor/engine.js');

const { V } = Tecken;
// B31: dubbelkrok, storNyp, fyra. B32: lang (långfingret U+10C92C), matt (måtthanden), hallhand (hållhanden).
const NYA = ['dubbelkrok', 'storNyp', 'fyra', 'lang', 'matt', 'hallhand'];
const B31 = ['dubbelkrok', 'storNyp', 'fyra'];
const MAX_AVSTAND = 0.25;   // meter, motorns enhet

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

test('de nya handformerna finns i HANDFORM med samma format som de andra', () => {
  for (const namn of NYA) {
    const h = Tecken.HANDFORM[namn];
    assert.ok(h, `saknas: ${namn}`);
    assert.strictEqual(h.f.length, 4, `${namn}: fyra fingrar`);
    for (const f of h.f) {
      assert.strictEqual(f.length, 4, `${namn}: fyra värden per finger`);
      arAndlig(f, namn + '.f');
    }
    assert.strictEqual(h.t.length, 4, `${namn}: fyra tumvärden`);
    arAndlig(h.t, namn + '.t');
    assert.doesNotThrow(() => Tecken.handform(namn));
  }
});

test('handGeom ger ändliga tal och fingertoppar inom 25 cm för båda sidorna', () => {
  const d = [0, 1, 0], n = [0, 0, 1];     // standardriktningar: handen uppåt, flatan framåt
  for (const namn of NYA) {
    for (const sida of [1, -1]) {
      const g = Tecken.handGeom([0, 0, 0], d, n, sida, Tecken.handform(namn));
      const vag = `${namn} sida ${sida}`;
      arAndlig(g, vag);
      const toppar = [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]];
      toppar.forEach((p, i) => {
        const avst = V.len(V.sub(p, g.W));
        assert.ok(avst <= MAX_AVSTAND, `${vag}: topp ${i} ligger ${avst.toFixed(3)} m från handleden`);
      });
    }
  }
});

test('storNyp har större glipa mellan tumtopp och pektopp än nyp, och de nya formerna är inte kopior av gamla', () => {
  const d = [0, 1, 0], n = [0, 0, 1];
  const glipa = (namn) => {
    const g = Tecken.handGeom([0, 0, 0], d, n, 1, Tecken.handform(namn));
    return V.len(V.sub(g.tumme.pts[3], g.fingrar[0].pts[3]));
  };
  assert.ok(glipa('storNyp') > glipa('nyp') + 0.01, `storNyp ${glipa('storNyp').toFixed(3)} m mot nyp ${glipa('nyp').toFixed(3)} m`);
  for (const namn of NYA) {
    const s = JSON.stringify(Tecken.HANDFORM[namn]);
    for (const [annan, h] of Object.entries(Tecken.HANDFORM)) {
      if (annan !== namn) assert.notStrictEqual(JSON.stringify(h), s, `${namn} är samma som ${annan}`);
    }
  }
});

// B31: ett minimalt recept per ny handform (tack med bara formen utbytt) ska godkännas
// av validera.js (B18) och inte ge några fel från kontroll.js (B20).
const { valideraRecept } = require('../motor/validera.js');
const TeckenKontroll = require('../motor/kontroll.js');
const TACK = { ord: 'tack', form: 'T', rikt: 'fram', vrid: 'vänster',
  start: { lage: 'neutralhög', flytt: [-0.03, -0.075, -0.07] },
  steg: [{ typ: 'håll', tid: 0.08 }, { typ: 'för', hall: 'fram', langd: 0.13, tid: 0.34, mjuk: 'ut' }, { typ: 'håll', tid: 0.1 }] };
const receptMed = (form) => Object.assign(JSON.parse(JSON.stringify(TACK)), { ord: 'prov-' + form, form });

test('B31/B32: recept med de nya handformerna godkänns av validera.js och ger inga fel i kontroll.js', () => {
  for (const namn of NYA) {
    const r = receptMed(namn);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
    const res = TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], namn);
  }
});

test('B32: långfingret har bara långfingret rakt, och nya former ändrar inga befintliga', () => {
  const h = Tecken.HANDFORM.lang;
  assert.deepStrictEqual(h.f[1].slice(0, 3), [0, 0, 0]);
  for (const i of [0, 2, 3]) assert.ok(h.f[i][0] > 60, `finger ${i} knutet`);
  assert.deepStrictEqual(Object.keys(Tecken.HANDFORM).slice(-NYA.length), NYA, 'nya former ligger sist');
  assert.deepStrictEqual(B31, NYA.slice(0, 3));
});

// B32: testreceptet per ny form kompileras och renderas genom hela tidslinjen (poseVid + handGeom)
// utan NaN, och fingertopparna ligger inom armens räckhåll från axeln, på samma sätt för B31:s och B32:s former.
test('B31/B32: testrecept per ny form renderas utan NaN och inom räckhåll', () => {
  const FIG = Tecken.GRUNDFIGUR;
  const rackhall = FIG.overarm + FIG.underarm + MAX_AVSTAND;
  for (const namn of NYA) {
    const tl = Tecken.kompilera(receptMed(namn));
    for (let t = 0; t <= tl.total; t += 0.02) {
      const p = Tecken.poseVid(tl.H, t);
      const g = Tecken.handGeom(p.W, p.d, p.n, 1, p.form);
      arAndlig(g, `${namn} t=${t.toFixed(2)}`);
      const toppar = [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]];
      for (const q of toppar) {
        const avst = V.len(V.sub(q, FIG.axel.H));
        assert.ok(avst <= rackhall, `${namn} t=${t.toFixed(2)}: ${avst.toFixed(3)} m från axeln`);
      }
    }
    // Formen används verkligen under slaget.
    const mitt = Tecken.poseVid(tl.H, (tl.slagStart + tl.slagSlut) / 2);
    assert.deepStrictEqual(mitt.form, Tecken.HANDFORM[namn], namn);
  }
});
