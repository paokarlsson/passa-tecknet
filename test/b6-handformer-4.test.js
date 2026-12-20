// B6 (sprint 77): fyra av lexikonets vanligaste handformer som data/lexikon/symboler.json i dag pekar
// på närmaste befintliga form för finns nu som riktiga former i motorn: tupphanden (tupp, närmast nyp),
// flyghanden (flyg, närmast lill), raka måtthanden (mattRak, närmast matt) och tumvinkelhanden
// (tumvinkel, närmast L). tupp och tumvinkel kom i sprint 65, flyg och mattRak är nya nu.
// Kopplingen i symboler.json görs i en senare sprint. Formerna är ogranskade utkast.
// Källa för formnamnen: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
require('../motor/kontroll.js');

const { Tecken } = globalThis;
const { V } = Tecken;
// Ny form -> närmaste befintliga form som symboler.json använder i dag.
const PAR = { tupp: 'nyp', flyg: 'lill', mattRak: 'matt', tumvinkel: 'L' };
const NAMN = Object.keys(PAR);
const MIN_SKILLNAD = 30;    // grader: minst en led (finger eller tumme) skiljer sig så mycket från närmaste form
const MAX_AVSTAND = 0.25;   // meter från handleden till en fingertopp

const geom = (namn, sida = 1) => Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(namn));
const avst = (a, b) => V.len(V.sub(a, b));
const rikt = (pts) => { const v = V.sub(pts[3], pts[1]); const l = V.len(v); return v.map((x) => x / l); };
const vinkelMellan = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0)))) * 180 / Math.PI;
const fingerSkillnad = (h, a) => Math.max(...h.f.flatMap((f, i) => f.slice(0, 3).map((x, j) => Math.abs(x - a.f[i][j]))));
const tumSkillnad = (h, a) => Math.max(...h.t.map((x, j) => Math.abs(x - a.t[j])));

