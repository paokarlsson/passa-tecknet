// E4 (sprint 69): tolv nya djur i kategorin Djur, ogranskade utkast med lexikonlänk.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const NYA = ['får', 'tiger', 'giraff', 'val', 'groda', 'kamel', 'delfin', 'krokodil', 'struts', 'papegoja', 'kyckling', 'flodhäst'];

test('E4 (sprint 69): minst 10 nya djur är utkast med lexikonlänk, urvalsrad och kategorin Djur', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const djur = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'djur');
  const urval = las('data/lexikon/urval.csv');
  assert.ok(NYA.length >= 10);
  assert.match(urval, /Stockholms universitet/);
  assert.match(urval, /CC BY-NC-SA 4\.0/);
  assert.match(urval, /ogranskade utkast/);
  for (const ord of NYA) {
    const r = tecken[ord];
    assert.ok(r, ord + ' finns i tecken.json');
    assert.match(r.lex, /^\d{5}$/, ord + ': lexikonlänk');
    assert.ok(urval.includes(`\n${r.lex};${ord};tydlig-3d;`), ord + ': rad i urval.csv med variantregeln');
    assert.equal(gransk[ord].status, 'utkast', ord + ': ogranskat utkast');
    assert.equal(gransk[ord].av, null);
    assert.ok(djur.tecken.includes(ord), ord + ': kategorin Djur');
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 69): de nya djuren har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
});
