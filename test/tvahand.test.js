// B10: tvåhandstecken där vänsterhanden rör sig i egna steg (stegV) och högerhanden har
// kontakt mot 'andra'. Högerhandens mål ska följa vänsterhandens aktuella position i varje
// steg, inte dess startposition. Mäts med kontrollen från B20 (TeckenKontroll.kontaktfel).
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
require('../motor/kontroll.js');
const { valideraRecept } = require('../motor/validera.js');

const { Tecken, TeckenKontroll } = globalThis;
const GRANS_MM = 10;

// Testrecept (finns bara här, inte i data/tecken.json). Högerhandens flata vilar på
// vänsterhandens rygg medan vänsterhanden förs uppåt och sedan framåt. Kontaktstegen
// slutar både på och mellan vänsterhandens nycklar.
const kontakt = (tid) => ({ typ: 'kontakt', mot: 'andra', del: 'flata', andraDel: 'rygg', tid });
const RECEPT = {
  ord: 'prov-tvahand', hander: 'båda', form: 'flat', rikt: 'vänster', vrid: 'ned',
  start: { lage: 'neutral', flytt: [0.02, 0.06, 0] },
  startV: { lage: 'neutral', flytt: [0, -0.04, 0] },
  stegV: [{ typ: 'håll', tid: 0.25 }, { typ: 'för', hall: 'upp', langd: 0.08, tid: 0.3 }, { typ: 'för', hall: 'fram', langd: 0.06, tid: 0.3 }],
  steg: [kontakt(0.25), kontakt(0.15), kontakt(0.15), kontakt(0.3)],
};

test('B10: testreceptet med stegV och startV är giltigt', () => {
  assert.deepStrictEqual(valideraRecept(RECEPT.ord, RECEPT), []);
});

test('B10: vänsterhanden rör sig verkligen i stegV', () => {
  const tl = Tecken.kompilera(RECEPT);
  const fore = Tecken.poseVid(tl.V, tl.slagStart + 0.25).W;
  const efter = Tecken.poseVid(tl.V, tl.slagStart + 0.85).W;
  assert.ok(Tecken.V.len(Tecken.V.sub(efter, fore)) > 0.05, 'vänsterhanden flyttas mer än 5 cm');
});

test('B10: kontakt mot andra följer rörlig vänsterhand, kontaktfel högst 10 mm i varje steg', () => {
  const res = TeckenKontroll.kontaktfel(RECEPT);
  const h = res.matt.filter((m) => m.hand === 'H');
  assert.strictEqual(h.length, RECEPT.steg.length, 'varje kontaktsteg mäts');
  for (const m of h) assert.ok(m.mm <= GRANS_MM, `steg ${m.steg}: ${m.mm.toFixed(1)} mm`);
  assert.deepStrictEqual(res.fel, []);
});

test('B10: hela kontrollen ger inga fel för testreceptet', () => {
  const res = TeckenKontroll.kontrolleraTecken(RECEPT);
  assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), []);
});

test('B10: utan stegV (stilla vänsterhand via V) gäller fortfarande startposen', () => {
  const r = Object.assign({}, RECEPT, { hander: undefined, stegV: undefined, startV: undefined,
    V: { form: 'flat', rikt: 'vänster', vrid: 'ned', start: { lage: 'neutral', flytt: [0, -0.04, 0] } } });
  delete r.hander; delete r.stegV; delete r.startV;
  const res = TeckenKontroll.kontaktfel(r);
  for (const m of res.matt) assert.ok(m.mm <= GRANS_MM, `steg ${m.steg}: ${m.mm.toFixed(1)} mm`);
});

// B10 (ovanpå): högerhandens handflata mot vänsterhandens handrygg. Kontaktpunkten ska ligga på
// vänsterhandens rygg (motsatt handflatans normal n), högerhanden ska ligga på ryggsidan och
// ingen led får bli NaN. Ett fall med stilla vänsterhand (V) och ett med rörlig (stegV).
const ovanpa = (tid) => ({ typ: 'kontakt', mot: 'andra', del: 'flata', andraDel: 'rygg', tid });
const OVANPA_STILLA = {
  ord: 'prov-ovanpa', form: 'flat', rikt: 'vänster', vrid: 'ned',
  start: { lage: 'neutral', flytt: [0.02, 0.08, 0] },
  steg: [ovanpa(0.3), { typ: 'håll', tid: 0.2 }],
  V: { form: 'flat', rikt: 'höger', vrid: 'ned', start: { lage: 'neutral', flytt: [0, -0.04, 0] } },
};
const OVANPA_STEGV = {
  ord: 'prov-ovanpa-stegv', hander: 'båda', form: 'flat', rikt: 'vänster', vrid: 'ned',
  start: { lage: 'neutral', flytt: [0.02, 0.08, 0] },
  startV: { lage: 'neutral', flytt: [0, -0.04, 0] },
  stegV: [{ typ: 'håll', tid: 0.2 }, { typ: 'för', hall: 'upp', langd: 0.06, tid: 0.3 }],
  steg: [ovanpa(0.2), ovanpa(0.3)],
};
const arNaN = (p) => [p.W, p.d, p.n].some((v) => v.some((x) => !Number.isFinite(x)));

