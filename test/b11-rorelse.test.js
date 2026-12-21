// B11: J och Z har rörelse i handalfabetet och tar ändå lika lång tid som övriga bokstäver.
// Banorna är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../motor/engine.js');
const alfabet = require('../data/handalfabet.json');
const { bokstavera, bokstavsRecept, TAKT } = require('../motor/bokstavera.js');

const rorelseUnderSlag = (tl, d) => {
  const n = tl.H.filter((p) => p.t >= d.slagStart - 1e-6 && p.t <= d.slagSlut + 1e-6);
  const spann = (k) => Math.max(...n.map((p) => p.W[k])) - Math.min(...n.map((p) => p.W[k]));
  return Math.hypot(spann(0), spann(1), spann(2));
};

test('J och Z finns i bokstaver, inte i saknas, och är markerade som ogranskade utkast', () => {
  for (const b of ['J', 'Z']) {
    assert.ok(alfabet.bokstaver[b], `${b} saknas i bokstaver`);
    assert.ok(!alfabet.saknas.includes(b), `${b} står kvar i saknas`);
    assert.ok(Array.isArray(alfabet.bokstaver[b].rorelse) && alfabet.bokstaver[b].rorelse.length > 0);
  }
  assert.deepEqual(alfabet.saknas, ['Q', 'Å', 'Ä', 'Ö']);
  assert.match(alfabet.anmarkning, /J och Z/);
  assert.match(alfabet.anmarkning, /ogranskade/);
});

test('Bokstavera("JAZZ") ger en tidslinje utan fel där J och Z rör sig lika länge som A', () => {
  const tl = bokstavera('JAZZ', alfabet);
  assert.deepEqual(tl.bokstaver, ['J', 'A', 'Z', 'Z']);
  assert.equal(tl.delar.length, 4);
  for (const d of tl.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - TAKT) < 1e-9, 'lika långa');
  const langdA = tl.delar[1].slagSlut - tl.delar[1].slagStart;
  assert.ok(rorelseUnderSlag(tl, tl.delar[1]) < 1e-6, 'A står still');
  for (const i of [0, 2, 3]) {
    const d = tl.delar[i];
    assert.ok(Math.abs(d.slagSlut - d.slagStart - langdA) < 1e-9);
    assert.ok(rorelseUnderSlag(tl, d) > 0.03, `${tl.bokstaver[i]} (del ${i}) ska röra sig`);
  }
});

test('rörelsens tider skalas till egen takt och steg utan tid delar lika', () => {
  const tl = bokstavera('JZ', alfabet, { tid: 0.9 });
  for (const d of tl.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - 0.9) < 1e-9);
  const eget = { bokstaver: { X: { form: 'D', rikt: 'upp', vrid: 'fram', rorelse: [{ typ: 'för', hall: 'ned' }, { typ: 'för', hall: 'höger' }] } }, saknas: [] };
  const [r] = bokstavsRecept('x', eget, { tid: 0.6 });
  assert.deepEqual(r.steg.map((s) => s.tid), [0.3, 0.3]);
  // Receptet i alfabetet ändras inte
  assert.equal(eget.bokstaver.X.rorelse[0].tid, undefined);
});

test('bokstäver utan rörelse hålls fortfarande still', () => {
  const [a] = bokstavsRecept('A', alfabet);
  assert.deepEqual(a.steg, [{ typ: 'håll', tid: TAKT }]);
});
