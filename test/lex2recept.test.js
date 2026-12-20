// B28: omvandlaren lexikonrad -> receptutkast (verktyg/lex2recept.mjs).
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
// Raderna läses ur test/fixtur/lexikon-utdrag.csv (använda rader), så testet kräver
// inte dumpen. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { valideraRecept } = require('../motor/validera.js');

const rot = path.join(__dirname, '..');
const symboler = JSON.parse(fs.readFileSync(path.join(rot, 'data/lexikon/symboler.json'), 'utf8'));
// B40 (sprint 49): 'vid sidan av' (U+10C93A) har nu token. Lucktesterna använder en kopia av
// tabellen där raden är lucka B9 igen, så att de fortsätter pröva hur en lucksymbol hanteras.
const medLucka = {
  ...symboler,
  rader: symboler.rader.map((r) => (r.kod === 'U+10C93A' ? { kod: r.kod, grupp: r.grupp, namn: r.namn, lucka: 'B9' } : r)),
};
const imp = (p) => import(pathToFileURL(path.join(rot, p)).href);

async function fixturRad(id) {
  const { lasCsv } = await imp('verktyg/lexikon.mjs');
  const rader = lasCsv(fs.readFileSync(path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), 'utf8'));
  const rad = rader.find((r) => r[0] === id);
  assert.ok(rad, `raden ${id} finns i fixturen`);
  return rad;
}

test('tack (03442) ger ett recept som klarar valideraRecept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(await fixturRad('03442'), symboler);
  assert.equal(r.lucka, undefined, `inget luckfall: ${JSON.stringify(r)}`);
  assert.equal(r.ord, 'tack');
  assert.equal(r.lex, '03442');
  assert.equal(r.form, 'T');
  assert.equal(r.rikt, 'fram');
  assert.equal(r.vrid, 'vänster');
  assert.equal(r.mun, undefined, 'munnen är neutral');
  assert.equal(r.variant, undefined, 'inga varianter');
  assert.ok(r.steg.some((s) => s.typ === 'för' && s.hall === 'fram'), 'steget förs framåt');
  assert.deepStrictEqual(valideraRecept('tack-utkast', r), []);
});

test('objektform av raden ger samma recept som fältlistan', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('03442');
  assert.deepStrictEqual(lex2recept({ id: rad[0], transkription: rad[1], ord: rad[2] }, symboler), lex2recept(rad, symboler));
});

test('en rad med lucksymbol ger etikett och inget recept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const hej = lex2recept(await fixturRad('00032'), medLucka); // 'vid sidan av' som lucka B9
  assert.equal(hej.lucka, 'B9');
  assert.equal(hej.etikett, 'kräver B9');
  assert.equal(hej.steg, undefined);
  assert.equal(hej.form, undefined);
  // Sedan sprint 43 (B33) har 'ovanpå' token, så kaffe väntar inte längre på B10.
  const kaffe = lex2recept(await fixturRad('02042'), symboler);
  assert.notEqual(kaffe.lucka, 'B10');
});

test('okänd symbol och tom rad ger lucka i stället för recept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const okand = lex2recept(['99999', 'xyz', 'test'], symboler);
  assert.equal(okand.lucka, 'B28');
  assert.match(okand.etikett, /^kräver B28/);
  assert.equal(lex2recept({ id: '99998', transkription: '', ord: 'tom' }, symboler).lucka, 'B28');
});

test('determinism: samma rad ger samma recept två gånger', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  for (const id of ['03442', '00032', '02042']) {
    const rad = await fixturRad(id);
    const a = lex2recept(rad, symboler);
    const b = lex2recept(rad, symboler);
    assert.deepStrictEqual(a, b);
    assert.equal(JSON.stringify(a), JSON.stringify(b), 'samma nyckelordning');
  }
});

test('kaffe utan ovanpå-symbolen ger tvåhandsrecept med cirkel som klarar valideraRecept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('02042');
  const utan = [...rad[1]].filter((c) => c.codePointAt(0) !== 0x10c939).join(''); // B10 bortplockad
  const r = lex2recept([rad[0], utan, rad[2]], symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.V.form, 'knuten');
  assert.deepStrictEqual(r.start, { kontakt: 'andra' });
  assert.ok(r.steg.some((s) => s.typ === 'cirkel' && s.u === 'fram' && s.w === 'vänster'));
  assert.deepStrictEqual(valideraRecept('kaffe-utkast', r), []);
});

test('B7/B35 (sprint 44): token steg.fingrar och steg.tvahand följer med till receptets steg', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('03442');
  // tack med spelar (U+10C973) efter rörelsen: steget får fingrar spela.
  const spela = lex2recept([rad[0], rad[1] + String.fromCodePoint(0x10c973), rad[2]], symboler);
  assert.equal(spela.lucka, undefined, JSON.stringify(spela));
  assert.ok(spela.steg.some((s) => s.typ === 'för' && s.fingrar === 'spela'), JSON.stringify(spela.steg));
  assert.deepStrictEqual(valideraRecept('tack-spela', spela), []);
  // En tvåhandsrörelse utan passiv hand tappas inte tyst utan ger lucka.
  const enhand = lex2recept([rad[0], rad[1] + String.fromCodePoint(0x10c979), rad[2]], symboler);
  assert.equal(enhand.lucka, 'B28', JSON.stringify(enhand));
  // kaffe (två händer) med divergerar efter en rak rörelse: steget får tvahand.
  const k = await fixturRad('02042');
  const utan = [...k[1]].filter((c) => ![0x10c939].includes(c.codePointAt(0))).join('');
  const tva = lex2recept([k[0], utan + String.fromCodePoint(0x10c983, 0x10c979), k[2]], symboler);
  assert.equal(tva.lucka, undefined, JSON.stringify(tva));
  assert.ok(tva.steg.some((s) => s.typ === 'för' && s.tvahand === 'divergera'), JSON.stringify(tva.steg));
});

