// B9: fler lägen på kroppen. axel och höft är fasta lägen; överarm, underarm, handled,
// armbåge och handrygg räknas ur den andra (passiva) armens pose och följer armen.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const MOTOR = path.join(__dirname, '..', 'motor');
const Tecken = require('../motor/engine.js');
const ReceptValidering = require('../motor/validera.js');
const T = Tecken, RV = ReceptValidering;
const LAGE = T.GRUNDFIGUR.lage;

const FASTA = ['axel', 'höft'];
const ARM = ['överarm', 'underarm', 'handled', 'armbåge', 'handrygg'];
const ALLA = FASTA.concat(ARM);
const avst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const topp = (p) => T.handGeom(p.W, p.d, p.n, 1, p.form).delar.toppar;

const medV = (namn) => ({
  ord: 'b9', form: 'flat', rikt: 'upp', vrid: 'vänster',
  V: { form: 'flat', rikt: 'höger', vrid: 'ned', start: { lage: 'neutral' } },
  start: { lage: 'neutral' },
  steg: [{ typ: 'kontakt', mot: namn, del: 'toppar', tid: 0.3 }],
});

test('alla sju lägen finns: axel och höft i LAGE, armlägena i ARMLAGEN', () => {
  for (const k of FASTA) assert.ok(Object.prototype.hasOwnProperty.call(LAGE, k), k);
  assert.deepStrictEqual([...T.ARMLAGEN].sort(), [...ARM].sort());
});

for (const namn of ALLA) {
  test('recept med läget ' + namn + ' validerar och kompilerar (kontakt, start och båge)', () => {
    const recept = [
      medV(namn),
      Object.assign(medV(namn), { V: undefined, start: { kontakt: namn, del: 'toppar' }, steg: [{ typ: 'håll', tid: 0.2 }] }),
      Object.assign(medV(namn), { steg: [{ typ: 'båge', hall: 'upp', till: namn, bukt: 'fram', tid: 0.3 }] }),
      Object.assign(medV(namn), { start: { lage: namn, flytt: [0, 0, 0.05] }, steg: [{ typ: 'håll', tid: 0.2 }] }),
      Object.assign(medV(namn), { V: undefined, hander: 'båda' }),
    ];
    for (const r of recept) {
      if (r.V === undefined) delete r.V;
      assert.deepStrictEqual(RV.valideraRecept('b9', r), [], JSON.stringify(r));
      const tl = T.kompilera(r);
      for (const p of tl.H.concat(tl.V)) assert.ok(p.W.every(Number.isFinite), namn);
    }
  });
}

test('okänt läge ger fortfarande fel i valideringen och i kompilera', () => {
  const r = medV('knä');
  assert.ok(RV.valideraRecept('b9', r).some((f) => /okänt läge 'knä'/.test(f)));
  assert.throws(() => T.kompilera(r), /Okänt läge/);
});

test('axel och höft hamnar på handens sida och speglas för vänsterhanden', () => {
  for (const k of FASTA) {
    const r = T.kompilera(Object.assign(medV(k), { V: undefined, hander: 'båda', start: { kontakt: k, del: 'toppar' }, steg: [{ typ: 'håll', tid: 0.2 }] }));
    const h = topp(T.poseVid(r.H, r.slagStart));
    const v = T.handGeom(...(() => { const p = T.poseVid(r.V, r.slagStart); return [p.W, p.d, p.n, -1, p.form]; })()).delar.toppar;
    assert.ok(avst(h, LAGE[k]) < 1e-6, k + ' höger');
    assert.ok(avst(v, [-LAGE[k][0], LAGE[k][1], LAGE[k][2]]) < 1e-6, k + ' vänster');
  }
  assert.ok(LAGE.höft[1] < LAGE.mage[1] && LAGE.höft[0] < 0);
  assert.ok(LAGE.axel[1] > LAGE.bröst[1] && LAGE.axel[0] < 0);
});

