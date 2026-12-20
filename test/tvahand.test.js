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