// B36 (sprint 47): flera segment. Syntetiska transkriptioner byggs av tack (03442) och
// avgränsaren U+10C97C eller U+10C960.
const AVGR1 = String.fromCodePoint(0x10c97c);
const AVGR2 = String.fromCodePoint(0x10c960);

test('B36: två segment ger rörelserna från båda segmenten i ordning och klarar valideraRecept', async () => {
  const { lex2recept, delaSegment } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('03442');
  const ett = lex2recept(rad, symboler);
  const rorelser = ett.steg.filter((s) => s.typ !== 'håll');
  for (const avgr of [AVGR1, AVGR2]) {
    assert.equal(delaSegment(rad[1] + avgr + rad[1], symboler).length, 2);
    const tva = lex2recept([rad[0], rad[1] + avgr + rad[1], rad[2]], symboler);
    assert.equal(tva.lucka, undefined, JSON.stringify(tva));
    // Segment 2 har samma hand, så bara kontakten och rörelsen tillkommer, efter segment 1.
    const r2 = tva.steg.filter((s) => s.typ !== 'håll');
    assert.deepStrictEqual(r2.slice(0, rorelser.length), rorelser, 'segment 1 först');
    assert.deepStrictEqual(r2.slice(-rorelser.length), rorelser, 'segment 2 sist');
    assert.ok(r2.length > rorelser.length);
    assert.deepStrictEqual(valideraRecept('tack-tva', tva), []);
  }
});

test('B36: ny handform i segment 2 blir ett formbyte mellan segmenten', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('03442');
  const form = symboler.rader.find((r) => r.token?.form && r.token.form !== 'T');
  const andra = String.fromCodePoint(parseInt(form.kod.slice(2), 16));
  const r = lex2recept([rad[0], rad[1] + AVGR1 + andra, rad[2]], symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.form, 'T');
  const byt = r.steg.findIndex((s) => s.typ === 'form');
  assert.equal(r.steg[byt].till, form.token.form);
  assert.ok(byt > r.steg.findIndex((s) => s.typ === 'för'), 'formbytet kommer efter segment 1:s rörelse');
  assert.deepStrictEqual(valideraRecept('tack-form', r), []);
});

test('B36: samma tvåsegmentsrad ger samma recept och ett otolkbart segment ger lucka', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('03442');
  const t = rad[1] + AVGR2 + rad[1];
  const a = lex2recept([rad[0], t, rad[2]], symboler);
  assert.equal(JSON.stringify(a), JSON.stringify(lex2recept([rad[0], t, rad[2]], symboler)));
  const otolkbar = lex2recept([rad[0], rad[1] + AVGR1 + 'xyz', rad[2]], symboler);
  assert.equal(otolkbar.lucka, 'B28');
  assert.equal(otolkbar.steg, undefined);
  const hej = await fixturRad('00032'); // lucksymbol B9 i segment 2
  assert.equal(lex2recept([rad[0], rad[1] + AVGR1 + hej[1], rad[2]], medLucka).lucka, 'B9');
});

test('B36: tecken.mjs skriver andelen omvandlade utan AI', async () => {
  const { omvandladeRad } = await imp('verktyg/tecken.mjs');
  assert.equal(omvandladeRad(4, 24), 'omvandlade utan AI: 4 av 24 (16,7 %)');
  assert.equal(omvandladeRad(0, 0), 'omvandlade utan AI: 0 av 0 (0,0 %)');
});

// Testaren (sprint 47): jämförelsen före/efter i npm run tecken. { segment: false } ger
// beteendet före B36 (hela transkriptionen som ett segment).
test('B36: segment: false ger beteendet före B36 och raden visar före och efter', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const { omvandladeRad, korKedja } = await imp('verktyg/tecken.mjs');
  const rad = await fixturRad('03442');
  // Ett segment: samma recept med och utan segmentdelning.
  assert.equal(JSON.stringify(lex2recept(rad, symboler, { segment: false })), JSON.stringify(lex2recept(rad, symboler)));
  // Två segment med formbyte ger recept efter B36 och ett annat utfall före.
  const form = symboler.rader.find((r) => r.token?.form && r.token.form !== 'T');
  const tva = [rad[0], rad[1] + AVGR1 + String.fromCodePoint(parseInt(form.kod.slice(2), 16)), rad[2]];
  assert.equal(lex2recept(tva, symboler).lucka, undefined);
  assert.notEqual(JSON.stringify(lex2recept(tva, symboler, { segment: false })), JSON.stringify(lex2recept(tva, symboler)));
  assert.equal(omvandladeRad(4, 24, 3), 'omvandlade utan AI: 4 av 24 (16,7 %), före B36 (ett segment): 3 av 24 (12,5 %)');
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'b36-'));
  const r = korKedja({ kalla: path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), utKatalog: kat, datum: '2026-12-20' });
  assert.ok(Number.isInteger(r.omvandladeFore) && r.omvandladeFore <= r.omvandlade && r.omvandlade <= r.tecken, JSON.stringify([r.omvandladeFore, r.omvandlade, r.tecken]));
});
