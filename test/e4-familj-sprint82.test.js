// E4 (sprint 82): ett nytt tecken, svärson i Familj (från 19 till 20). Ogranskat utkast med
// lexikonlänk till teckensprakslexikon.su.se/ord/12528.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Inget tecken är granskat av döva granskare.
// Varianten (tydlig-3d, A8): lexikonet har bara 12528 för svärson, och motorn visar den utan fel.
// Munspåret är neutralt. B24 (attityd): jämförd mot lexikonets film för 12528 (hämtad tillfälligt,
// inte incheckad). Ansiktet är neutralt genom hela tecknet, så receptet har ingen attityd:
// teamets val 2026-12-20, kan ändras av produktägaren.
// Bortvalda i Familj den här sprinten: föräldrar (24214 ger samma recept som familj, 05787 och
// 13821 är för snabba i kontrollerna), gifta (19826 ger samma recept som man, övriga varianter
// fel i kroppskontrollen), tvilling (samma recept som dålig), son och dotter (handen går genom
// bålen), svärmor (för snabbt), svåger, pojkvän och flickvän (lucka i lex2recept).
// Mat och fika (reserven) behövdes inte.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');
const ORD = 'svärson';
const LEX = '12528';

test('E4 (sprint 82): svärson är ett utkast i Familj med rätt lexikonlänk och urvalsrad', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const gransk = JSON.parse(las('data/granskning.json')).tecken;
  const kategorier = JSON.parse(las('data/omfang.json')).kategorier;
  const urval = las('data/lexikon/urval.csv');
  assert.match(urval, /Stockholms universitet/);
  assert.match(urval, /CC BY-NC-SA 4\.0/);
  const r = tecken[ORD];
  assert.ok(r, 'svärson finns i tecken.json');
  assert.equal(r.lex, LEX);
  assert.match(`https://teckensprakslexikon.su.se/ord/${r.lex}`, /^https:\/\/teckensprakslexikon\.su\.se\/ord\/\d{5}$/);
  assert.ok(urval.includes(`\n${LEX};${ORD};tydlig-3d;${LEX};`), 'rad i urval.csv med variantregeln');
  assert.equal(urval.split('\n').filter((l) => l.startsWith(LEX + ';')).length, 1, 'bara en urvalsrad');
  assert.equal(r.variant?.regel, 'tydlig-3d');
  assert.equal(r.variant?.granskad, false, 'variantvalet är ogranskat');
  assert.equal(gransk[ORD].status, 'utkast');
  assert.equal(gransk[ORD].av, null);
  assert.ok(r.mun === undefined || r.munKalla === 'auto', 'neutralt munspår eller utkast ur ordet (A11)');
  assert.equal(r.attityd, undefined, 'B24: neutral attityd enligt lexikonets film (teamets val 2026-12-20)');
  assert.ok(kategorier.find((k) => k.id === 'familj').tecken.includes(ORD));
});

test('E4 (sprint 82): Familj har 20 tecken utan dubbletter, alla finns i tecken.json', () => {
  const tecken = JSON.parse(las('data/tecken.json'));
  const kat = JSON.parse(las('data/omfang.json')).kategorier.find((k) => k.id === 'familj');
  assert.equal(kat.tecken.length, 20);
  assert.equal(new Set(kat.tecken).size, kat.tecken.length);
  for (const ord of kat.tecken) assert.ok(tecken[ord], ord + ' finns i tecken.json');
});

test('E4 (sprint 82): svärson validerar och är ingen kopia av ett annat tecken', () => {
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  const tecken = JSON.parse(las('data/tecken.json'));
  assert.deepEqual(valideraRecept(ORD, tecken[ORD]), []);
  const utanOrd = (r) => JSON.stringify({ ...r, ord: undefined, lex: undefined, variant: undefined });
  for (const [o, r] of Object.entries(tecken)) {
    if (o !== ORD) assert.notEqual(utanOrd(r), utanOrd(tecken[ORD]), 'samma recept som ' + o);
  }
});

test('E4 (sprint 82): svärson klarar kontrolleraTecken och bildkontrollen för alla förvalda tecknare', () => {
  for (const f of ['engine.js', 'signs.js', 'utseende.js', 'kontroll.js']) require(path.join(rot, 'motor', f));
  const { Tecken: T, TeckenUtseende: U, TeckenKontroll: K } = globalThis;
  const tecken = JSON.parse(las('data/tecken.json'));
  assert.ok(U.FORVAL.length > 0);
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      assert.deepEqual(K.kontrolleraTecken(tecken[ORD]).fel, [], 'svärson för ' + u.namn);
      assert.deepEqual(K.bild(tecken[ORD]).fel, [], 'svärson (bild) för ' + u.namn);
    }
  } finally {
    T.sattFigur(null);
  }
});
