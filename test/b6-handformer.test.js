// B6 (sprint 64): tre nya handformer i motorn, valda bland lexikonets vanligaste handformer som saknar
// token i data/lexikon/symboler.json: tre (W-handen U+10C930, siffran 3), D (D-handen U+10C9AB) och
// bojdTupp (böjda tupphanden U+10C92F). Mappningen i symboler.json och närbildskontrollen återstår.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
require('../motor/kontroll.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const NYA = ['tre', 'D', 'bojdTupp'];
const MAX_AVSTAND = 0.25;   // meter från handleden till en fingertopp

const befintliga = () => Object.entries(Tecken.HANDFORM).filter(([namn]) => !NYA.includes(namn));

test('B6: de tre nya formerna finns i HANDFORM med samma format som de andra', () => {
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

test('B6: varje led ligger inom samma gränser som de befintliga formerna', () => {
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

test('B6: handGeom ger ändliga leder och fingertoppar inom 25 cm för båda händerna', () => {
  const d = [0, 1, 0], n = [0, 0, 1];
  for (const namn of NYA) {
    for (const sida of [1, -1]) {
      const g = Tecken.handGeom([0, 0, 0], d, n, sida, Tecken.handform(namn));
      const toppar = [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]];
      for (const p of toppar) {
        p.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig topp`));
        assert.ok(V.len(V.sub(p, g.W)) <= MAX_AVSTAND, `${namn} sida ${sida}: topp för långt bort`);
      }
    }
  }
});

test('B6: de nya formerna är inte kopior av befintliga former', () => {
  for (const namn of NYA) {
    const s = JSON.stringify(Tecken.HANDFORM[namn]);
    for (const [annan, h] of Object.entries(Tecken.HANDFORM)) {
      if (annan !== namn) assert.notStrictEqual(JSON.stringify(h), s, `${namn} är samma som ${annan}`);
    }
  }
});

test('B6: tre har pek-, lång- och ringfinger raka och isär och lillfingret böjt, som V med ett finger till', () => {
  const tre = Tecken.HANDFORM.tre, Vh = Tecken.HANDFORM.V, pek = Tecken.HANDFORM.pek;
  for (const i of [0, 1, 2]) assert.deepStrictEqual(tre.f[i].slice(0, 3), [0, 0, 0], `finger ${i} rakt`);
  assert.ok(tre.f[3][0] > 60, 'lillfingret knutet');
  assert.ok(tre.f[0][3] > tre.f[1][3] && tre.f[1][3] > tre.f[2][3], 'fingrarna spretar isär');
  // Jämfört med V och pek: tre har ett rakt finger mer än V, som har ett mer än pek.
  const raka = (h) => h.f.filter((f) => f[0] < 10 && f[1] < 10).length;
  assert.deepStrictEqual([raka(pek), raka(Vh), raka(tre)], [1, 2, 3]);
});

test('B6: D har bara pekfingret rakt och topparna på de andra fingrarna nära tumtoppen', () => {
  const D = Tecken.HANDFORM.D;
  assert.deepStrictEqual(D.f[0].slice(0, 3), [0, 0, 0]);
  for (const i of [1, 2, 3]) assert.ok(D.f[i][0] > 40 && D.f[i][1] > 40, `finger ${i} rundat`);
  const g = Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], 1, D);
  const pekTopp = V.len(V.sub(g.fingrar[0].pts[3], g.W));
  const langTopp = V.len(V.sub(g.fingrar[1].pts[3], g.W));
  assert.ok(pekTopp > langTopp + 0.03, 'pekfingret når längre ut än de rundade fingrarna');
});

test('B6: bojdTupp är böjd i den inre knogen men rakare i de yttre lederna', () => {
  const h = Tecken.HANDFORM.bojdTupp;
  for (const f of h.f) assert.ok(f[0] > 45 && f[1] < 30 && f[2] < 30, JSON.stringify(f));
});

const TACK = { ord: 'tack', form: 'T', rikt: 'fram', vrid: 'vänster',
  start: { lage: 'neutralhög', flytt: [-0.03, -0.075, -0.07] },
  steg: [{ typ: 'håll', tid: 0.08 }, { typ: 'för', hall: 'fram', langd: 0.13, tid: 0.34, mjuk: 'ut' }, { typ: 'håll', tid: 0.1 }] };
const receptMed = (form) => Object.assign(JSON.parse(JSON.stringify(TACK)), { ord: 'prov-' + form, form });

test('B6: ett minimalt recept med varje ny form godtas av valideraRecept och ger inga fel i kontroll.js', () => {
  for (const namn of NYA) {
    const r = receptMed(namn);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
    const res = globalThis.TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], namn);
  }
  // Formbyte till en ny form godtas också.
  const r = receptMed('pek');
  r.steg.push({ typ: 'form', till: 'tre', tid: 0.2 });
  assert.deepStrictEqual(valideraRecept(r.ord, r), []);
  assert.notDeepStrictEqual(valideraRecept('x', receptMed('finnsInte')), []);
});