test('höft följer figurens bålbredd', () => {
  assert.ok(Math.abs(T.skapaFigur({ balBredd: 0.25 }).lage.höft[0] + 0.22) < 1e-9);
  assert.ok(Math.abs(T.skapaFigur().lage.höft[0] + 0.17) < 1e-9);
  assert.ok(Math.abs(LAGE.höft[0] + 0.17) < 1e-9, 'grundfiguren har standardbredden');
});

test('armlägena ligger i rätt ordning längs den passiva armen', () => {
  const r = T.kompilera(medV('underarm'));
  const p = T.poseVid(r.V, r.slagStart);
  const S = T.GRUNDFIGUR.axel.V, { E } = T.armbage(S, p.W, -1, p.phi);
  const pkt = Object.fromEntries(ARM.map((k) => [k, T.armLage(k, p, -1)]));
  assert.ok(avst(pkt.överarm, S) < avst(pkt.överarm, p.W), 'överarm närmare axeln');
  assert.ok(avst(pkt.underarm, p.W) < avst(pkt.underarm, S), 'underarm närmare handleden');
  assert.ok(avst(pkt.armbåge, E) < 0.035, 'armbåge vid leden');
  assert.ok(avst(pkt.handled, p.W) < 1e-9, 'handled');
  assert.ok(avst(pkt.handrygg, T.handGeom(p.W, p.d, p.n, -1, p.form).delar.rygg) < 1e-9, 'handrygg');
  assert.throws(() => T.armLage('knä', p, -1), /Okänt armläge/);
});

test('armlägena räknas mot vänsterarmen i vila när receptet saknar vänsterhand', () => {
  for (const namn of ARM) {
    const r = Object.assign(medV(namn), { start: { kontakt: namn, del: 'toppar' }, steg: [{ typ: 'håll', tid: 0.2 }] });
    delete r.V;
    const tl = T.kompilera(r);
    const t = tl.slagStart;
    assert.ok(avst(topp(T.poseVid(tl.H, t)), T.armLage(namn, T.poseVid(tl.V, t), -1)) < 1e-3, namn);
  }
});

test('lägena på den passiva armen följer armen när den rör sig', () => {
  for (const namn of ARM) {
    const r = {
      ord: 'b9', hander: 'båda', form: 'flat', rikt: 'upp', vrid: 'vänster',
      start: { lage: 'neutral' }, startV: { lage: 'neutral' },
      stegV: [{ typ: 'håll', tid: 0.3 }, { typ: 'för', hall: ['upp', 'höger'], langd: 0.12, tid: 0.3 }, { typ: 'håll', tid: 0.3 }],
      steg: [{ typ: 'kontakt', mot: namn, del: 'toppar', tid: 0.3 }, { typ: 'håll', tid: 0.3 }, { typ: 'kontakt', mot: namn, del: 'toppar', tid: 0.3 }],
    };
    assert.deepStrictEqual(RV.valideraRecept('b9', r), []);
    const tl = T.kompilera(r);
    const t1 = tl.slagStart + 0.3, t2 = tl.slagStart + 0.9;
    const m1 = T.armLage(namn, T.poseVid(tl.V, t1), -1), m2 = T.armLage(namn, T.poseVid(tl.V, t2), -1);
    // Överarmen rör sig minst (närmast axeln), resten minst 3 cm.
    assert.ok(avst(m1, m2) > (namn === 'överarm' ? 0.015 : 0.03), namn + ': läget flyttade sig med armen (' + avst(m1, m2).toFixed(3) + ' m)');
    assert.ok(avst(topp(T.poseVid(tl.H, t1)), m1) < 1e-3, namn + ': handen når läget före rörelsen');
    assert.ok(avst(topp(T.poseVid(tl.H, t2)), m2) < 1e-3, namn + ': handen når läget efter rörelsen');
  }
});