for (const [namn, r] of [['statisk vänsterhand', OVANPA_STILLA], ['vänsterhand med stegV', OVANPA_STEGV]]) {
  test(`B10 ovanpå (${namn}): handflata mot handrygg, kontaktfel högst 10 mm och inga NaN`, () => {
    assert.deepStrictEqual(valideraRecept(r.ord, r), []);
    const tl = Tecken.kompilera(r);
    for (const p of tl.H.concat(tl.V)) assert.ok(!arNaN(p), `NaN i pose vid t=${p.t}`);
    const res = TeckenKontroll.kontaktfel(r);
    const h = res.matt.filter((m) => m.hand === 'H');
    assert.strictEqual(h.length, r.steg.filter((s) => s.typ === 'kontakt').length, 'varje kontaktsteg mäts');
    for (const m of h) {
      assert.ok(Number.isFinite(m.mm), `steg ${m.steg}: mm är inte ett tal`);
      assert.ok(m.mm <= GRANS_MM, `steg ${m.steg}: ${m.mm.toFixed(1)} mm`);
    }
    // Direkt mätning i slutet av slaget: högerhandens flata mot vänsterhandens rygg.
    const t = tl.slagSlut;
    const ph = Tecken.poseVid(tl.H, t), pv = Tecken.poseVid(tl.V, t);
    const gh = Tecken.handGeom(ph.W, ph.d, ph.n, 1, ph.form), gv = Tecken.handGeom(pv.W, pv.d, pv.n, -1, pv.form);
    const mm = Tecken.V.len(Tecken.V.sub(gh.delar.flata, gv.delar.rygg)) * 1000;
    assert.ok(mm <= GRANS_MM, `flata mot rygg ${mm.toFixed(1)} mm`);
    // Rätt yta: högerhanden ligger på ryggsidan av vänsterhanden (mot -n), inte på handflatesidan.
    assert.ok(Tecken.V.dot(Tecken.V.sub(gh.mitt, gv.mitt), gv.n) < -0.01, 'högerhanden ska ligga på vänsterhandens rygg');
    // Med handflatorna nedåt ligger högerhanden ovanpå, alltså högre än vänsterhanden.
    assert.ok(gh.mitt[1] > gv.mitt[1], 'högerhanden ska ligga ovanpå');
  });
}

test("B10: kontakt mot 'andra' med okänd andraDel eller utan andra hand ger ett svenskt fel, inte NaN", () => {
  const fel = Object.assign({}, OVANPA_STILLA, { steg: [Object.assign(ovanpa(0.3), { andraDel: 'ryg' })] });
  assert.throws(() => Tecken.kompilera(fel), /Okänd handdel på andra handen/);
  const ensam = Object.assign({}, OVANPA_STILLA); delete ensam.V;
  assert.throws(() => Tecken.kompilera(ensam), /kräver två händer/);
});

// B33 (kors): kontaktsteg mot 'andra' med relation 'kors'. Kopia av B10:s testrecept med relation.
// Händernas långaxlar ska korsa varandra (ca 90°) vid kontaktpunkten, utan NaN och utan
// genomträngning enligt kontrollen (B20).
const korsSteg = (tid) => Object.assign(kontakt(tid), { relation: 'kors' });
const KORS = Object.assign({}, RECEPT, { ord: 'prov-kors', steg: [korsSteg(0.25), korsSteg(0.15), korsSteg(0.15), korsSteg(0.3)] });
// Stilla vänsterhand med fingrarna framåt och högerhanden åt vänster, som när man korsar händerna.
const KORS_STILLA = Object.assign({}, OVANPA_STILLA, { ord: 'prov-kors-stilla', steg: [Object.assign(ovanpa(0.3), { relation: 'kors' }), { typ: 'håll', tid: 0.2 }],
  V: Object.assign({}, OVANPA_STILLA.V, { rikt: 'fram' }) });

