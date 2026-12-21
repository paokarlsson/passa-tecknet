// D6: rytm och pauser i meningsformatet (motor/mening.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../motor/engine.js');
const T = globalThis.Tecken;
const Mening = require('../motor/mening.js');
const data = require('../data/meningar.json');

const avst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const mening = (extra) => Object.assign({ id: 'r', svenska: 'Jag dricker kaffe, du äter.', tecken: ['jag', 'kaffe', 'dricka', 'du', 'äta'] }, extra);
// Hur länge högerhanden står still efter tecknets slagslut.
function hall(tl, i) {
  const b = tl.delar[i].slagSlut, W = T.poseVid(tl.H, b).W;
  let t = b;
  while (t < tl.total && avst(T.poseVid(tl.H, t + 0.005).W, W) < 1e-4) t += 0.005;
  return t - b;
}

test('D6: en paus ger längre tid mellan de två tecknen', () => {
  const utan = Mening.tidslinje(mening({ paus: [], slut: 0 }));
  const med = Mening.tidslinje(mening({ paus: [{ fore: 3, tid: 0.4 }], slut: 0 }));
  const glapp = (tl) => tl.delar[3].slagStart - tl.delar[2].slagSlut;
  assert.ok(Math.abs(glapp(med) - glapp(utan) - 0.4) < 1e-9, `${glapp(med)} mot ${glapp(utan)}`);
  assert.ok(Math.abs(med.total - utan.total - 0.4) < 1e-9);
  // Tecknen före pausen påverkas inte, och handen står still under pausen.
  for (let i = 0; i < 3; i++) assert.equal(med.delar[i].slagSlut, utan.delar[i].slagSlut);
  assert.ok(hall(med, 2) >= hall(utan, 2) + 0.4 - 0.006, `håll ${hall(med, 2)} mot ${hall(utan, 2)}`);
  // Andra mellanrum är oförändrade.
  const g1 = (tl) => tl.delar[1].slagStart - tl.delar[0].slagSlut;
  assert.ok(Math.abs(g1(med) - g1(utan)) < 1e-9);
  assert.deepEqual(med.rytm.paus, [{ fore: 3, tid: 0.4 }]);
});

test('D6: sista tecknet hålls längre än samma tecken mitt i meningen', () => {
  const m = { id: 's', svenska: 'Kaffe, jag, kaffe.', tecken: ['kaffe', 'jag', 'kaffe'], paus: [] };
  const tl = Mening.tidslinje(m);
  const mitt = Mening.tidslinje({ id: 's2', svenska: 'Jag kaffe jag.', tecken: ['jag', 'kaffe', 'jag'], paus: [] });
  assert.ok(hall(tl, 2) > hall(mitt, 1) + 0.2, `slut ${hall(tl, 2)} mot mitt ${hall(mitt, 1)}`);
  // Standardvärdet ger ett längre slut än slut: 0.
  const kort = Mening.tidslinje(Object.assign({}, m, { slut: 0 }));
  assert.ok(hall(tl, 2) >= hall(kort, 2) + Mening.SLUT - 0.006);
  const lang = Mening.tidslinje(Object.assign({}, m, { slut: 0.6 }));
  assert.ok(hall(lang, 2) > hall(tl, 2) + 0.3);
});

test('D6: standard ger paus före sista tecknet när inget anges', () => {
  const std = Mening.tidslinje(mening());
  const utan = Mening.tidslinje(mening({ paus: [], slut: 0 }));
  assert.deepEqual(std.rytm, { paus: [{ fore: 4, tid: Mening.PAUS }], slut: Mening.SLUT });
  const glapp = (tl, i) => tl.delar[i].slagStart - tl.delar[i - 1].slagSlut;
  assert.ok(Math.abs(glapp(std, 4) - glapp(utan, 4) - Mening.PAUS) < 1e-9);
  assert.ok(Math.abs(glapp(std, 2) - glapp(utan, 2)) < 1e-9);
  assert.ok(Math.abs(std.total - utan.total - Mening.PAUS - Mening.SLUT) < 1e-9);
  // Två tecken: ingen standardpaus, bara längre slut.
  assert.deepEqual(Mening.rytm({ tecken: ['du', 'trött'] }).paus, []);
});

test('D6: ogiltiga pausvärden avvisas', () => {
  const fall = [
    [{ paus: 'kort' }, /paus: måste vara en lista/],
    [{ paus: [0.3] }, /paus\[0\]: måste vara ett objekt/],
    [{ paus: [{ fore: 0, tid: 0.3 }] }, /paus\[0\]\.fore/],
    [{ paus: [{ fore: 5, tid: 0.3 }] }, /paus\[0\]\.fore/],
    [{ paus: [{ fore: 1.5, tid: 0.3 }] }, /paus\[0\]\.fore/],
    [{ paus: [{ fore: 2, tid: 0 }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2, tid: -0.2 }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2, tid: 5 }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2, tid: '0.3' }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2, tid: NaN }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2 }] }, /paus\[0\]\.tid/],
    [{ paus: [{ fore: 2, tid: 0.2, langd: 1 }] }, /paus\[0\]\.langd: okänt fält/],
    [{ paus: [{ fore: 2, tid: 0.2 }, { fore: 2, tid: 0.3 }] }, /paus\[1\]\.fore: det finns redan/],
    [{ slut: -0.1 }, /slut: måste/],
    [{ slut: 3 }, /slut: måste/],
    [{ slut: 'lång' }, /slut: måste/],
  ];
  for (const [extra, re] of fall) {
    const m = mening(extra);
    const fel = Mening.valideraMening(m);
    assert.ok(fel.some((f) => re.test(f)), `${JSON.stringify(extra)}: ${fel.join(' | ')}`);
    assert.throws(() => Mening.tidslinje(m), /Ogiltig mening/);
  }
  assert.deepEqual(Mening.valideraMening(mening({ paus: [{ fore: 2, tid: 0.3 }, { fore: 4, tid: 1 }], slut: 0 })), []);
});

test('D6: meningar.json har meningar med paus och slut, och formatet är beskrivet', () => {
  const med = data.meningar.filter((m) => m.paus !== undefined || m.slut !== undefined);
  assert.ok(med.length >= 2, `bara ${med.length}`);
  assert.ok(med.some((m) => Array.isArray(m.paus) && m.paus.length));
  for (const m of med) {
    assert.deepEqual(Mening.valideraMening(m), [], m.id);
    assert.ok(Number.isFinite(Mening.tidslinje(m).total));
  }
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'meningsformat.md'), 'utf8');
  assert.match(doc, /## Rytm och pauser/);
  for (const ord of ['paus', 'slut', 'fore', 'tid']) assert.ok(doc.includes('`' + ord + '`'), ord);
});
