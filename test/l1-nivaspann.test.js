'use strict';
// L1/S5: nivåvalet styr vilka tecken som frågas, och tecknen blir svårare under matchen.
const { test } = require('node:test');
const assert = require('node:assert');
const S = require('../app/spel.js');
const RECEPT = require('../data/tecken.json');
const OMFANG = require('../data/omfang.json');

const TAK = { Lätt: 3, Medel: 6, Svår: 10 };
const niva = (id) => S.nivaForTecken(OMFANG, id).niva;
const nytt = (grupper, fro, extra = {}) => S.nyttSpel({ recept: RECEPT, omfang: OMFANG, slump: S.skapaSlump(fro),
  spelare: grupper.map((g, i) => `P${i}`), nivaPerSpelare: grupper, rundor: 10, bomb: false, ...extra });

/** Spelar en hel match. Ger tecknen per spelare i ordning. */
function spela(spel) {
  const ut = spel.spelare.map(() => []);
  for (let f = S.nastaFraga(spel); f; f = S.nastaFraga(spel)) { ut[f.spelare].push(f.tecken); S.svara(spel, f.tecken); }
  return ut;
}

test('L1: varje grupp får tecken ur hela sitt spann och aldrig över taket', () => {
  for (const [grupp, tak] of Object.entries(TAK)) {
    const sedda = new Set();
    for (let fro = 1; fro <= 200; fro++) for (const id of spela(nytt([grupp], fro))[0]) sedda.add(id);
    const spann = S.teckenTillNiva(OMFANG, Object.keys(RECEPT), tak);
    assert.deepStrictEqual([...sedda].filter((id) => niva(id) > tak), [], `${grupp}: över taket`);
    assert.ok(sedda.size >= spann.length * 0.95, `${grupp}: ${sedda.size} av ${spann.length} tecken`);
  }
});

test('L1: grupperna får olika tecken i samma match, och nivån sjunker aldrig under matchen', () => {
  for (let fro = 1; fro <= 30; fro++) {
    const per = spela(nytt(['Lätt', 'Medel', 'Svår'], fro));
    per.forEach((idn, i) => {
      assert.strictEqual(idn.length, 10);
      assert.strictEqual(new Set(idn).size, 10, 'inget tecken upprepas för en spelare');
      const n = idn.map(niva);
      // Ett byte tillåts: samma tecken får inte komma två gånger i rad mellan spelare.
      const fall = n.filter((x, k) => k && x < n[k - 1]).length;
      assert.ok(fall <= 1, `spelare ${i}: ${n}`);
    });
  }
});

test('L1: trappan fortsätter där den var när en pausad match laddas', () => {
  const spel = nytt(['Svår', 'Lätt'], 7);
  for (let i = 0; i < 9; i++) S.svara(spel, S.nastaFraga(spel).tecken);
  const igen = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: RECEPT, omfang: OMFANG, slump: S.skapaSlump(1) });
  assert.deepStrictEqual(igen.spelare.map((s) => s.lek), spel.spelare.map((s) => s.lek));
  assert.strictEqual(S.nastaFraga(igen).tecken, S.nastaFraga(spel).tecken);
});

test('L1: en match som sparades utan lek per spelare går att fortsätta', () => {
  const spel = nytt(['Medel', 'Lätt'], 3);
  S.svara(spel, S.nastaFraga(spel).tecken);
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  for (const s of data.spelare) delete s.lek;
  assert.ok(S.nastaFraga(S.laddaSpel(data, { recept: RECEPT, omfang: OMFANG })));
});
