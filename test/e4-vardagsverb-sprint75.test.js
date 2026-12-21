// E4 (sprint 75): två nya tecken (hämta, stänga) i kategorin Vardagsverb, ogranskade utkast med lexikonlänk.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const NYA = ['hämta', 'stänga'];
// Betydelsen kontrollerad mot lexikonets glosa och böjning (verbet, t.ex. läser, hämtar, öppnar).
// Bortvalda: springa (02208, 04196) och sjunga (00521) har bara varianter med lucka B28.
// arbeta finns redan i tecken.json (08062). laga (02064, laga/reparera) ger exakt samma recept
// som arbeta och fäller testet mot kopierade recept. ringa (04489) var grön men sjätte ordet, så den väntar.
// läsa (00277), öppna (00292) och städa (00446) togs bort i sprint 75: recepten klarade inte kroppskontrollen (E4/K6/H11).
const LEX = { hämta: '01547', stänga: '00360' };

test('E4 (sprint 75): två nya tecken i Vardagsverb är utkast med rätt lexikonlänk, urvalsrad och kategorin', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'vardagsverb');
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 2);
  assert.match(urval, /Stockholms universitet/);
  assert.match(urval, /CC BY-NC-SA 4\.0/);
  assert.match(urval, /ogranskade utkast/);
  for (const ord of NYA) {
    const r = tecken[ord];
    assert.ok(r, ord + ' finns i tecken.json');
    assert.equal(r.lex, LEX[ord], ord + ': lexikonlänk till rätt betydelse');
    assert.ok(urval.includes(`\n${r.lex};${ord};tydlig-3d;`), ord + ': rad i urval.csv med variantregeln');
    assert.equal(gransk[ord].status, 'utkast', ord + ': ogranskat utkast');
    assert.equal(gransk[ord].av, null);
    assert.ok(kat.tecken.includes(ord), ord + ': kategorin Vardagsverb');
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 75): de nya verbtecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
});

test('E4 (sprint 75): kategorin Vardagsverb har inga dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'vardagsverb');
  assert.equal(new Set(kat.tecken).size, kat.tecken.length, 'inga dubbletter');
  assert.ok(kat.tecken.length >= 25, 'minst 25 tecken i Vardagsverb');
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});
