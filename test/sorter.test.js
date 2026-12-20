'use strict';
// H4: ramverket för sorter som ändrar visningen (app/sorter.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const Sorter = require('../app/sorter.js');
const S = require('../app/spel.js');

test('vanlig ger neutral visning', () => {
  for (const t of [0, 1, 5, 100]) {
    assert.deepEqual(Sorter.visningFor('vanlig', t, S.skapaSlump(1)), { spegel: false, vinkel: 0, fart: 1 });
  }
});

test('spegeln ger samma vy för samma frö', () => {
  for (let fro = 1; fro <= 20; fro++) {
    const a = Sorter.visningFor('spegeln', 0, S.skapaSlump(fro));
    const b = Sorter.visningFor('spegeln', 3, S.skapaSlump(fro));
    assert.deepEqual(a, b);
    assert.deepEqual(Sorter.valjSpegelVy(S.skapaSlump(fro)), Sorter.valjSpegelVy(S.skapaSlump(fro)));
  }
});

test('spegeln ger vänsterhänt eller från sidan, och båda förekommer över frön 1..20', () => {
  const sett = new Set();
  for (let fro = 1; fro <= 20; fro++) {
    const v = Sorter.visningFor('spegeln', 0, S.skapaSlump(fro));
    assert.equal(v.fart, 1);
    if (v.spegel) {
      assert.equal(v.vinkel, 0);
      sett.add('vänsterhänt');
    } else {
      assert.equal(v.vinkel, 90);
      sett.add('från sidan');
    }
  }
  assert.deepEqual([...sett].sort(), ['från sidan', 'vänsterhänt']);
});

test('snabbare: fartkurvan börjar i kvarts fart och fördubblas var 4:e sekund', () => {
  assert.equal(Sorter.START_FART, 0.25);
  assert.equal(Sorter.FORDUBBLING, 4);
  const fart = (t) => Sorter.visningFor('snabbare', t).fart;
  assert.equal(fart(0), 0.25);
  assert.equal(fart(4), 0.5);
  assert.equal(fart(8), 1);
  const v = Sorter.visningFor('snabbare', 2);
  assert.equal(v.spegel, false);
  assert.equal(v.vinkel, 0);
});

test('snabbare: taket är normal fart', () => {
  assert.equal(Sorter.visningFor('snabbare', 8).fart, 1);
  assert.equal(Sorter.visningFor('snabbare', 100).fart, 1);
  assert.equal(Sorter.visningFor('snabbare', 1e6).fart, 1);
});

test('snabbare: farten stiger monotont', () => {
  let forra = 0;
  for (let t = 0; t <= 12; t += 0.25) {
    const f = Sorter.visningFor('snabbare', t).fart;
    assert.ok(f >= forra, `farten sjönk vid t=${t}`);
    assert.ok(f > 0 && f <= 1);
    forra = f;
  }
});

test('okänd sort kastar ett fel med svensk text', () => {
  assert.throws(() => Sorter.hamtaSort('finns-inte'), /Okänd sort: finns-inte/);
  assert.throws(() => Sorter.visningFor('finns-inte', 0), /Okänd sort/);
  assert.throws(() => Sorter.hamtaSort(undefined), /Okänd sort/);
  assert.throws(() => Sorter.hamtaSort('toString'), /Okänd sort/);
});

test('alla sorter har id, namn och beskrivning på svenska och en visningsfunktion', () => {
  const ids = Object.keys(Sorter.SORTER);
  assert.deepEqual(ids.sort(), ['snabbare', 'spegeln', 'vanlig']);
  for (const id of ids) {
    const sort = Sorter.hamtaSort(id);
    assert.equal(sort.id, id);
    assert.equal(typeof sort.namn, 'string');
    assert.ok(sort.namn.length > 0);
    assert.equal(typeof sort.beskrivning, 'string');
    assert.ok(sort.beskrivning.length > 10);
    assert.doesNotMatch(sort.beskrivning, /\b(the|and|mirror|faster)\b/i);
    assert.equal(typeof sort.visning, 'function');
    const v = sort.visning(0, S.skapaSlump(7));
    assert.equal(typeof v.spegel, 'boolean');
    assert.equal(typeof v.vinkel, 'number');
    assert.equal(typeof v.fart, 'number');
  }
  assert.equal(Sorter.hamtaSort('spegeln').namn, 'Spegeln');
  assert.equal(Sorter.hamtaSort('snabbare').namn, 'Snabbare och snabbare');
});

// Testaren (sprint 67): kantfall för fartkurvan och spegelns lottning.
test('snabbare: negativ, saknad eller ogiltig tid ger startfarten', () => {
  for (const t of [-5, NaN, undefined, Infinity, -Infinity, '3']) {
    assert.equal(Sorter.snabbareFart(t), Sorter.START_FART, String(t));
  }
  assert.equal(Sorter.snabbareFart(2), 0.25 * Math.SQRT2);
});

test('spegeln: slumpvärdets gräns 0.5 delar vyerna och svaret är en egen kopia', () => {
  assert.equal(Sorter.valjSpegelVy(() => 0).namn, 'vänsterhänt');
  assert.equal(Sorter.valjSpegelVy(() => 0.4999).namn, 'vänsterhänt');
  assert.equal(Sorter.valjSpegelVy(() => 0.5).namn, 'från sidan');
  assert.equal(Sorter.valjSpegelVy(() => 0.9999).namn, 'från sidan');
  const v = Sorter.valjSpegelVy(() => 0);
  v.spegel = false;
  assert.equal(Sorter.SPEGEL_VYER[0].spegel, true, 'SPEGEL_VYER ändras inte av den som anropar');
  assert.ok(Object.isFrozen(Sorter.SORTER));
  const utan = Sorter.visningFor('spegeln', 0);
  assert.ok(Sorter.SPEGEL_VYER.some((x) => x.spegel === utan.spegel && x.vinkel === utan.vinkel));
});
