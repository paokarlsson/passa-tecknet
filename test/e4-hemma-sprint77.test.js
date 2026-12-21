// E4 (sprint 77): åtta nya tecken i Hemma, skola och jobb (från 18 till 26 av 35),
// ogranskade utkast med lexikonlänk.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
// Betydelsen kontrollerad mot lexikonets glosa och ämne: suddgummi (synonym sudd, Matematik -
// matematiska redskap), diska, sopor och täcke (Hem och hushåll), betyg och förskola (Utbildning).
// Bortvald homonym: tavla (03152 har ämnet Sport - målskytte, alltså måltavla, inte skoltavla).
// Bortvalda för förväxlingsrisk i snapshot-testet (samma rörelse): jobb (04919, som arbeta),
// uppsats (12286, som skriva) och sopor (08352, som gris).
// Bortvalda för kroppskontrollen (K6/H11): lärare (01353), elev (02412), kontor (03982),
// möte (00770), kök (03784), skola (00617), hem (00498), städa (00446), läsa (00277),
// kalender (17114), mejl (08870), kurs (01259), matte (01613) och kylskåp (04981).
// Väntar på luckor i lex2recept (B28/B36/F1): dator, klassrum, telefon, dörr, soffa, skrivbord,
// student, fabrik, sjukhus, rum, tak, trappa och spis.
const LEX = {
  suddgummi: '03859', diska: '02081', linjal: '12640', butik: '11247',
  kopiera: '00574', betyg: '04663', förskola: '01391', täcke: '01321',
};
const NYA = Object.keys(LEX);
const KAT = 'hemma-skola-jobb';

test('E4 (sprint 77): åtta nya tecken i Hemma, skola och jobb är utkast med rätt lexikonlänk, urvalsrad och kategori', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  const urval = las('data/lexikon/urval.csv');
  assert.equal(NYA.length, 8);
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

test('E4 (sprint 77): de nya tecknen klarar valideringen', () => {
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  const tecken = JSON.parse(las('data/tecken.json'));
  for (const ord of NYA) assert.deepEqual(valideraRecept(ord, tecken[ord]), [], ord + ' validerar utan fel');
});

test('E4 (sprint 77): de nya tecknen har inget recept som är en kopia av ett annat tecken', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined });
  const andra = new Map(Object.entries(tecken).filter(([o]) => !NYA.includes(o)).map(([o, r]) => [utanOrd(r), o]));
  for (const ord of NYA) assert.ok(!andra.has(utanOrd(tecken[ord])), `${ord} har samma recept som ${andra.get(utanOrd(tecken[ord]))}`);
  const lex = NYA.map((o) => tecken[o].lex);
  assert.equal(new Set(lex).size, lex.length, 'olika lexikonrader');
});

test('E4 (sprint 77): Hemma, skola och jobb har 26 tecken utan dubbletter och alla id finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === KAT);
  assert.equal(new Set(kat.tecken).size, kat.tecken.length, 'inga dubbletter');
  assert.ok(kat.tecken.length >= 26, 'minst 26 tecken, var ' + kat.tecken.length);
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
});
