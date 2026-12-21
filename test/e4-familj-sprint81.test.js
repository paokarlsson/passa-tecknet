// E4 (sprint 81): två nya tecken, morfar i Familj (från 18 till 19) och frukost i Mat och fika
// (reserven, från 24 till 25). Ogranskade utkast med lexikonlänk till teckensprakslexikon.su.se.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
// Varianten är den första i lexikonets ordning som klarar kontrollerna (tydlig-3d, A8):
// morfar 20229 (01937 ger exakt samma recept som mormor, 03397 och 07408 får fel i kontrollerna),
// frukost 17872 (03353 har lucka i lex2recept).
// Munspåren är neutrala. B24 (attityd): lexikonets attityd (neutral), teamets val 2026-12-20,
// kan ändras av produktägaren.
// Bortvalda i Familj: farmor (samma recept som mormor), moster (samma recept som god respektive
// faster, övriga varianter fel i kroppskontrollen), kusin, sambo, släkt (lucka i lex2recept),
// make (lexikonraden är man), maka (saknas). Därför når Familj 19 och inte 20 den här sprinten.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const LEX = { morfar: '20229', frukost: '17872' };
const KATEGORI = { morfar: 'familj', frukost: 'mat-fika' };
const NYA = Object.keys(LEX);

test('E4 (sprint 81): två nya tecken i Familj och Mat och fika är utkast med rätt lexikonlänk, urvalsrad och kategori', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kategorier = JSON.parse(las('data/omfang.json')).kategorier;
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 2);
  assert.match(urval, /Stockholms universitet/);
  assert.match(urval, /CC BY-NC-SA 4\.0/);
  for (const ord of NYA) {
    const r = tecken[ord];
    assert.ok(r, ord + ' finns i tecken.json');
    assert.match(`https://teckensprakslexikon.su.se/ord/${r.lex}`, /^https:\/\/teckensprakslexikon\.su\.se\/ord\/\d{5}$/);
    assert.equal(r.lex, LEX[ord], ord + ': lexikonlänk till rätt betydelse');
    assert.ok(urval.includes(`\n${r.lex};${ord};tydlig-3d;`), ord + ': rad i urval.csv med variantregeln');
    assert.equal(r.variant?.granskad, false, ord + ': variantvalet är ogranskat');
    assert.equal(gransk[ord].status, 'utkast', ord + ': ogranskat utkast');
    assert.equal(gransk[ord].av, null);
    const kat = kategorier.find((k) => k.id === KATEGORI[ord]);
    assert.ok(kat.tecken.includes(ord), ord + ': kategorin ' + KATEGORI[ord]);
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 81): de nya tecknen klarar valideringen', () => {
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const ord of NYA) assert.deepEqual(valideraRecept(ord, tecken[ord]), [], ord + ' validerar utan fel');
});

test('E4 (sprint 81): de nya tecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});

test('E4 (sprint 81): Familj har minst 19 och Mat och fika minst 25 tecken utan dubbletter, alla finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kategorier = JSON.parse(las('data/omfang.json')).kategorier;
  for (const [id, minst] of [['familj', 19], ['mat-fika', 25]]) {
    const kat = kategorier.find((k) => k.id === id);
    assert.equal(new Set(kat.tecken).size, kat.tecken.length, id + ': inga dubbletter');
    assert.ok(kat.tecken.length >= minst, `${id}: minst ${minst} tecken, var ${kat.tecken.length}`);
    for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
  }
});

test('E4 (sprint 81): de nya tecknen klarar kontrolleraTecken och bildkontrollen för alla förvalda tecknare', () => {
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
