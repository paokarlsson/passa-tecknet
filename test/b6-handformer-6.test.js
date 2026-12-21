// B6/B41 (K-0148): närbildskontrollen K-0135 visade att N-handen såg isärspärrad ut som V, att E-handens
// fingrar såg raka ut och att K-handen inte gick att skilja från V. Formerna rättas i HANDFORM i motor/engine.js.
// Testet kontrollerar att N, E och K skiljer sig i fingerpositioner från V och från flat.
// Källa för formnamnen: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const NAMN = ['N', 'E', 'K'];

// Handleden i origo, handen pekar uppåt (y), handflatan mot +z, tumsidan mot -x för sida 1.
const geom = (namn, sida = 1) => Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(namn));
const avst = (a, b) => V.len(V.sub(a, b));
const topp = (g, i) => g.fingrar[i].pts[3];
const tum = (g) => g.tumme.pts[3];
// Största avstånd mellan motsvarande fingertoppar och tumtopp i två former.
const toppSkillnad = (a, b) => {
  const ga = geom(a), gb = geom(b);
  return Math.max(...[0, 1, 2, 3].map((i) => avst(topp(ga, i), topp(gb, i))), avst(tum(ga), tum(gb)));
};

test('K-0148: N, E och K skiljer sig i fingerpositioner från V och från flat', () => {
  for (const namn of NAMN) {
    for (const annan of ['V', 'flat']) {
      const d = toppSkillnad(namn, annan);
      assert.ok(d > 0.02, `${namn} mot ${annan}: toppar flyttade bara ${d.toFixed(3)} m`);
    }
  }
});

test('K-0148: N är samlad, topparna på pek- och långfinger närmare än i V', () => {
  const { N } = Tecken.HANDFORM;
  assert.ok(N.f[0][3] <= 0 && N.f[1][3] >= 0, 'N: fingrarna lutar mot varandra');
  const glipa = (namn) => { const g = geom(namn); return avst(topp(g, 0), topp(g, 1)); };
  assert.ok(glipa('N') < 0.021, `N: topparna nästan i kontakt (${glipa('N').toFixed(3)} m)`);
  assert.ok(glipa('V') - glipa('N') > 0.02, `N mot V: ${glipa('N').toFixed(3)} mot ${glipa('V').toFixed(3)} m`);
});

test('K-0148: E har fingrarna böjda ned över tummen', () => {
  const g = geom('E');
  for (const i of [0, 1, 2, 3]) {
    const m = g.fingrar[i].pts[1], p = topp(g, i);
    assert.ok(p[1] < m[1] - 0.02, `E: finger ${i} toppen pekar ned, under mellanleden`);
    assert.ok(p[2] > 0.02, `E: finger ${i} toppen framför handflatan`);
  }
  // Tummen ligger tvärs framför handflatan och fingertopparna vilar nära den.
  const t = tum(g);
  assert.ok(t[2] > 0.02, 'E: tummen framför handflatan');
  assert.ok(t[0] < g.fingrar[1].pts[0][0], 'E: tummen tvärs över handflatan, förbi långfingret');
  const P = g.tumme.pts, langs = [];
  for (let i = 0; i < 3; i++) for (let k = 0; k <= 10; k++) langs.push(V.lerp(P[i], P[i + 1], k / 10));
  const tillTum = (i) => Math.min(...langs.map((q) => avst(q, topp(g, i))));
  assert.ok(tillTum(0) < 0.045, `E: pekfingertoppen nära tummen (${tillTum(0).toFixed(3)} m)`);
  for (const i of [1, 2, 3]) assert.ok(tillTum(i) < 0.03, `E: finger ${i} toppen över tummen (${tillTum(i).toFixed(3)} m)`);
  // Flat har topparna högt ovanför knogarna; E skiljer sig tydligt.
  const f = geom('flat');
  assert.ok(topp(f, 1)[1] - topp(g, 1)[1] > 0.08, 'E mot flat: långfingertoppen mycket lägre');
});

test('K-0148: K har tummen synlig mellan pek- och långfingret, V har den inte', () => {
  const g = geom('K');
  const t = tum(g);
  const xPek = g.fingrar[0].pts[1][0], xLang = g.fingrar[1].pts[1][0];
  const [lo, hi] = [Math.min(xPek, xLang), Math.max(xPek, xLang)];
  assert.ok(t[0] > lo - 0.005 && t[0] < hi + 0.005, `K: tumtoppen x=${t[0].toFixed(3)} mellan ${lo.toFixed(3)} och ${hi.toFixed(3)}`);
  assert.ok(t[1] > g.fingrar[1].pts[0][1], 'K: tumtoppen ovanför långfingrets knoge');
  assert.ok(t[2] > 0.01, 'K: tummen framför handflatan');
  // I V ligger tummen över de knutna fingrarna, lågt i handen.
  const v = geom('V');
  assert.ok(t[1] - tum(v)[1] > 0.03, `K mot V: tumtoppen ${t[1].toFixed(3)} mot ${tum(v)[1].toFixed(3)} m upp`);
  for (const sida of [1, -1]) {
    const gs = geom('K', sida);
    for (const p of [...gs.fingrar.flatMap((f) => f.pts), ...gs.tumme.pts]) p.forEach((x) => assert.ok(Number.isFinite(x)));
  }
});

