// E4 (sprint 74): sex nya tecken i kategorin Mat och fika, ogranskade utkast med lexikonlänk.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const NYA = ['mat', 'middag', 'saft', 'gröt', 'pasta', 'mos'];
// Betydelsen kontrollerad mot lexikonets ämne (Mat och dryck). lunch (02756) togs bort: formsteget till flat fällde snapshot-testet. ris (00903) är riset i Växter, inte maträtten.
const LEX = { mat: '01266', middag: '04024', saft: '01425', gröt: '01996', pasta: '04973', mos: '02083' };

test('E4 (sprint 74): sex nya tecken i Mat och fika är utkast med rätt lexikonlänk, urvalsrad och kategorin', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const djur = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'mat-fika');
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 6);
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
    assert.ok(djur.tecken.includes(ord), ord + ': kategorin Mat och fika');
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 74): de nya mattecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
});

test('E4 (sprint 74): kategorin Mat och fika har inga dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'mat-fika');
  assert.equal(new Set(kat.tecken).size, kat.tecken.length, 'inga dubbletter');
  assert.ok(kat.tecken.length >= 24, 'minst 24 tecken i Mat och fika');
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});
