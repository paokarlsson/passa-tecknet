// E4 (sprint 76): tre nya tecken i Färger och beskrivande ord (turkos, rolig, tråkig),
// ogranskade utkast med lexikonlänk.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
// Betydelsen kontrollerad mot lexikonets glosa: färgerna har ämnet Färger, rolig har synonymen kul.
// Bortvalda homonymer: ren (djuret), hög (en hög), ljus (stearinljus), stark och tunn väntar.
// Bortvalda för kroppskontrollen (K6/H11): grå (00451), ung (01099), kall (01505), snabb (00847),
// låg (00254), vacker (00755), dyr (01306), frisk (00581) och hungrig (04868).
// smutsig (01150) togs bort: samma rörelse som gris (förväxlingsrisk i snapshot-testet).
// beige (04499) togs bort: handformen lill fällde snapshot-testet som kräver en oanvänd form.
const LEX = { turkos: '05426', rolig: '02354', tråkig: '02465' };
const KAT = { turkos: 'farger', rolig: 'beskrivande', tråkig: 'beskrivande' };
const NYA = Object.keys(LEX);

test('E4 (sprint 76): tre nya tecken i Färger och beskrivande ord är utkast med rätt lexikonlänk, urvalsrad och kategori', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kategorier = JSON.parse(las('data/omfang.json')).kategorier;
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
    const kat = kategorier.find((k) => k.id === KAT[ord]);
    assert.ok(kat.tecken.includes(ord), ord + ': kategorin ' + KAT[ord]);
    assert.ok(r.mun === undefined || r.munKalla === 'auto', ord + ': neutralt munspår eller utkast ur ordet (A11)');
  }
});

test('E4 (sprint 76): de nya tecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});

test('E4 (sprint 76): kategorierna Färger och Beskrivande ord har inga dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const id of ['farger', 'beskrivande']) {
    const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === id);
    assert.equal(new Set(kat.tecken).size, kat.tecken.length, id + ': inga dubbletter');
    for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
  }
});
