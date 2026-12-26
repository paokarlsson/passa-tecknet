// B11: Y, Å, Ä och Ö har rörelse i det svenska handalfabetet och tar ändå lika lång tid som övriga bokstäver.
// J och Z står still: rörelsen i dem hör till det amerikanska alfabetet. Banorna är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const alfabet = require('../data/handalfabet.json');
const { bokstavera, bokstavsRecept, TAKT } = require('../motor/bokstavera.js');

const rorelseUnderSlag = (tl, d) => {
  const n = tl.H.filter((p) => p.t >= d.slagStart - 1e-6 && p.t <= d.slagSlut + 1e-6);
  const spann = (k) => Math.max(...n.map((p) => p.W[k])) - Math.min(...n.map((p) => p.W[k]));
  return Math.hypot(spann(0), spann(1), spann(2));
};

const MED_RORELSE = ['Y', 'Å', 'Ä', 'Ö'];

test('bara Y, Å, Ä och Ö har rörelse, och alfabetet är märkt som ogranskat utkast', () => {
  const med = Object.keys(alfabet.bokstaver).filter((b) => alfabet.bokstaver[b].rorelse);
  assert.deepEqual(med, MED_RORELSE);
  for (const b of med) assert.ok(Array.isArray(alfabet.bokstaver[b].rorelse) && alfabet.bokstaver[b].rorelse.length > 0);
  assert.deepEqual(alfabet.saknas, []);
  assert.match(alfabet.anmarkning, /Ogranskat utkast/);
});

test('Bokstavera("YAÅÄÖ") ger en tidslinje utan fel där bokstäverna med rörelse är lika långa som A', () => {
  const tl = bokstavera('YAÅÄÖ', alfabet);
  assert.deepEqual(tl.bokstaver, ['Y', 'A', 'Å', 'Ä', 'Ö']);
  for (const d of tl.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - TAKT) < 1e-9, 'lika långa');
  assert.ok(rorelseUnderSlag(tl, tl.delar[1]) < 1e-6, 'A står still');
  for (const i of [0, 2, 3, 4]) assert.ok(rorelseUnderSlag(tl, tl.delar[i]) > 0.02, `${tl.bokstaver[i]} ska röra sig`);
});

test('Ä förs åt höger och Ö uppåt, så att de skiljer sig från A och O', () => {
  const fram = (b, k) => {
    const tl = bokstavera(b, alfabet), [d] = tl.delar;
    const n = tl.H.filter((p) => p.t >= d.slagStart - 1e-6 && p.t <= d.slagSlut + 1e-6);
    return n[n.length - 1].W[k] - n[0].W[k];
  };
  assert.ok(fram('Ä', 0) < -0.03, 'höger för tecknaren är minus i x');
  assert.ok(fram('Ö', 1) > 0.03);
});

test('rörelsens tider skalas till egen takt och steg utan tid delar lika', () => {
  const tl = bokstavera('YÄ', alfabet, { tid: 0.9 });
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

// Formbeskrivningarna i Svenskt teckenspråkslexikon, Stockholms universitet (CC BY-NC-SA 4.0): handform,
// riktning och handflata för varje bokstav. Handformen är motorns token för lexikonets handform.
const LEXIKON = {
  A: 'A upp vänster', B: 'tum vänster in', C: 'S fram upp', D: 'tumInne upp vänster', E: 'E upp vänster',
  F: 'F upp vänster', G: 'knuten upp vänster', H: 'ring upp vänster', I: 'I upp vänster', J: 'flat upp vänster',
  K: 'K upp vänster', L: 'pek upp vänster', M: 'M fram ned', N: 'N fram ned', O: 'O upp vänster',
  P: 'ring ned vänster', Q: 'tum vänster fram', R: 'lang fram ned', S: 'S upp vänster', T: 'L vänster in',
  U: 'N upp in', V: 'V upp in', W: 'tre upp in', X: 'X fram ned', Y: 'flat vänster upp', Z: 'pek fram upp',
  Å: 'A upp vänster', Ä: 'A upp vänster', Ö: 'O vänster in',
};
const mest = (v) => [].concat(v).sort((a, b, l = [].concat(v)) => l.filter((x) => x === b).length - l.filter((x) => x === a).length)[0];

test('varje bokstav följer lexikonets beskrivning av det svenska handalfabetet', () => {
  for (const [b, h] of Object.entries(alfabet.bokstaver)) {
    assert.equal(`${h.form} ${mest(h.rikt)} ${mest(h.vrid)}`, LEXIKON[b], b);
    assert.match(h.lex, /^\d{5}$/, `${b}: lexikonets id`);
  }
});

test('handen hålls i brösthöjd, högre än i neutralläget', () => {
  assert.equal(alfabet.lage, 'neutralhög');
  assert.equal(bokstavsRecept('A', alfabet)[0].start.lage, 'neutralhög');
  assert.equal(bokstavsRecept('A', { bokstaver: alfabet.bokstaver })[0].start.lage, 'neutral');
});
