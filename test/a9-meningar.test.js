// A9: meningslistan i data/meningar.json har omfångets 60 meningar och 22 till, med unika id, och fördelningen per nivå
// jämförs med fältet meningar i nivaer i data/omfang.json.
//
// Nivåregeln (se a9-niva.test.js): en meningens nivå är den högsta nivån bland dess tecken.
// Fördelningen kan därför bara följa omfang.json så långt tecknen räcker till:
// - Nivå 5 (kategorin tid) och nivå 6:s siffror har inga tecken ännu (data/kategorier/tid.json och
//   siffror.json är tomma). Omfånget vill ha 6 meningar på nivå 5, men det går inte att bygga dem utan
//   att bryta mot nivåregeln, så nivå 5 är tom. De 6 meningarna ligger i stället på andra nivåer.
// - Nivå 1–4 hade fler meningar än omfånget vill ha (nivå 1: 0, 2: 2, 3: 4), eftersom de äldre
//   meningarna redan låg där. Nivå 4 har en mening över.
// - Mamma och pappa flyttades till Familj (nivå 4) och glad till Känslor (nivå 3) 2026-12-25, så att tecknen
//   ligger där man letar. Tre meningar gick då till nivå 4 och en från nivå 10 till nivå 3. Nivå 10 har
//   därför en mening mindre än omfånget vill ha.
// När tid fylls på ska FORVANTAT nedan uppdateras och nivå 5 få sina meningar.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Mening = require('./hjalp/mening.js');
const omfang = require('../data/omfang.json');
const data = require('../data/meningar.json');

// K8: sex meningar med bokstaverade namn (Alma, Samir, Ingrid, Kofi, Tage, Nora) ligger utöver
// omfångets 60, på nivå 1–4. En bokstaverad del räknas inte i nivån (se a9-niva.test.js).
// D3: två meningar med riktat verb (hjälpa) ligger utöver, på nivå 1.
// I12: fjorton vardagsmeningar för läget Meningar ligger utöver (en med namnet Kofi).
const ANTAL = 82;
const OMFANG = 60;

// Faktisk fördelning per nivå.
const FORVANTAT = { 1: 8, 2: 5, 3: 7, 4: 15, 5: 0, 6: 10, 7: 8, 8: 8, 9: 13, 10: 8 };

function perNiva(meningar) {
  const r = {};
  for (let n = 1; n <= 10; n++) r[n] = 0;
  for (const m of meningar) r[m.niva]++;
  return r;
}

function kategoriTecken(id) {
  const fil = path.join(__dirname, '..', 'data', 'kategorier', `${id}.json`);
  return Object.keys(JSON.parse(fs.readFileSync(fil, 'utf8')));
}

test('A9: data/meningar.json har 82 meningar (60 + 6 med namn + 2 med riktat verb + 14 för Meningar)', () => {
  assert.equal(data.meningar.length, ANTAL);
});

test('A9: id är unika', () => {
  const sett = new Set();
  for (const m of data.meningar) {
    assert.ok(!sett.has(m.id), `dubblett av id ${m.id}`);
    sett.add(m.id);
  }
  assert.equal(sett.size, ANTAL);
});

test('A9: alla meningar klarar valideringen', () => {
  assert.deepEqual(Mening.valideraAlla(data), []);
});

test('A9: omfang.json vill ha 60 meningar totalt', () => {
  const summa = omfang.nivaer.reduce((s, n) => s + n.meningar, 0);
  assert.equal(summa, OMFANG);
});

test('K8: namnmeningarna godtas och ligger på nivå 1–4', () => {
  const namn = data.meningar.filter((m) => m.tecken.some((t) => t && typeof t === 'object' && 'bokstavera' in t));
  assert.equal(namn.length, 7);
  assert.deepEqual(Mening.valideraAlla(namn), []);
  for (const m of namn) assert.ok(m.niva >= 1 && m.niva <= 4, `${m.id}: niva ${m.niva}`);
});

test('A9: fördelningen per nivå är den förväntade, jämförd med omfang.json', (t) => {
  const faktisk = perNiva(data.meningar);
  for (const n of omfang.nivaer) {
    t.diagnostic(`nivå ${n.niva}: ${faktisk[n.niva]} meningar, omfang.json vill ha ${n.meningar} (skillnad ${faktisk[n.niva] - n.meningar})`);
  }
  assert.deepEqual(faktisk, FORVANTAT);
});

test('A9: nivåer med tecken når målet, eller ligger över det; bara nivå 5 och 10 faller kort', () => {
  const faktisk = perNiva(data.meningar);
  const kort = [];
  for (const n of omfang.nivaer) {
    if (faktisk[n.niva] < n.meningar) kort.push(n.niva);
  }
  assert.deepEqual(kort, [5, 10], `nivåer under omfang.json: ${kort.join(', ')}`);
});

test('A9: nivå 5 är tom för att kategorin tid saknar tecken', () => {
  const niva5 = omfang.nivaer.find((n) => n.niva === 5);
  const antalTecken = niva5.kategorier.reduce((s, k) => s + kategoriTecken(k).length, 0);
  assert.equal(antalTecken, 0, 'tid har fått tecken: bygg meningar på nivå 5 och uppdatera FORVANTAT');
  assert.equal(perNiva(data.meningar)[5], 0);
});

test('A9: nivåer över omfånget är de med äldre meningar (1, 3 och 4) och de som I12 fyllde på (2, 6 och 9)', () => {
  const faktisk = perNiva(data.meningar);
  const over = omfang.nivaer.filter((n) => faktisk[n.niva] > n.meningar).map((n) => n.niva);
  assert.deepEqual(over, [1, 2, 3, 4, 6, 9]);
});

test('A9: meningarna VAD HETER DU och JAG VILL HA KAFFE finns', () => {
  const svenska = data.meningar.map((m) => m.svenska);
  assert.ok(svenska.includes('Vad heter du?'));
  assert.ok(svenska.includes('Jag vill ha kaffe.'));
});
