// I8 (första delen): nivåregeln för pluggläget i app/pluggniva.js.
const { test } = require('node:test');
const assert = require('node:assert');

const N = require('../app/pluggniva.js');

/** n påhittade tecken på en nivå, med id prefix0..prefix(n-1). */
function skapa(niva, n, prefix = niva) {
  return Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, niva }));
}
/** Lägger de första k tecknen i listan i låda lada. */
function lagg(lador, lista, k, lada) {
  for (const t of lista.slice(0, k)) lador[t.id] = lada;
  return lador;
}

const LATT = skapa('latt', 100);
const MEDEL = skapa('medel', 10);
const SVAR = skapa('svar', 5);
const ALLA = [...LATT, ...MEDEL, ...SVAR];

test('nivåerna ligger i ordning lätt, medel, svår', () => {
  assert.deepStrictEqual([...N.NIVAER], ['latt', 'medel', 'svar']);
});

test('tomma lådor ger lätt', () => {
  assert.strictEqual(N.nuvarandeNiva({}, ALLA), 'latt');
  assert.deepStrictEqual(N.kvarTillNasta({}, ALLA), { niva: 'latt', antal: 100, sitter: 0, behovs: 80, kvar: 80 });
  assert.strictEqual(N.andelSitter('latt', {}, ALLA), 0);
});

test('79 % i låda 2 eller högre ger kvar på samma nivå', () => {
  const lador = lagg({}, LATT, 79, 2);
  assert.strictEqual(N.andelSitter('latt', lador, ALLA), 0.79);
  assert.strictEqual(N.nuvarandeNiva(lador, ALLA), 'latt');
  assert.deepStrictEqual(N.kvarTillNasta(lador, ALLA), { niva: 'latt', antal: 100, sitter: 79, behovs: 80, kvar: 1 });
});

test('80 % öppnar nästa nivå', () => {
  const lador = lagg({}, LATT, 80, 6);
  assert.strictEqual(N.andelSitter('latt', lador, ALLA), 0.8);
  assert.strictEqual(N.nuvarandeNiva(lador, ALLA), 'medel');
  assert.deepStrictEqual(N.kvarTillNasta(lador, ALLA), { niva: 'medel', antal: 10, sitter: 0, behovs: 8, kvar: 8 });
});

test('80 % räknas utan flyttalsfel (12 av 15)', () => {
  const femton = skapa('latt', 15, 'f');
  const tecken = [...femton, ...MEDEL];
  assert.strictEqual(N.nuvarandeNiva(lagg({}, femton, 12, 3), tecken), 'medel');
  assert.strictEqual(N.nuvarandeNiva(lagg({}, femton, 11, 3), tecken), 'latt');
  assert.strictEqual(N.kvarTillNasta(lagg({}, femton, 11, 3), tecken).behovs, 12);
});

test('låda 1 räknas inte som att tecknet sitter', () => {
  const lador = lagg({}, LATT, 100, 1);
  assert.strictEqual(N.andelSitter('latt', lador, ALLA), 0);
  assert.strictEqual(N.nuvarandeNiva(lador, ALLA), 'latt');
  assert.strictEqual(N.kvarTillNasta(lador, ALLA).kvar, 80);
});

test('alla nivåer klara ger den sista nivån med kvar 0', () => {
  const lador = {};
  lagg(lador, LATT, 100, 6);
  lagg(lador, MEDEL, 8, 2);
  lagg(lador, SVAR, 5, 4);
  assert.strictEqual(N.nuvarandeNiva(lador, ALLA), 'svar');
  assert.deepStrictEqual(N.kvarTillNasta(lador, ALLA), { niva: 'svar', antal: 5, sitter: 5, behovs: 4, kvar: 0 });
});

test('ett tecken som saknas i lador räknas som låda 0', () => {
  const tio = skapa('latt', 10, 't');
  const tecken = [...tio, ...MEDEL];
  // 8 av 10 behövs; bara 7 finns i lador, de tre övriga saknas och räknas som låda 0.
  const lador = lagg({}, tio, 7, 5);
  assert.strictEqual(N.andelSitter('latt', lador, tecken), 0.7);
  assert.deepStrictEqual(N.kvarTillNasta(lador, tecken), { niva: 'latt', antal: 10, sitter: 7, behovs: 8, kvar: 1 });
  // Ogiltigt lådvärde räknas också som låda 0.
  lador.t7 = 'tre';
  assert.strictEqual(N.nuvarandeNiva(lador, tecken), 'latt');
});

test('en nivå utan tecken hoppas över', () => {
  const tecken = [...skapa('latt', 5), ...SVAR];
  assert.strictEqual(N.andelSitter('medel', {}, tecken), null);
  assert.strictEqual(N.nuvarandeNiva(lagg({}, tecken, 4, 2), tecken), 'svar');
  // Bara svåra tecken: läget börjar på svår.
  assert.strictEqual(N.nuvarandeNiva({}, SVAR), 'svar');
  // Inga tecken alls: första nivån, inget kvar.
  assert.deepStrictEqual(N.kvarTillNasta({}, []), { niva: 'latt', antal: 0, sitter: 0, behovs: 0, kvar: 0 });
});

test('spelets nivånamn (G12) och kortlistor från kort.js godtas', () => {
  const tecken = [{ id: 'a', niva: 'Lätt' }, { id: 'b', niva: 'Medel' }, { id: 'c', niva: 'Svår' }];
  assert.strictEqual(N.nuvarandeNiva([{ id: 'a', lada: 2, nasta: 0 }], tecken), 'medel');
  assert.throws(() => N.andelSitter('jättesvår', {}, tecken), RangeError);
});

test('modulen rör inte DOM', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const kod = fs.readFileSync(path.join(__dirname, '..', 'app', 'pluggniva.js'), 'utf8');
  assert.doesNotMatch(kod, /\bdocument\b|\bwindow\.|localStorage/);
});
