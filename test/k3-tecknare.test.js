// K3: tecknaren byts för varje tecken i spelet och i pluggläget på alla nivåer.
// nastaTecknare i motor/utseende.js väljer bland förvalen plus slumpade tecknare och
// ger aldrig samma tecknare två gånger i rad.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

require('../motor/utseende.js');
const U = globalThis.TeckenUtseende;
const S = require('../app/spel.js');

const las = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

/** Seedad slump (mulberry32), så att testet är reproducerbart. */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function serie(n, slump) {
  const ut = [];
  let forra = null;
  for (let i = 0; i < n; i++) { forra = U.nastaTecknare(forra, slump); ut.push(forra); }
  return ut;
}

test('K3: tio tecken ger minst fem olika tecknare och aldrig samma två i rad', () => {
  for (const seed of [1, 2, 3, 42, 59, 1234]) {
    const s = serie(10, mulberry32(seed));
    const id = s.map((u) => u.id);
    assert.ok(new Set(id).size >= 5, `seed ${seed}: ${id.join(', ')}`);
    for (let i = 1; i < s.length; i++) {
      assert.notStrictEqual(id[i], id[i - 1], `seed ${seed}: samma id i rad`);
      assert.notStrictEqual(U.tecknarNyckel(s[i]), U.tecknarNyckel(s[i - 1]), `seed ${seed}: samma utseende i rad`);
    }
  }
});

test('K3: poolen är förvalen plus slumpade tecknare (id slump-<n>), och objekten går att lösa', () => {
  const s = serie(200, mulberry32(7));
  const namn = new Set(U.FORVAL.map((f) => f.namn));
  const forval = s.filter((u) => namn.has(u.id)), slumpade = s.filter((u) => /^slump-\d+$/.test(u.id));
  assert.strictEqual(forval.length + slumpade.length, s.length);
  assert.ok(forval.length > 40 && slumpade.length > 40, `förval ${forval.length}, slumpade ${slumpade.length}`);
  for (const u of s) {
    const l = U.los(u);
    assert.ok(l.farg && l.matt, `los ${u.id}`);
  }
  // förvalen ändras inte av valet
  assert.ok(U.FORVAL.every((f) => !('id' in f)));
});

test('K3: fungerar utan slumpfunktion och utan föregående tecknare', () => {
  const u = U.nastaTecknare();
  assert.ok(u && typeof u.id === 'string');
  const v = U.nastaTecknare(u);
  assert.notStrictEqual(v.id, u.id);
});

test('K3: även en slump som alltid ger samma tal ger en annan tecknare än förra', () => {
  const fast = () => 0.1; // alltid förval nr 1 → reserven måste välja ett annat
  const a = U.nastaTecknare(null, fast);
  const b = U.nastaTecknare(a, fast);
  assert.notStrictEqual(a.id, b.id);
  assert.notStrictEqual(U.tecknarNyckel(a), U.tecknarNyckel(b));
});

test('K3: spel.js sätter tecknaren blandad på alla nivåer', () => {
  const omfang = require('../data/omfang.json');
  assert.ok(S.SVARIGHET.length > 0);
  for (const r of S.SVARIGHET) assert.strictEqual(r.tecknare, 'blandad', `nivå ${r.niva}`);
  for (const r of S.svarighetTabell ? S.svarighetTabell(omfang) : []) assert.strictEqual(r.tecknare, 'blandad');
  for (const niva of omfang.nivaer.map((n) => n.niva)) assert.strictEqual(S.svarighetForNiva(niva, omfang).tecknare, 'blandad');
  assert.doesNotMatch(las('app/spel.js'), /tecknare: a >= 0\.5/);
});

test('K3: spelet och pluggläget anropar nastaTecknare vid varje nytt tecken', () => {
  const index = las('app/index.html');
  assert.match(index, /U\.nastaTecknare\(forraTecknare\)/);
  const visaFraga = index.match(/function visaFraga\(f\) \{[\s\S]*?\n  \}/)[0];
  assert.match(visaFraga, /bytTecknare\(\)/);
  assert.doesNotMatch(index, /F\[0\]|F\[Math\.floor/);

  const plugg = las('app/plugg.html');
  assert.match(plugg, /U\.nastaTecknare\(forraTecknare\)/);
  const visaKort = plugg.match(/function visaKort\(\) \{[\s\S]*?\n    \}/)[0];
  assert.match(visaKort, /bytTecknare\(\)/);
  assert.doesNotMatch(plugg, /F\[0\]/);
  // F8: feedbacken skickar den aktuella tecknarens id
  assert.match(plugg, /tecknare: forraTecknare \? \(forraTecknare\.id/);
});

test('K3 (testaren): tidslinjerna kompileras om efter varje tecknarbyte, eftersom måtten följer tecknaren', () => {
  // Utan omkompilering spelas en tidslinje byggd för förra tecknarens mått (sattFigur) upp på den nya,
  // och händerna kan hamna fel mot huvud och kropp (motor/index.html kompilerar om på samma sätt).
  const index = las('app/index.html');
  const byt = index.match(/function bytTecknare\(\) \{[\s\S]*?\n  \}/)[0];
  assert.match(byt, /scen\.utseende\(forraTecknare\)[\s\S]*tidslinjer\[id\] = Tecken\.kompilera/);
  const plugg = las('app/plugg.html');
  const byt2 = plugg.match(/function bytTecknare\(\) \{[\s\S]*?\n    \}/)[0];
  assert.match(byt2, /delete tidslinjer\[k\]/);
  assert.ok(plugg.indexOf('const tidslinjer = {}') < plugg.indexOf('    bytTecknare();'), 'tidslinjer finns innan första bytet');
});
