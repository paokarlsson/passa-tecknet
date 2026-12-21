// B6 (K-0147): tupphanden (tupp), flyghanden (flyg) och raka måtthanden (rakMatt) är egna handformer i
// motorn, och data/lexikon/symboler.json pekar på dem i stället för närmaste befintliga form (nyp, lill, matt).
// rakMatt har samma värden som mattRak (test/b6-handformer-4.test.js) men är ett eget objekt.
// Samma kontroller som i test/b6-handformer-4.test.js. Formerna är ogranskade utkast.
// Källa för formnamnen: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
require('../motor/kontroll.js');

const { Tecken } = globalThis;
const { V } = Tecken;
const PAR = { tupp: 'nyp', flyg: 'lill', rakMatt: 'matt' };
const NAMN = Object.keys(PAR);
const MIN_SKILLNAD = 30;
const MAX_AVSTAND = 0.25;

const geom = (namn, sida = 1) => Tecken.handGeom([0, 0, 0], [0, 1, 0], [0, 0, 1], sida, Tecken.handform(namn));
const avst = (a, b) => V.len(V.sub(a, b));
const rikt = (pts) => { const v = V.sub(pts[3], pts[1]); const l = V.len(v); return v.map((x) => x / l); };
const vinkelMellan = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0)))) * 180 / Math.PI;
const fingerSkillnad = (h, a) => Math.max(...h.f.flatMap((f, i) => f.slice(0, 3).map((x, j) => Math.abs(x - a.f[i][j]))));
const tumSkillnad = (h, a) => Math.max(...h.t.map((x, j) => Math.abs(x - a.t[j])));

test('B6-5: tupp, flyg och rakMatt finns i HANDFORM med samma format som de andra', () => {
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
  assert.notStrictEqual(Tecken.HANDFORM.rakMatt, Tecken.HANDFORM.mattRak, 'rakMatt är ett eget objekt');
});

test('B6-5: varje form skiljer sig minst 30 grader i någon led från sin närmaste befintliga form', () => {
  for (const [namn, narmast] of Object.entries(PAR)) {
    const h = Tecken.HANDFORM[namn], a = Tecken.HANDFORM[narmast];
    const d = Math.max(fingerSkillnad(h, a), tumSkillnad(h, a));
    assert.ok(d >= MIN_SKILLNAD, `${namn} mot ${narmast}: största skillnad ${d} grader`);
  }
});

test('B6-5: tupp mot nyp: alla fyra fingrar samlade mot tummen', () => {
  const { tupp, nyp } = Tecken.HANDFORM;
  for (const i of [1, 2, 3]) {
    assert.ok(nyp.f[i][1] - tupp.f[i][1] >= MIN_SKILLNAD, `finger ${i}: mellanleden mindre böjd än i nyp`);
    assert.ok(Math.abs(tupp.f[i][0] - tupp.f[0][0]) <= 4, `finger ${i}: samma knogböjning som pekfingret`);
  }
  assert.ok(tupp.t[1] > 60 && tupp.t[3] < nyp.t[3], 'tummen motställd och rakare än i nyp');
  const g = geom('tupp');
  for (const i of [0, 1, 2, 3]) assert.ok(avst(g.fingrar[i].pts[3], g.tumme.pts[3]) < 0.06, `tupp: finger ${i} nära tummen`);
});

test('B6-5: flyg mot lill: lillfinger och tumme utsträckta och isär', () => {
  const { flyg, lill } = Tecken.HANDFORM;
  for (const i of [0, 1, 2]) assert.ok(flyg.f[i][0] > 70 && flyg.f[i][1] > 70, `flyg: finger ${i} knutet`);
  assert.deepStrictEqual(flyg.f[3].slice(0, 3), [0, 0, 0], 'flyg: lillfingret rakt');
  assert.ok(flyg.f[3][3] < lill.f[3][3], 'flyg: lillfingret mer utspärrat än i lill');
  assert.ok(flyg.t[0] > 60 && flyg.t[1] < 10 && flyg.t[2] < 10, 'flyg: tummen utsträckt');
  assert.ok(lill.t[1] - flyg.t[1] >= MIN_SKILLNAD && lill.t[2] - flyg.t[2] >= MIN_SKILLNAD, 'tumläget skiljer från lill');
  const isar = (namn) => { const g = geom(namn); return avst(g.fingrar[3].pts[3], g.tumme.pts[3]); };
  assert.ok(isar('flyg') > 0.18, `flyg: lillfinger och tumme isär (${isar('flyg').toFixed(3)} m)`);
  assert.ok(isar('flyg') > isar('lill') + 0.05, 'flyg: mer isär än lill');
});

