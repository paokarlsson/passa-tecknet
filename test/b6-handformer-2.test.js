// B6 (sprint 65): två nya handformer i motorn, valda bland lexikonets vanligaste handformer som saknar
// egen form: tumvinkel (tumvinkelhanden U+10C944, 387 tecken i dumpen) och tupp (tupphanden U+10C92E,
// 281 tecken). I data/lexikon/symboler.json pekar de i dag på L respektive nyp; mappningen görs i en
// senare sprint. Formerna ändrar inga befintliga recept.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
require('../motor/kontroll.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const NYA = ['tumvinkel', 'tupp'];
const MAX_AVSTAND = 0.25;   // meter från handleden till en fingertopp

const befintliga = () => Object.entries(Tecken.HANDFORM).filter(([namn]) => !NYA.includes(namn));
const geom = (namn, sida = 1) => Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(namn));
const avst = (a, b) => V.len(V.sub(a, b));

test('B6-2: de två nya formerna finns i HANDFORM med samma format som de andra', () => {
  for (const namn of NYA) {
    const h = Tecken.HANDFORM[namn];
    assert.ok(h, `saknas: ${namn}`);
    assert.deepStrictEqual(Object.keys(h).sort(), ['f', 't'], `${namn}: nycklarna f och t`);
    assert.strictEqual(h.f.length, 4, `${namn}: fyra fingrar`);
    for (const f of h.f) {
      assert.strictEqual(f.length, 4, `${namn}: fyra värden per finger`);
      f.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändligt tal`));
    }
    assert.strictEqual(h.t.length, 4, `${namn}: fyra tumvärden`);
    h.t.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändligt tumvärde`));
    assert.strictEqual(Tecken.handform(namn), h);
  }
});

test('B6-2: varje led ligger inom samma gränser som de befintliga formerna', () => {
  const gr = (lista) => lista.reduce((g, x) => [Math.min(g[0], x), Math.max(g[1], x)], [Infinity, -Infinity]);
  const fingerGrans = [0, 1, 2, 3].map((j) => gr(befintliga().flatMap(([, h]) => h.f.map((f) => f[j]))));
  const tumGrans = [0, 1, 2, 3].map((j) => gr(befintliga().map(([, h]) => h.t[j])));
  for (const namn of NYA) {
    const h = Tecken.HANDFORM[namn];
    h.f.forEach((f, i) => f.forEach((x, j) => {
      const [lo, hi] = fingerGrans[j];
      assert.ok(x >= lo && x <= hi, `${namn}: finger ${i} led ${j} = ${x} utanför [${lo}, ${hi}]`);
    }));
    h.t.forEach((x, j) => {
      const [lo, hi] = tumGrans[j];
      assert.ok(x >= lo && x <= hi, `${namn}: tumme led ${j} = ${x} utanför [${lo}, ${hi}]`);
    });
  }
});

test('B6-2: handGeom ger ändliga leder och fingertoppar högst 25 cm från handleden för båda händerna', () => {
  for (const namn of NYA) {
    for (const sida of [1, -1]) {
      const g = geom(namn, sida);
      g.W.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig handled`));
      for (const led of [...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts]) {
        led.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig led`));
      }
      for (const p of [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]]) {
        assert.ok(avst(p, g.W) <= MAX_AVSTAND, `${namn} sida ${sida}: topp för långt bort`);
        assert.ok(avst(p, g.W) > 0.03, `${namn} sida ${sida}: topp orimligt nära handleden`);
      }
    }
  }
});

test('B6-2: de nya formerna skiljer sig från alla befintliga former och från varandra', () => {
  for (const namn of NYA) {
    const h = Tecken.HANDFORM[namn];
    const s = JSON.stringify(h);
    for (const [annan, a] of Object.entries(Tecken.HANDFORM)) {
      if (annan === namn) continue;
      assert.notStrictEqual(JSON.stringify(a), s, `${namn} är samma som ${annan}`);
      // Minst en led ska skilja sig märkbart (5 grader), inte bara avrundning.
      const skillnad = Math.max(...h.f.flatMap((f, i) => f.map((x, j) => Math.abs(x - a.f[i][j]))),
        ...h.t.map((x, j) => Math.abs(x - a.t[j])));
      assert.ok(skillnad >= 5, `${namn} ligger för nära ${annan} (största skillnad ${skillnad})`);
    }
  }
});

test('B6-2: tumvinkel har fingrarna som vinkelhanden och tummen utsträckt som i L', () => {
  const h = Tecken.HANDFORM.tumvinkel;
  for (const f of h.f) assert.ok(f[0] > 70 && f[1] < 15 && f[2] < 15, `vinklat finger: ${JSON.stringify(f)}`);
  assert.deepStrictEqual(h.t, Tecken.HANDFORM.L.t, 'tummen som i L');
  // Tummen står ut: tumtoppen långt från fingertopparna, längre än i vinkelhanden.
  const tvt = (namn) => { const g = geom(namn); return avst(g.tumme.pts[3], g.fingrar[0].pts[3]); };
  assert.ok(tvt('tumvinkel') > tvt('vinkel') + 0.03, 'tummen står ut från de vinklade fingrarna');
});

test('B6-2: tupp har fingertopparna samlade nära tumtoppen och är mindre böjd i inre knogen än bojdTupp', () => {
  const h = Tecken.HANDFORM.tupp;
  const g = geom('tupp');
  const tt = g.tumme.pts[3];
  g.fingrar.forEach((f, i) => assert.ok(avst(f.pts[3], tt) < 0.07, `finger ${i} når inte fram till tummen`));
  // Pekfingret når längre ut än i nyphanden (alla fingrar deltar i näbben).
  assert.ok(avst(g.fingrar[3].pts[3], tt) < avst(geom('nyp').fingrar[3].pts[3], geom('nyp').tumme.pts[3]));
  h.f.forEach((f, i) => assert.ok(f[0] < Tecken.HANDFORM.bojdTupp.f[i][0], `finger ${i}: mindre inre böjning`));
});

const TACK = { ord: 'tack', form: 'T', rikt: 'fram', vrid: 'vänster',
  start: { lage: 'neutralhög', flytt: [-0.03, -0.075, -0.07] },
  steg: [{ typ: 'håll', tid: 0.08 }, { typ: 'för', hall: 'fram', langd: 0.13, tid: 0.34, mjuk: 'ut' }, { typ: 'håll', tid: 0.1 }] };
const receptMed = (form) => Object.assign(JSON.parse(JSON.stringify(TACK)), { ord: 'prov-' + form, form });

test('B6-2: ett minimalt recept med varje ny form godtas av valideraRecept och ger inga fel i kontroll.js', () => {
  for (const namn of NYA) {
    const r = receptMed(namn);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
    const res = globalThis.TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], namn);
  }
  // Formbyte från en befintlig form till en ny godtas också.
  const r = receptMed('flat');
  r.steg.push({ typ: 'form', till: 'tupp', tid: 0.2 });
  assert.deepStrictEqual(valideraRecept(r.ord, r), []);
});
