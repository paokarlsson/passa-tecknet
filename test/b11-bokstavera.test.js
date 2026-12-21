// B11: ett ord bokstaveras i jämn takt med handalfabetet. Handalfabetets riktningar är ogranskade utkast.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Tecken = require('../motor/engine.js');
const alfabet = require('../data/handalfabet.json');
const { bokstavera, bokstavsRecept, bokstaverSomSaknas, bokstaverIOrd, TAKT } = require('../motor/bokstavera.js');
const { HANDFORM, kedja } = Tecken;

const ALLA = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ');

test('handalfabetet täcker A–Ö: handform som finns eller listan saknas, aldrig båda', () => {
  for (const b of ALLA) {
    const finns = Object.prototype.hasOwnProperty.call(alfabet.bokstaver, b);
    const saknas = alfabet.saknas.includes(b);
    assert.ok(finns !== saknas, `${b} ska vara antingen i bokstaver eller i saknas`);
    if (finns) {
      const h = alfabet.bokstaver[b];
      assert.ok(HANDFORM[h.form], `${b}: handformen ${h.form} finns inte i motorn`);
      assert.ok(h.rikt && h.vrid, `${b}: riktning saknas`);
    }
  }
  assert.deepEqual(alfabet.saknas, []);
  assert.deepEqual(Object.keys(alfabet.bokstaver).sort(), Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ').sort());
  assert.equal(alfabet.bokstaver.W.form, 'tre');
});

test('ett ord med kända bokstäver blir en tidslinje där alla bokstäver är lika långa', () => {
  const tl = bokstavera('Santos', alfabet);
  assert.deepEqual(tl.bokstaver, ['S', 'A', 'N', 'T', 'O', 'S']);
  assert.equal(tl.delar.length, 6);
  const langder = tl.delar.map((d) => d.slagSlut - d.slagStart);
  for (const l of langder) assert.ok(Math.abs(l - TAKT) < 1e-9, `slaglängd ${l} ska vara ${TAKT}`);
  const avstand = tl.delar.slice(1).map((d, i) => d.slagStart - tl.delar[i].slagStart);
  for (const a of avstand) assert.ok(Math.abs(a - avstand[0]) < 1e-9, 'jämnt avstånd mellan bokstäverna');
  assert.ok(tl.total > tl.slagSlut);
});

test('versaler, gemener och blanksteg ger samma bokstäver; egen takt via val.tid', () => {
  assert.deepEqual(bokstaverIOrd('sAm l'), ['S', 'A', 'M', 'L']);
  const a = bokstavera('malte', alfabet, { tid: 0.3 });
  for (const d of a.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - 0.3) < 1e-9);
  assert.equal(a.takt, 0.3);
});

test('dubbelbokstav syns som en studs men har samma längd', () => {
  const recept = bokstavsRecept('ALLA', alfabet);
  assert.deepEqual(recept[1].steg.map((s) => s.typ), ['håll']);
  assert.deepEqual(recept[2].steg.map((s) => s.hall), ['ned', 'upp']);
  assert.deepEqual(recept[3].steg.map((s) => s.typ), ['håll']);
  const tl = bokstavera('ALLA', alfabet);
  for (const d of tl.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - TAKT) < 1e-9);
  // Handen rör sig under den andra L:s slag
  const andraL = tl.delar[2];
  const hojder = tl.H.filter((n) => n.t >= andraL.slagStart - 1e-6 && n.t <= andraL.slagSlut + 1e-6).map((n) => n.W[1]);
  assert.ok(Math.max(...hojder) - Math.min(...hojder) > 0.01, 'handen ska studsa');
  // Samma recept utan upprepning rör sig inte
  const forsta = tl.delar[1];
  const h1 = tl.H.filter((n) => n.t >= forsta.slagStart - 1e-6 && n.t <= forsta.slagSlut + 1e-6).map((n) => n.W[1]);
  assert.ok(Math.max(...h1) - Math.min(...h1) < 1e-6);
});

test('Åsa, Qvist och Örjan bokstaveras utan fel', () => {
  for (const ord of ['Åsa', 'Qvist', 'Örjan']) {
    const recept = bokstavsRecept(ord, alfabet);
    assert.deepEqual(recept.map((r) => r.ord), bokstaverIOrd(ord));
    for (const r of recept) assert.ok(HANDFORM[r.form], `${r.ord}: handformen ${r.form} finns i motorn`);
    const tl = bokstavera(ord, alfabet);
    for (const d of tl.delar) assert.ok(Math.abs(d.slagSlut - d.slagStart - TAKT) < 1e-9);
  }
  assert.deepEqual(bokstaverSomSaknas('Åsa Qvist Örjan Ä', alfabet), []);
});

test('en okänd bokstav ger ett tydligt fel med fältet saknas', () => {
  assert.throws(() => bokstavera('A7Ö3', alfabet), (e) => {
    assert.match(e.message, /saknas för 7, 3/);
    assert.deepEqual(e.saknas, ['7', '3']);
    return true;
  });
  assert.throws(() => bokstavsRecept('Åke#', alfabet), (e) => e.saknas.includes('#') && !e.saknas.includes('Å'));
  assert.deepEqual(bokstaverSomSaknas('Qojj1o', alfabet), ['1']);
  assert.deepEqual(bokstaverSomSaknas('Malte', alfabet), []);
  assert.throws(() => bokstavsRecept('  ', alfabet), /tomt/);
});

test('handalfabetet skickas alltid in: utan det kastas ett tydligt fel', () => {
  assert.deepEqual(bokstavera('ASK', alfabet).bokstaver, ['A', 'S', 'K']);
  assert.throws(() => bokstavera('ASK'), /handalfabetet saknas/);
  assert.throws(() => bokstavsRecept('ASK', undefined), /handalfabetet saknas/);
});
