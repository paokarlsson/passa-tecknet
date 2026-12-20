// H11: en helt ny, slumpad tecknare. U.slumpa(frö) bygger en okänd tecknare ur ett frö
// (mulberry32): samma frö ger samma tecknare, olika frön olika. Kroppsmåtten hålls inom
// de förvalda tecknarnas intervall (exakt ett förvals mått, kroppsmallen), så att alla recept klarar geometrispärren (B19) även
// med slumpade tecknare. nastaTecknare (spelet och pluggläget) ger ungefär var tredje gång
// en slumpad tecknare med nytt frö per visning.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
require(path.join(MOTOR, 'kontroll.js'));
const { Tecken: T, TeckenRecept: R, TeckenUtseende: U, TeckenKontroll: K } = globalThis;

test('H11: samma frö ger samma tecknare och samma mått', () => {
  for (const fro of [0, 1, 60, 123456, 4294967295]) {
    const a = U.slumpa(fro), b = U.slumpa(fro);
    assert.deepStrictEqual(a, b, `frö ${fro}`);
    assert.deepStrictEqual(U.los(a).matt, U.los(b).matt);
    assert.strictEqual(a.namn, 'Okänd tecknare');
    assert.strictEqual(a.fro, fro >>> 0);
  }
});

test('H11: två visningar (två frön) ger olika tecknare', () => {
  assert.notDeepStrictEqual(U.slumpa(1), U.slumpa(2));
  assert.notStrictEqual(U.tecknarNyckel(U.slumpa(1)), U.tecknarNyckel(U.slumpa(2)));
  // 50 frön ger många olika utseenden och flera olika kroppar
  const mallar = new Set(), nycklar = new Set(), farger = new Set();
  for (let i = 0; i < 50; i++) {
    const u = U.slumpa(1000 + i);
    mallar.add(u.kroppsmall);
    nycklar.add(U.tecknarNyckel(u));
    farger.add(JSON.stringify(U.los(u).farg));
  }
  assert.ok(nycklar.size >= 45, `${nycklar.size} olika utseenden`);
  assert.ok(farger.size >= 45, `${farger.size} olika färgsättningar`);
  assert.ok(mallar.size >= 5, `${mallar.size} olika kroppar`);
});

test('H11: slumpade mått ligger inom förvalens intervall och objektet går att lösa', () => {
  const I = U.intervall();
  for (let i = 0; i < 200; i++) {
    const u = U.slumpa(i * 7919);
    const l = U.los(u);
    assert.ok(l.farg && l.kropp && l.ansikte, `los frö ${u.fro}`);
    for (const [k, [lo, hi]] of Object.entries(I)) {
      const v = l.matt[k];
      assert.ok(Number.isFinite(v) && v >= lo - 1e-12 && v <= hi + 1e-12, `frö ${u.fro}: ${k}=${v} utanför [${lo}, ${hi}]`);
    }
    assert.ok(U.FORVAL.some((f) => f.namn === u.kroppsmall), `kroppsmall ${u.kroppsmall}`);
    // kroppsmallen har samma kön eller ålder som den slumpade tecknaren
    const mall = Object.assign({}, U.STANDARD, U.FORVAL.find((f) => f.namn === u.kroppsmall));
    assert.ok(mall.kon === u.kon || mall.alder === u.alder, `frö ${u.fro}: mall ${u.kroppsmall}`);
  }
});

test('H11: slumpa fungerar som förut med slumpfunktion och utan argument', () => {
  const u = U.slumpa(U.mulberry32(5));
  assert.ok(!('kroppsmall' in u) && !('namn' in u));
  assert.ok(U.los(U.slumpa()).matt);
});

test('H11: nastaTecknare ger okända tecknare med nytt frö per visning', () => {
  const slump = U.mulberry32(60);
  let forra = null;
  const okanda = [];
  for (let i = 0; i < 150; i++) {
    const u = U.nastaTecknare(forra, slump);
    if (forra) assert.notStrictEqual(u.id, forra.id);
    if (/^slump-/.test(u.id)) okanda.push(u);
    forra = u;
  }
  // ungefär var tredje gång
  assert.ok(okanda.length > 30 && okanda.length < 75, `${okanda.length} okända av 150`);
  for (const u of okanda) assert.strictEqual(u.namn, 'Okänd tecknare');
  assert.strictEqual(new Set(okanda.map((u) => u.fro)).size, okanda.length, 'nytt frö varje gång');
});

test('H11: 50 slumpade tecknare × alla recept ger 0 fel på räckvidd, handled och fart', () => {
  const start = Date.now();
  const recept = Object.entries(R);
  const fel = [];
  let antal = 0;
  try {
    for (let i = 0; i < 50; i++) {
      const u = U.slumpa(0x6011 + i * 104729);
      T.sattFigur(U.los(u).matt);
      for (const [id, r] of recept) {
        for (const k of ['rackvidd', 'handled', 'fart']) {
          const res = K[k](r);
          for (const f of res.fel) fel.push(`frö ${u.fro}/${id}: ${f.typ} ${f.hand} ${f.varde.toFixed(3)} vid ${f.t.toFixed(3)} s`);
        }
        antal++;
      }
    }
  } finally {
    T.sattFigur();
  }
  assert.strictEqual(antal, recept.length * 50);
  assert.deepStrictEqual(fel, []);
  // samma tidsgräns per kombination som kontroll.test.js
  const ms = Date.now() - start, grans = Math.max(3000, antal * 10);
  assert.ok(ms < grans, `tog ${ms} ms för ${antal} kombinationer (gräns ${grans} ms)`);
});

// Testaren sprint 60: den ritade kroppen (los().kropp, render3d) och rörelsemåtten (los().matt,
// sattFigur och kontrollerna) ska vara samma kropp. Annars går handen in i en ritad rundare
// mage eller bröst vid kontakt, fast kontrollen (som mäter på mallens mått) är grön.
test('H11: slumpad tecknares ritade kropp har samma mått som rörelserna (kroppsmallen)', () => {
  for (let i = 0; i < 300; i++) {
    const u = U.slumpa(i * 7919);
    const utanMall = Object.assign({}, u);
    delete utanMall.kroppsmall;
    assert.deepStrictEqual(U.los(utanMall).matt, U.los(u).matt, `frö ${u.fro}: ritad kropp skiljer från rörelsekroppen (${u.kroppsmall})`);
    const mall = Object.assign({}, U.STANDARD, U.FORVAL.find((f) => f.namn === u.kroppsmall));
    assert.deepStrictEqual([u.kon, u.alder, u.kropp], [mall.kon, mall.alder, mall.kropp], `frö ${u.fro}`);
  }
});

// Alla kontroller (även kollision med bålen och huvudet, bild och kontaktfel) med kroppen.
// Tillbehören (huvudbonad) är inte med: keps med afrohår ger redan för förvalen Samir och
// Kofi 1–2 mm in i hatten i förstå (k4 provar bara figurernas egna huvudbonader).
test('H11: 30 slumpade tecknare × alla recept ger 0 fel i kontrolleraTecken (kroppen)', () => {
  const fel = [];
  try {
    for (let i = 0; i < 30; i++) {
      const u = U.slumpa(0x5160 + i * 7907);
      T.sattFigur(U.los(u).matt);
      for (const [id, r] of Object.entries(R)) {
        for (const f of K.kontrolleraTecken(r).fel) fel.push(`frö ${u.fro} (${u.huvudbonad})/${id}: ${f.typ} ${f.text || f.varde}`);
      }
    }
  } finally {
    T.sattFigur();
  }
  assert.deepStrictEqual(fel, []);
});