for (const [namn, r] of [['vänsterhand med stegV', KORS], ['statisk vänsterhand', KORS_STILLA]]) {
  test(`B33 kors (${namn}): validerar, kontaktfel högst 10 mm, inga NaN och korsade axlar`, () => {
    assert.deepStrictEqual(valideraRecept(r.ord, r), []);
    const tl = Tecken.kompilera(r);
    for (const p of tl.H.concat(tl.V)) assert.ok(!arNaN(p), `NaN i pose vid t=${p.t}`);
    const res = TeckenKontroll.kontaktfel(r);
    const h = res.matt.filter((m) => m.hand === 'H');
    assert.strictEqual(h.length, r.steg.filter((s) => s.typ === 'kontakt').length, 'varje kontaktsteg mäts');
    for (const m of h) {
      assert.ok(Number.isFinite(m.mm), `steg ${m.steg}: mm är inte ett tal`);
      assert.ok(m.mm <= GRANS_MM, `steg ${m.steg}: ${m.mm.toFixed(1)} mm`);
    }
    const t = tl.slagSlut;
    const ph = Tecken.poseVid(tl.H, t), pv = Tecken.poseVid(tl.V, t);
    const vinkel = Math.acos(Math.min(1, Math.abs(Tecken.V.dot(ph.d, pv.d)))) * 180 / Math.PI;
    assert.ok(vinkel > 60, `långaxlarna ska korsa varandra, vinkel ${vinkel.toFixed(0)}°`);
  });

  test(`B33 kors (${namn}): hela kontrollen ger inga fel, inte heller genomträngning`, () => {
    const res = TeckenKontroll.kontrolleraTecken(r);
    assert.deepStrictEqual(res.fel.map((f) => f.text || f.typ), []);
  });
}

// B33 (hakning och flatas): kontaktsteg mot 'andra' med relation och vänsterhand i V.
// hakning: krokade fingrar, fingertopparna möts med flatorna mot varandra (toppar mot toppar).
// flatas: fingrarna korsar i fingerplanet med flatorna mot varandra (flata mot flata).
// del och andraDel anges uttryckligen så att kontrollen (B20) mäter samma punkter som motorn.
const RELATIONSFALL = {
  // Motorn sätter 180° (hakning) och 90° (flatas) mellan fingrarna, men bekväm handled (bekvam)
  // vrider sedan varje hand en bit mot underarmen, så den färdiga posen får ett intervall.
  hakning: { form: 'krokfinger', del: 'toppar', andraDel: 'toppar', vinkel: [110, 180],
    H: ['vänster', 'in'], V: ['höger', 'in'] },
  flatas: { form: 'flat', del: 'flata', andraDel: 'flata', vinkel: [60, 120],
    H: ['vänster', 'ned'], V: ['fram', 'upp'] },
};
const relationsRecept = (rel) => {
  const f = RELATIONSFALL[rel];
  const steg = (tid) => ({ typ: 'kontakt', mot: 'andra', relation: rel, del: f.del, andraDel: f.andraDel, tid });
  return {
    ord: 'prov-' + rel, form: f.form, rikt: f.H[0], vrid: f.H[1],
    start: { lage: 'neutral', flytt: [0.04, 0.02, 0] },
    steg: [steg(0.3), { typ: 'håll', tid: 0.2 }],
    V: { form: f.form, rikt: f.V[0], vrid: f.V[1], start: { lage: 'neutral', flytt: [0, 0, 0] } },
  };
};

