// E4 (sprint 78): fem nya tecken i Pekningar och personer (från 12 till 17 av 20),
// ogranskade utkast med lexikonlänk. Resa och väder behövdes inte som reserv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
// Betydelsen kontrollerad mot lexikonets glosa: man är 05036 med glosan make (ämne Familj),
// alltså man i betydelsen make.
// Bortvalda för förväxlingsrisk i snapshot-testet (samma rörelse): kompis (02531, som kollega),
// tant (02648, som blå) och gubbe (01935, som mormor).
// Bortvalda för kroppskontrollen (bruten handled, genom huvudet, utanför bild): pojke (05903),
// flicka (05777), kvinna (01106), tjej (05988), dam (01104) och gäst (00200).
// Väntar på luckor i lex2recept (B28/B36/F1): han (00479), hon (05389), döv (09448) och folk (02574).
const LEX = { vän: '01477', granne: '02899', kille: '05831', herre: '06865', man: '05036' };
const NYA = Object.keys(LEX);
const KAT = 'pekningar-personer';

test('E4 (sprint 78): fem nya tecken i Pekningar och personer är utkast med rätt lexikonlänk, urvalsrad och kategori', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 5);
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

test('E4 (sprint 78): de nya tecknen klarar valideringen', () => {
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const ord of NYA) assert.deepEqual(valideraRecept(ord, tecken[ord]), [], ord + ' validerar utan fel');
});

test('E4 (sprint 78): de nya tecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});

test('E4 (sprint 78): Pekningar och personer har 17 tecken utan dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  assert.equal(new Set(kat.tecken).size, kat.tecken.length, 'inga dubbletter');
  assert.ok(kat.tecken.length >= 17, 'minst 17 tecken, var ' + kat.tecken.length);
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
});
