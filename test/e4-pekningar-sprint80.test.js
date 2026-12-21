// E4 (sprint 80): tre nya tecken i Pekningar och personer (från 21 till 24),
// ogranskade utkast med lexikonlänk. Resa och väder behövdes inte som reserv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
// Varianten är den första i lexikonets ordning som klarar kontrollerna (tydlig-3d, A8):
// mig 03622 (före 09811), oss 04134 (05147 och 08488 går in i bålen), någon 00483 (enda).
// Munspåren är neutrala. B24 (attityd): lexikonets attityd (neutral), teamets val 2026-12-20,
// kan ändras av produktägaren.
// Bortvalda: dem (lexikonraden är de, finns redan), folk (samma form som människa),
// kompis (nära vän), flicka, pojke, kvinna, tjej, gäst, grupp (fel i kroppskontrollen),
// hon och han (lucka i lex2recept).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const LEX = { mig: '03622', oss: '04134', någon: '00483' };
const NYA = Object.keys(LEX);
const KAT = 'pekningar-personer';

test('E4 (sprint 80): tre nya tecken i Pekningar och personer är utkast med rätt lexikonlänk, urvalsrad och kategori', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 3);
  assert.match(urval, /Stockholms universitet/);
  assert.match(urval, /CC BY-NC-SA 4\.0/);
  for (const ord of NYA) {
    const r = tecken[ord];
    assert.ok(r, ord + ' finns i tecken.json');
    assert.equal(r.lex, LEX[ord], ord + ': lexikonlänk till rätt betydelse');
    assert.ok(urval.includes(`\n${r.lex};${ord};tydlig-3d;`), ord + ': rad i urval.csv med variantregeln');
    assert.equal(r.variant?.granskad, false, ord + ': variantvalet är ogranskat');
    assert.equal(gransk[ord].status, 'utkast', ord + ': ogranskat utkast');
    assert.equal(gransk[ord].av, null);
    assert.ok(kat.tecken.includes(ord), ord + ': kategorin ' + KAT);
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 80): de nya tecknen klarar valideringen', () => {
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const ord of NYA) assert.deepEqual(valideraRecept(ord, tecken[ord]), [], ord + ' validerar utan fel');
});

test('E4 (sprint 80): de nya tecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});

test('E4 (sprint 80): Pekningar och personer har 24 tecken utan dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  assert.equal(new Set(kat.tecken).size, kat.tecken.length, 'inga dubbletter');
  assert.ok(kat.tecken.length >= 24, 'minst 24 tecken, var ' + kat.tecken.length);
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
});

test('E4 (sprint 80): de nya tecknen klarar kontrolleraTecken och bildkontrollen för alla förvalda tecknare', () => {
  for (const f of ['engine.js', 'signs.js', 'utseende.js', 'kontroll.js']) require(path.join(rot, 'motor', f));
  const { Tecken: T, TeckenUtseende: U, TeckenKontroll: K } = globalThis;
  const tecken = JSON.parse(las('data/tecken.json'));
  assert.ok(U.FORVAL.length > 0);
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      for (const ord of NYA) {
        assert.deepEqual(K.kontrolleraTecken(tecken[ord]).fel, [], ord + ' för ' + u.namn);
        assert.deepEqual(K.bild(tecken[ord]).fel, [], ord + ' (bild) för ' + u.namn);
      }
    }
  } finally {
    T.sattFigur(null);
  }
});