for (const rel of Object.keys(RELATIONSFALL)) {
  const r = relationsRecept(rel), f = RELATIONSFALL[rel];
  test(`B33 ${rel}: validerar, posen saknar NaN och kontaktfelet är högst 10 mm`, () => {
    assert.deepStrictEqual(valideraRecept(r.ord, r), []);
    const tl = Tecken.kompilera(r);
    for (const p of tl.H.concat(tl.V)) assert.ok(!arNaN(p), `NaN i pose vid t=${p.t}`);
    const res = TeckenKontroll.kontaktfel(r);
    const h = res.matt.filter((m) => m.hand === 'H');
    assert.strictEqual(h.length, 1, 'kontaktsteget mäts');
    for (const m of h) {
      assert.ok(Number.isFinite(m.mm), `steg ${m.steg}: mm är inte ett tal`);
      assert.ok(m.mm <= GRANS_MM, `steg ${m.steg}: ${m.mm.toFixed(1)} mm`);
    }
    // Direkt mätning i slutet av slaget mellan de angivna delarna.
    const t = tl.slagSlut;
    const ph = Tecken.poseVid(tl.H, t), pv = Tecken.poseVid(tl.V, t);
    const gh = Tecken.handGeom(ph.W, ph.d, ph.n, 1, ph.form), gv = Tecken.handGeom(pv.W, pv.d, pv.n, -1, pv.form);
    const mm = Tecken.V.len(Tecken.V.sub(gh.delar[f.del], gv.delar[f.andraDel])) * 1000;
    assert.ok(mm <= GRANS_MM, `${f.del} mot ${f.andraDel}: ${mm.toFixed(1)} mm`);
    // Flatorna vetter mot varandra och fingrarna har relationens vinkel.
    assert.ok(Tecken.V.dot(ph.n, pv.n) < -0.85, 'flatorna ska vetta mot varandra');
    const vinkel = Math.acos(Math.max(-1, Math.min(1, Tecken.V.dot(ph.d, pv.d)))) * 180 / Math.PI;
    assert.ok(vinkel >= f.vinkel[0] && vinkel <= f.vinkel[1], `vinkel mellan fingrarna ${vinkel.toFixed(0)}°`);
  });

  test(`B33 ${rel}: relation utan V ger valideringsfel och ett svenskt fel i motorn, inte NaN`, () => {
    const ensam = Object.assign({}, r); delete ensam.V;
    assert.ok(valideraRecept(ensam.ord, ensam).some((x) => /kräver en vänsterhand/.test(x)));
    assert.throws(() => Tecken.kompilera(ensam), /kräver (kontakt mot 'andra' och )?två händer/);
    const utanAndra = Object.assign({}, r, { steg: [{ typ: 'kontakt', mot: 'haka', relation: rel, tid: 0.25 }] });
    assert.ok(valideraRecept(utanAndra.ord, utanAndra).some((x) => /kräver mot: 'andra'/.test(x)));
  });
}

test('B33: ingen relation kastar längre felet om att den inte är byggd än', () => {
  for (const rel of ['kors', 'hakning', 'flatas']) {
    const r = Object.assign({}, KORS, { steg: [Object.assign(kontakt(0.25), { relation: rel })] });
    assert.doesNotThrow(() => Tecken.kompilera(r), rel);
  }
});

test('B33: okänd relation, relation utan mot andra och relation utan vänsterhand underkänns', () => {
  const fel = Object.assign({}, KORS, { steg: [Object.assign(kontakt(0.25), { relation: 'fel' })] });
  const f1 = valideraRecept(fel.ord, fel);
  assert.ok(f1.some((x) => /okänd relation "fel" \(giltiga: kors, hakning, flatas\)/.test(x)), JSON.stringify(f1));
  const utanAndra = Object.assign({}, KORS, { steg: [{ typ: 'kontakt', mot: 'haka', relation: 'kors', tid: 0.25 }] });
  assert.ok(valideraRecept(utanAndra.ord, utanAndra).some((x) => /kräver mot: 'andra'/.test(x)));
  const ensam = Object.assign({}, KORS_STILLA); delete ensam.V;
  assert.ok(valideraRecept(ensam.ord, ensam).some((x) => /kräver en vänsterhand/.test(x)));
});

// Testaren (sprint 38): utan uttryckliga del och andraDel ska kontrollen (B20) använda samma
// standarddelar per relation som motorn (kors: flata/rygg, hakning: toppar/toppar, flatas: flata/flata).
for (const rel of Object.keys(RELATIONSFALL)) {
  test(`B33 ${rel}: standarddelarna mäts lika i motor och kontroll, kontaktfel högst 10 mm`, () => {
    const r = relationsRecept(rel);
    r.steg = [{ typ: 'kontakt', mot: 'andra', relation: rel, tid: 0.3 }, { typ: 'håll', tid: 0.2 }];
    assert.deepStrictEqual(valideraRecept(r.ord, r), []);
    const h = TeckenKontroll.kontaktfel(r).matt.filter((m) => m.hand === 'H');
    assert.strictEqual(h.length, 1);
    assert.ok(Number.isFinite(h[0].mm) && h[0].mm <= GRANS_MM, `${rel}: ${h[0].mm.toFixed(1)} mm`);
  });
}
