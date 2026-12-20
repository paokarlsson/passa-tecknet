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

// I8 (andra delen): regeln är inkopplad i pluggläget (app/plugg.js och app/plugg.html).
const P = require('../app/plugg.js');

/** Kortlista med de första k tecknen i låda lada. */
function kortI(lista, k, lada) {
  return lista.slice(0, k).map((t) => ({ id: t.id, lada, nasta: 0 }));
}

test('I8: 5 Lätt-tecken varav 4 i låda 2 ger medel, valjNya ger bara Medel och raden säger kvar till', () => {
  const latt = skapa('latt', 5, 'l');
  const medel = skapa('medel', 3, 'm');
  const svar = skapa('svar', 2, 's');
  const tecken = [...latt, ...medel, ...svar];
  const lador = kortI(latt, 4, 2);
  assert.strictEqual(N.nuvarandeNiva(lador, tecken), 'medel');
  const nya = P.valjNya(lador, tecken);
  assert.deepStrictEqual(nya.map((t) => t.id), ['m0', 'm1', 'm2']);
  assert.ok(nya.every((t) => t.niva === 'medel'));
  const rad = P.nivaRad(lador, tecken);
  assert.match(rad, /kvar till/);
  assert.strictEqual(rad, 'Nivå: Medel. 3 tecken kvar till Svår');
});

test('I8: tomma lådor ger Lätt och nya kort bara från Lätt; kort som finns följer med oavsett nivå', () => {
  const tecken = [...skapa('latt', 10, 'l'), ...skapa('medel', 4, 'm')];
  assert.strictEqual(P.nivaRad([], tecken), 'Nivå: Lätt. 8 tecken kvar till Medel');
  assert.ok(P.valjNya([], tecken).every((t) => t.niva === 'latt'));
  const lador = [{ id: 'm0', lada: 0, nasta: 0 }];
  const ids = P.ovningsTecken(lador, tecken).map((t) => t.id);
  assert.ok(ids.includes('m0'), 'ett Medel-kort som redan finns är med');
  assert.ok(!ids.includes('m1'), 'nya Medel-kort väntar tills Lätt är klar');
  assert.strictEqual(ids.length, 11);
});

test('I8: sista nivån klar ger Alla nivåer klara', () => {
  const tecken = [...skapa('latt', 5, 'l'), ...skapa('svar', 5, 's')];
  assert.strictEqual(P.nivaRad(kortI(tecken, 10, 3), tecken), 'Alla nivåer klara');
  assert.match(P.nivaRad(kortI(tecken, 5, 3), tecken), /^Nivå: Svår\. 4 tecken kvar till/);
});

test('I8: nivågruppen härleds som i spelet (G12) ur omfang.json', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rot = path.join(__dirname, '..');
  const recept = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'tecken.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'omfang.json'), 'utf8'));
  const S = require('../app/spel.js');
  const tecken = P.teckenMedNiva(recept, omfang);
  assert.strictEqual(tecken.length, Object.keys(recept).length);
  for (const t of tecken) {
    assert.ok(['latt', 'medel', 'svar'].includes(t.niva), t.id);
    const n = S.nivaForTecken(omfang, t.id);
    if (!n) continue;
    const g = S.nivaForGrupp(P.NIVANAMN[t.niva], omfang.nivaer);
    assert.ok(n.niva >= g.min && n.niva <= g.max, `${t.id}: nivå ${n.niva} i ${t.niva}`);
  }
  assert.match(P.nivaRad([], tecken), /^Nivå: Lätt\. \d+ tecken kvar till Medel$/);
});

test('I8: plugg.html laddar pluggniva.js före plugg.js, visar nivåraden och har ingen nivåväljare', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'plugg.html'), 'utf8');
  const a = html.indexOf('<script src="./pluggniva.js"></script>');
  const b = html.indexOf('<script src="./plugg.js"></script>');
  assert.ok(a > 0 && b > a, 'pluggniva.js laddas före plugg.js');
  assert.match(html, /<p id="plugg-niva" aria-live="polite">/);
  assert.ok(html.indexOf('id="plugg-niva"') < html.indexOf('id="kategoriform"'), 'nivåraden ligger överst');
  assert.doesNotMatch(html, /<select/i);
  assert.doesNotMatch(html, /name="niva"|id="niva"|id="nivaval"/i);
  assert.match(html, /P\.nivaRad\(/);
  assert.match(html, /P\.ovningsTecken\(/);
  assert.match(html, /P\.teckenMedNiva\(/);
});