test('B6-5: rakMatt mot matt: pekfinger och tumme raka och parallella med ett mellanrum', () => {
  const { rakMatt, matt } = Tecken.HANDFORM;
  assert.ok(rakMatt.f[0][1] <= 5 && rakMatt.f[0][2] <= 5, 'rakMatt: pekfingret rakt i mellan- och ytterleden');
  assert.ok(rakMatt.f[0][0] - matt.f[0][0] >= MIN_SKILLNAD, 'rakMatt: mer böjt i inre knogen än matt');
  assert.ok(matt.f[0][1] - rakMatt.f[0][1] >= 25, 'rakMatt: mellanleden rak där matt är rundad');
  for (const i of [1, 2, 3]) assert.ok(rakMatt.f[i][0] > 70, `rakMatt: finger ${i} knutet`);
  assert.ok(rakMatt.t[2] === 0 && rakMatt.t[3] === 0, 'rakMatt: tummen rak');
  assert.ok(rakMatt.t[1] > 60, 'rakMatt: tummen framför handflatan, parallell med pekfingret');
  const par = (namn) => { const g = geom(namn); return vinkelMellan(rikt(g.fingrar[0].pts), rikt(g.tumme.pts)); };
  const g = geom('rakMatt');
  const glipa = avst(g.fingrar[0].pts[3], g.tumme.pts[3]);
  assert.ok(par('rakMatt') < 20, `rakMatt: vinkel pekfinger–tumme ${par('rakMatt').toFixed(1)} grader`);
  assert.ok(par('rakMatt') < par('matt'), 'rakMatt: mer parallella än i matt');
  assert.ok(glipa > 0.04 && glipa < 0.09, `rakMatt: mellanrum ${glipa.toFixed(3)} m`);
});

test('B6-5: handGeom ger ändliga leder och fingertoppar inom 25 cm från handleden för båda händerna', () => {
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

test('B6-5: ett minimalt recept per form godtas av validera.js och ger inga fel i kontroll.js', () => {
  for (const namn of NAMN) {
    const r = receptMed(namn);
    assert.deepStrictEqual(valideraRecept(r.ord, r), [], namn);
    const res = globalThis.TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), [], namn);
    const b = receptMed('flat');
    b.steg.push({ typ: 'form', till: namn, tid: 0.2 });
    assert.deepStrictEqual(valideraRecept(b.ord, b), [], `formbyte till ${namn}`);
  }
});

test('B6-5: ett recept med varje form renderas genom hela tidslinjen utan NaN', () => {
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

test('B6-5: symboler.json pekar på tupp, flyg och rakMatt med regel-ok eller en uppdaterad fråga', () => {
  const sym = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'lexikon', 'symboler.json'), 'utf8'));
  const VANTAT = { 'U+10C92E': 'tupp', 'U+10C951': 'flyg', 'U+10C949': 'rakMatt' };
  for (const [kod, form] of Object.entries(VANTAT)) {
    const rad = sym.rader.find((r) => r.kod === kod);
    assert.ok(rad, `rad saknas: ${kod}`);
    assert.deepStrictEqual(rad.token, { form }, `${kod}: token`);
    assert.ok(Tecken.HANDFORM[form], `${kod}: formen finns i motorn`);
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(rad['regel-ok'] || '');
    const fraga = typeof rad.fraga === 'string' && rad.fraga.includes('K-0147');
    assert.ok(ok || fraga, `${kod}: regel-ok med datum eller fråga uppdaterad i K-0147`);
    assert.ok(rad.not.includes(`(${form})`), `${kod}: noten nämner den nya formen`);
  }
});
