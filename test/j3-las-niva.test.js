// J3 (K-0056): låsta kategorier får inte låsa sig mot nivåregeln i Pluggkort.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../app/plugg.js');
const Pluggniva = require('../app/pluggniva.js');

const rot = path.join(__dirname, '..');
const recept = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'tecken.json'), 'utf8'));
const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'omfang.json'), 'utf8'));

const kort = (id, lada) => ({ id, lada, nasta: 0 });

test('oppnaKategorier räknar inte tecken på högre nivåer än nuvarande', () => {
  // a har ett lätt och två svåra tecken. Det lätta sitter; de svåra kan inte erbjudas än.
  const tecken = [
    { id: 'a1', kategori: 'a', niva: 'latt' },
    { id: 'a2', kategori: 'a', niva: 'svar' },
    { id: 'a3', kategori: 'a', niva: 'svar' },
    { id: 'b1', kategori: 'b', niva: 'latt' },
    { id: 'b2', kategori: 'b', niva: 'latt' },
  ];
  assert.deepEqual(P.oppnaKategorier(tecken, [], ['a', 'b']), ['a']);
  // Förut: 1 av 3 sitter, b låst för alltid (b:s lätta tecken > 20 % och a:s svåra >= hälften).
  assert.deepEqual(P.oppnaKategorier(tecken, [kort('a1', 2)], ['a', 'b']), ['a', 'b']);
});

test('oppnaKategorier: en kategori utan tecken att erbjuda spärrar inte', () => {
  const tecken = [
    { id: 'a1', kategori: 'a', niva: 'medel' },
    { id: 'b1', kategori: 'b', niva: 'latt' },
  ];
  assert.deepEqual(P.oppnaKategorier(tecken, [], ['a', 'b']), ['a', 'b']);
});

test('oppnaKategorier: kort på tur räknas oavsett nivå, nya på nuvarande nivå räknas', () => {
  const tecken = [
    { id: 'a1', kategori: 'a', niva: 'latt' },
    { id: 'a2', kategori: 'a', niva: 'latt' },
    { id: 'a3', kategori: 'a', niva: 'svar' },
    { id: 'b1', kategori: 'b', niva: 'latt' },
  ];
  // a3 har ett kort (låda 0) och räknas: 1 av 3 sitter, inte över hälften.
  assert.deepEqual(P.oppnaKategorier(tecken, [kort('a1', 2), kort('a3', 0)], ['a', 'b']), ['a']);
  // Utan kortet för a3: 1 av 2 (a2 är ny på nuvarande nivå), exakt hälften räcker inte.
  assert.deepEqual(P.oppnaKategorier(tecken, [kort('a1', 2)], ['a', 'b']), ['a']);
  assert.deepEqual(P.oppnaKategorier(tecken, [kort('a1', 2), kort('a2', 2)], ['a', 'b']), ['a', 'b']);
});

test('simulering med riktiga data: alla kategorier och alla nivåer öppnas till slut', () => {
  const tecken = P.teckenMedNiva(recept, omfang);
  const kategorier = P.amnen(tecken, omfang).map((a) => a.id);
  assert.ok(tecken.length > 0 && kategorier.length > 1);
  let lador = [];
  let varv = 0;
  for (; varv < 1000; varv++) {
    const oppna = new Set(P.oppnaKategorier(tecken, lador, kategorier));
    // Samma urval som plugg.html (valdaTecken): ovningsTecken i öppna, valda ämnen (alla valda).
    const erbjudna = P.ovningsTecken(lador, tecken).filter((t) => oppna.has(t.kategori));
    const nya = erbjudna.filter((t) => !lador.some((k) => k.id === t.id && k.lada >= 2));
    if (!nya.length) break;
    for (const t of nya) lador = P.uppdateraLador(lador, kort(t.id, 2));
  }
  assert.ok(varv < 1000, 'simuleringen tog aldrig slut');
  assert.deepEqual(P.oppnaKategorier(tecken, lador, kategorier), kategorier, 'alla kategorier öppna');
  const finns = Pluggniva.NIVAER.filter((n) => tecken.some((t) => t.niva === n));
  assert.equal(Pluggniva.nuvarandeNiva(lador, tecken), finns[finns.length - 1], 'sista nivån nådd');
  for (const n of finns) {
    assert.ok(Pluggniva.andelSitter(n, lador, tecken) >= Pluggniva.OPPNA_ANDEL, `nivån ${n} klar`);
  }
  assert.equal(P.nivaRad(lador, tecken), 'Alla nivåer klara');
});