test('B6-4: de fyra formerna finns i HANDFORM med samma format som de andra', () => {
  for (const namn of NAMN) {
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

test('B6-4: varje form skiljer sig minst 30 grader i någon led från sin närmaste befintliga form', () => {
  for (const [namn, narmast] of Object.entries(PAR)) {
    const h = Tecken.HANDFORM[namn], a = Tecken.HANDFORM[narmast];
    const d = Math.max(fingerSkillnad(h, a), tumSkillnad(h, a));
    assert.ok(d >= MIN_SKILLNAD, `${namn} mot ${narmast}: största skillnad ${d} grader`);
  }
});

test('B6-4: tupp mot nyp: alla fyra fingrar samlade mot tummen, inte bara pekfingret', () => {
  const { tupp, nyp } = Tecken.HANDFORM;
  // Fingerböjning: i nyp är lång-, ring- och lillfinger knutna, i tupp är de lika böjda som pekfingret.
  for (const i of [1, 2, 3]) {
    assert.ok(nyp.f[i][1] - tupp.f[i][1] >= MIN_SKILLNAD, `finger ${i}: mellanleden mindre böjd än i nyp`);
    assert.ok(Math.abs(tupp.f[i][0] - tupp.f[0][0]) <= 4, `finger ${i}: samma knogböjning som pekfingret`);
  }
  // Tumläge: motställd mot fingertopparna (mot > 60) med raka leder.
  assert.ok(tupp.t[1] > 60 && tupp.t[3] < nyp.t[3], 'tummen motställd och rakare än i nyp');
  // Lång- och lillfingertopparna ligger nära tumtoppen (näbben), i nyp ligger de långt in i handen.
  const g = geom('tupp');
  for (const i of [1, 3]) assert.ok(avst(g.fingrar[i].pts[3], g.tumme.pts[3]) < 0.06, `tupp: finger ${i} nära tummen`);
});

test('B6-4: flyg mot lill: lillfingret rakt och tummen utsträckt i stället för över fingrarna', () => {
  const { flyg, lill } = Tecken.HANDFORM;
  // Fingerböjning: pek-, lång- och ringfinger knutna, lillfingret rakt och lite utspärrat, som i lill.
  for (const i of [0, 1, 2]) assert.ok(flyg.f[i][0] > 70 && flyg.f[i][1] > 70, `flyg: finger ${i} knutet`);
  assert.deepStrictEqual(flyg.f[3].slice(0, 3), [0, 0, 0], 'flyg: lillfingret rakt');
  assert.ok(flyg.f[3][3] < lill.f[3][3], 'flyg: lillfingret mer utspärrat än i lill');
  // Tumläge: utåt (ut > 60), inte in framför handflatan (mot < 10), raka leder. I lill ligger tummen över fingrarna.
  assert.ok(flyg.t[0] > 60 && flyg.t[1] < 10 && flyg.t[2] < 10, 'flyg: tummen utsträckt');
  assert.ok(lill.t[1] - flyg.t[1] >= MIN_SKILLNAD && lill.t[2] - flyg.t[2] >= MIN_SKILLNAD, 'tumläget skiljer från lill');
  // Lillfinger- och tumtoppen står långt isär, mycket längre än i lill.
  const isar = (namn) => { const g = geom(namn); return avst(g.fingrar[3].pts[3], g.tumme.pts[3]); };
  assert.ok(isar('flyg') > 0.18, `flyg: lillfinger och tumme isär (${isar('flyg').toFixed(3)} m)`);
  assert.ok(isar('flyg') > isar('lill') + 0.05, 'flyg: mer isär än lill');
});

test('B6-4: mattRak mot matt: pekfinger och tumme raka och parallella med ett mellanrum', () => {
  const { mattRak, matt } = Tecken.HANDFORM;
  // Fingerböjning: pekfingret böjt bara i den inre knogen (rakt finger), de andra knutna.
  assert.ok(mattRak.f[0][1] <= 5 && mattRak.f[0][2] <= 5, 'mattRak: pekfingret rakt i mellan- och ytterleden');
  assert.ok(mattRak.f[0][0] - matt.f[0][0] >= MIN_SKILLNAD, 'mattRak: mer böjt i inre knogen än matt');
  assert.ok(matt.f[0][1] - mattRak.f[0][1] >= 25, 'mattRak: mellanleden rak där matt är rundad');
  for (const i of [1, 2, 3]) assert.ok(mattRak.f[i][0] > 70, `mattRak: finger ${i} knutet`);
  // Tumläge: raka tumleder (matt har dem lätt böjda), tummen framför handflatan.
  assert.ok(mattRak.t[2] === 0 && mattRak.t[3] === 0, 'mattRak: tummen rak');
  assert.ok(mattRak.t[1] > 60, 'mattRak: tummen framför handflatan, parallell med pekfingret');
  // Geometri: pekfinger och tumme nästan parallella (under 20 grader) med 4–9 cm mellanrum, och mer parallella än i matt.
  const par = (namn) => { const g = geom(namn); return vinkelMellan(rikt(g.fingrar[0].pts), rikt(g.tumme.pts)); };
  const g = geom('mattRak');
  const glipa = avst(g.fingrar[0].pts[3], g.tumme.pts[3]);
  assert.ok(par('mattRak') < 20, `mattRak: vinkel pekfinger–tumme ${par('mattRak').toFixed(1)} grader`);
  assert.ok(par('mattRak') < par('matt'), 'mattRak: mer parallella än i matt');
  assert.ok(glipa > 0.04 && glipa < 0.09, `mattRak: mellanrum ${glipa.toFixed(3)} m`);
});

test('B6-4: tumvinkel mot L: fingrarna vinklade i inre knogen i stället för ett rakt pekfinger', () => {
  const { tumvinkel, L, vinkel } = Tecken.HANDFORM;
  // Fingerböjning: alla fyra fingrar böjda cirka 90 grader i den inre knogen och raka i övrigt (som vinkelhanden).
  tumvinkel.f.forEach((f, i) => {
    assert.ok(f[0] > 70 && f[1] < 10 && f[2] < 10, `tumvinkel: finger ${i} vinklat`);
    assert.ok(Math.abs(f[0] - vinkel.f[i][0]) <= 5, `tumvinkel: finger ${i} som vinkelhanden`);
  });
  assert.ok(tumvinkel.f[0][0] - L.f[0][0] >= MIN_SKILLNAD, 'pekfingret vinklat, inte rakt som i L');
  for (const i of [1, 2, 3]) assert.ok(L.f[i][1] - tumvinkel.f[i][1] >= MIN_SKILLNAD, `finger ${i}: rakt, inte knutet som i L`);
  // Tumläge: utsträckt som i L (ut > 60, mot < 10), mer utspärrat än i vinkelhanden.
  assert.ok(tumvinkel.t[0] > 60 && tumvinkel.t[1] < 10, 'tumvinkel: tummen utsträckt');
  assert.ok(tumvinkel.t[0] - vinkel.t[0] >= MIN_SKILLNAD, 'tumvinkel: tummen mer utspärrad än i vinkel');
});

test('B6-4: handGeom ger ändliga leder och fingertoppar inom 25 cm från handleden för båda händerna', () => {
  for (const namn of NAMN) {
    for (const sida of [1, -1]) {
      const g = geom(namn, sida);
      for (const led of [g.W, ...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts]) {
        led.forEach((x) => assert.ok(Number.isFinite(x), `${namn}: ändlig led`));
      }
      for (const p of [...g.fingrar.map((f) => f.pts[3]), g.tumme.pts[3]]) {
        assert.ok(avst(p, g.W) <= MAX_AVSTAND && avst(p, g.W) > 0.03, `${namn} sida ${sida}: topp på rimligt avstånd`);
      }
    }
  }
});

const TACK = { ord: 'tack', form: 'T', rikt: 'fram', vrid: 'vänster',
  start: { lage: 'neutralhög', flytt: [-0.03, -0.075, -0.07] },
  steg: [{ typ: 'håll', tid: 0.08 }, { typ: 'för', hall: 'fram', langd: 0.13, tid: 0.34, mjuk: 'ut' }, { typ: 'håll', tid: 0.1 }] };
const receptMed = (form) => Object.assign(JSON.parse(JSON.stringify(TACK)), { ord: 'prov-' + form, form });

test('B6-4: ett minimalt recept per form godtas av validera.js och ger inga fel i kontroll.js', () => {
  for (const namn of NAMN) {
    const r = receptMed(namn);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
    const res = globalThis.TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], namn);
    // Formbyte från en befintlig form till den nya godtas också.
    const b = receptMed('flat');
    b.steg.push({ typ: 'form', till: namn, tid: 0.2 });
    assert.deepStrictEqual(valideraRecept(b.ord, b), [], `formbyte till ${namn}`);
  }
});

test('B6-4: ett recept med varje form renderas genom hela tidslinjen utan NaN', () => {
  for (const namn of NAMN) {
    const tl = Tecken.kompilera(receptMed(namn));
    for (let t = 0; t <= tl.total; t += 0.02) {
      const p = Tecken.poseVid(tl.H, t);
      const g = Tecken.handGeom(p.W, p.d, p.n, 1, p.form);
      for (const led of [...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts]) {
        led.forEach((x) => assert.ok(Number.isFinite(x), `${namn} t=${t.toFixed(2)}: ändlig led`));
      }
    }
    const mitt = Tecken.poseVid(tl.H, (tl.slagStart + tl.slagSlut) / 2);
    assert.deepStrictEqual(mitt.form, Tecken.HANDFORM[namn], `${namn} används under slaget`);
  }
});
