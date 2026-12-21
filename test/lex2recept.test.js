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
  // Sprint 51: kaffe har en tillagd växelvis-symbol i fixturen (testrad för väntelistan); här
  // används den riktiga raden.
  if (id === '02042') return [rad[0], rad[1].replace(String.fromCodePoint(0x10c987), ''), ...rad.slice(2)];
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
  // B42 (sprint 50): tom transkription har en egen lucka-kod (LUCKA_UTAN_HANDFORM).
  const { LUCKA_UTAN_HANDFORM } = await imp('verktyg/lex2recept.mjs');
  assert.equal(lex2recept({ id: '99998', transkription: '', ord: 'tom' }, symboler).lucka, LUCKA_UTAN_HANDFORM);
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

// B42 (sprint 50): slå, vrid och upprepa. Raderna ur lexikondumpen ligger i
// test/fixturer/b42-rader.csv (bara de rader som används, aldrig hela dumpen).
async function b42Rad(id) {
  const { lasCsv } = await imp('verktyg/lexikon.mjs');
  const rader = lasCsv(fs.readFileSync(path.join(rot, 'test/fixturer/b42-rader.csv'), 'utf8'));
  const rad = rader.find((r) => r[0] === id);
  assert.ok(rad, `raden ${id} finns i b42-rader.csv`);
  return rad;
}
async function b42Recept(id) {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(await b42Rad(id), symboler);
  assert.equal(r.lucka, undefined, `${id} ger recept, inte lucka: ${JSON.stringify(r)}`);
  assert.deepEqual(valideraRecept(r.ord, r), [], `${id} klarar valideraRecept`);
  return r;
}
const platta = (steg) => steg.flatMap((s) => (s.typ === 'upprepa' ? [s, ...platta(s.steg)] : [s]));

test('B42: slå (dricka 01377, slås uppåt) blir ett slå-steg uppåt och klarar valideraRecept', async () => {
  const r = await b42Recept('01377');
  const sla = r.steg.filter((s) => s.typ === 'slå');
  assert.equal(sla.length, 1);
  assert.equal(sla[0].hall, 'upp');
});

test('B42: slå samtidigt som förs (varsågod 00278, långsam 02842) ger för-steg och slå-steg åt samma håll', async () => {
  for (const [id, hall] of [['00278', 'fram'], ['02842', 'höger']]) {
    const r = await b42Recept(id);
    const typer = r.steg.map((s) => s.typ);
    assert.deepEqual(typer, ['håll', 'för', 'slå', 'håll'], id);
    assert.equal(r.steg[1].hall, hall);
    assert.equal(r.steg[2].hall, hall);
  }
});

test('B42: slå i sidled (nej 00274, var 02847) blir upprepade slag åt vänster och höger', async () => {
  for (const id of ['00274', '02847']) {
    const r = await b42Recept(id);
    const upp = r.steg.find((s) => s.typ === 'upprepa');
    assert.ok(upp, id);
    assert.equal(upp.n, 2);
    assert.deepEqual(upp.steg.map((s) => [s.typ, s.hall]), [['slå', 'vänster'], ['slå', 'höger']]);
  }
});

test('B42: vrid (förstå 02570, teckenspråk 05382) blir ett vrid-steg med till och klarar valideraRecept', async () => {
  const f = await b42Recept('02570');
  assert.deepEqual(f.steg.filter((s) => s.typ === 'vrid').map((s) => s.till), ['in']);
  const t = await b42Recept('05382');
  const typer = platta(t.steg).map((s) => s.typ);
  assert.ok(typer.indexOf('vrid') >= 0 && typer.indexOf('vrid') < typer.indexOf('slå'), 'vrids sedan inåt och slås åt vänster');
});

test('B42: upprepa (äta 01267) ger upprepade kontakter med munnen och klarar valideraRecept', async () => {
  const r = await b42Recept('01267');
  assert.deepEqual(r.start, { kontakt: 'mun' });
  const upp = r.steg.find((s) => s.typ === 'upprepa');
  assert.ok(upp);
  assert.equal(upp.n, 2);
  assert.ok(upp.steg.some((s) => s.typ === 'kontakt' && s.kontakt === 'mun'));
});

test('B42: upprepa efter rörelsesteg lägger stegen före symbolen i upprepa', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await b42Rad('01377');
  // dricka följt av upprepa (U+10C97B): slaget ska upprepas, inte dubbleras utanför.
  const r = lex2recept([rad[0], rad[1] + String.fromCodePoint(0x10c97b), rad[2]], symboler);
  assert.deepEqual(valideraRecept(r.ord, r), []);
  const upp = r.steg.find((s) => s.typ === 'upprepa');
  assert.ok(upp);
  assert.deepEqual(upp.steg.map((s) => s.typ), ['slå']);
  assert.equal(r.steg.filter((s) => s.typ === 'slå').length, 0);
});

test('B42: tecken utan handform (döv 09448) får lucka-koden för tecken utan transkription', async () => {
  const { lex2recept, LUCKA_UTAN_HANDFORM } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(await b42Rad('09448'), symboler);
  assert.equal(r.lucka, LUCKA_UTAN_HANDFORM);
  assert.notEqual(r.lucka, 'B28');
  assert.equal(r.etikett, 'kräver ' + LUCKA_UTAN_HANDFORM);
  assert.equal(r.steg, undefined);
  const backlogg = fs.readFileSync(path.join(rot, 'docs/backlogg.csv'), 'utf8');
  assert.match(backlogg, new RegExp('^' + LUCKA_UTAN_HANDFORM + ';', 'm'), 'lucka-koden finns som id i backloggen');
});

test('B42: samma slå-, vrid- och upprepa-rad ger samma recept två gånger', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  for (const id of ['00274', '05382', '01267']) {
    const rad = await b42Rad(id);
    assert.deepEqual(lex2recept(rad, symboler), lex2recept(rad, symboler), id);
  }
});

test('B42: passiv hand med attityd i lägesfältet (igen 03176, hjälp 19924) ger V-hand och klarar valideraRecept', async () => {
  const igen = await b42Recept('03176');
  assert.equal(igen.V.form, igen.form, 'V-handen till höger handens form (V-händer)');
  assert.equal(igen.V.rikt, 'fram');
  assert.equal(igen.V.vrid, 'upp');
  assert.equal(igen.rikt, 'fram');
  assert.equal(igen.vrid, 'ned');
  assert.deepEqual(igen.start, { kontakt: 'andra' });
  const hjalp = await b42Recept('19924');
  assert.ok(hjalp.V);
});

test('B42: högerriktad attityd (U+10C954) före handformen tolkas (förstå 07617) och slås uppåt', async () => {
  const r = await b42Recept('07617');
  assert.equal(r.V.rikt, 'vänster', 'lexikonets höger speglas för V-handen');
  assert.deepEqual(r.steg.filter((s) => s.typ === 'slå').map((s) => s.hall), ['upp']);
});

test('B42: handformen U+10C923 efter förändras (vem 00123) blir formbyte till vinkel inom upprepa', async () => {
  const r = await b42Recept('00123');
  assert.equal(r.form, 'flat');
  const upp = r.steg.find((s) => s.typ === 'upprepa');
  assert.ok(upp);
  assert.deepEqual(upp.steg.map((s) => [s.typ, s.till]), [['form', 'vinkel']]);
});

// Sprint 50 (testaren): en ensam tvåhandsmodifikator i segment 2 är själv rörelsen, så inte
// och vad ger inte längre B28 'rörelsen utan typ' (klart-när B42: ingen pilotrad med B28).
test('B42: ensam tvåhandsmodifikator (vad 00644, konvergerar och upprepas) blir för-steg med tvahand fram, tillbaka, fram', async () => {
  const r = await b42Recept('00644');
  const tva = r.steg.filter((s) => s.tvahand !== undefined).map((s) => s.tvahand);
  assert.deepEqual(tva, ['konvergera', 'divergera', 'konvergera']);
  assert.ok(!r.steg.some((s) => s.typ === 'upprepa'), 'tvahand ligger på toppnivå, inte inne i upprepa');
});

test('B42: divergerar följt av slå (inte 00646) ger för-steg med tvahand och ett slå-steg framåt', async () => {
  const r = await b42Recept('00646');
  assert.ok(r.steg.some((s) => s.typ === 'för' && s.tvahand === 'divergera'));
  assert.ok(r.steg.some((s) => s.typ === 'slå' && s.hall === 'fram'));
});

// B42 (sprint 51): dumpens rader för bil och förlåt (test/fixtur/lexikon-b42-s51.csv).
async function s51Rad(id) {
  const { lasCsv } = await imp('verktyg/lexikon.mjs');
  const rader = lasCsv(fs.readFileSync(path.join(rot, 'test/fixtur/lexikon-b42-s51.csv'), 'utf8'));
  const rad = rader.find((r) => r[0] === id);
  assert.ok(rad, `raden ${id} finns i fixturen`);
  return rad;
}

test('B42 (sprint 51): bil (02158, växelvis) blir ett tvåhandsrecept i motfas som klarar valideraRecept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(await s51Rad('02158'), symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.hander, 'båda');
  assert.equal(r.vaxelvis, true);
  assert.equal(r.form, 'knuten');
  assert.deepEqual(r.start, { lage: 'neutral' });
  const upp = r.steg.find((s) => s.typ === 'upprepa');
  assert.ok(upp, 'rörelsen upprepas');
  assert.deepEqual(upp.steg.map((s) => s.hall), ['upp', 'ned']);
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  assert.deepEqual(valideraRecept('bil', r), []);
});

test('B42 (sprint 51): växelvis med en hand ger lucka B42, inte ett recept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const rad = await fixturRad('02042');
  const r = lex2recept([rad[0], rad[1] + String.fromCodePoint(0x10c987), rad[2]], symboler);
  assert.equal(r.lucka, 'B42');
});

test('B42 (sprint 51): förlåt (10053) läser passiva handen i segment 2 som en stilla vänsterhand', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(await s51Rad('10053'), symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.deepEqual(r.start, { kontakt: 'kind' });
  assert.equal(r.V.form, 'flat');
  assert.deepEqual(r.V.start, { lage: 'neutralmitt' });
  assert.ok(r.steg.some((s) => s.typ === 'kontakt' && s.kontakt === 'andra'), 'kontakt ovanpå flata handen');
  assert.ok(r.steg.some((s) => s.typ === 'för' && s.hall === 'höger'));
  const { valideraRecept } = require(path.join(rot, 'motor/validera.js'));
  assert.deepEqual(valideraRecept('förlåt', r), []);
});

// E5 (sprint 57): startläget 'andra' finns bara som kontaktmål i motorn. Tvåhandstecken utan
// startkontakt börjar i neutralrummet. vad (00644) ur lexikonet (SU, CC BY-NC-SA 4.0) står här
// som en använd rad, eftersom fixturen inte har den.
const VAD = ['00644', '\u{10C934}\u{10C938}\u{10C922}\u{10C922}\u{10C934}\u{10C938}\u{10C985}\u{10C97C}\u{10C97B}', 'vad'];

test('E5: inget recept har start.lage andra, och vad börjar i neutralrummet och klarar valideraRecept', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const { lasCsv } = await imp('verktyg/lexikon.mjs');
  const rader = lasCsv(fs.readFileSync(path.join(rot, 'test/fixtur/lexikon-utdrag.csv'), 'utf8'));
  for (const rad of [...rader, VAD]) {
    const r = lex2recept(rad, symboler);
    if (r.lucka) continue;
    assert.notEqual(r.start?.lage, 'andra', `${rad[2]} (${rad[0]}) har start.lage 'andra'`);
  }
  const vad = lex2recept(VAD, symboler);
  assert.equal(vad.lucka, undefined, JSON.stringify(vad));
  assert.ok(vad.V, 'vad är ett tvåhandstecken');
  assert.deepStrictEqual(vad.start, { lage: 'neutralmitt' });
  assert.deepStrictEqual(valideraRecept('vad-utkast', vad), []);
});

test('E5: de inlagda pilottecknen hjälp, inte och vad ligger i spelet som ogranskade utkast med lex', () => {
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const kategoriserade = new Set(omfang.kategorier.flatMap((k) => k.tecken));
  for (const [ord, lex] of [['hjälp', '19924'], ['inte', '00646'], ['vad', '00644']]) {
    assert.equal(tecken[ord]?.lex, lex, `${ord} har lex ${lex}`);
    assert.notEqual(tecken[ord].start?.lage, 'andra');
    assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
    assert.equal(granskning.tecken[ord]?.status, 'utkast', `${ord} är ett ogranskat utkast`);
    assert.ok(kategoriserade.has(ord), `${ord} har en kategori i omfang.json`);
  }
});

// E5 (sprint 58): reglerna för pilottecknen som föll i kontrolleraTecken. teckenspråk (05382) och
// vem (00123) ur lexikonet (SU, CC BY-NC-SA 4.0) står här som använda rader.
const TECKENSPRAK = ['05382', '\u{10C943}\u{10C954}\u{10C958}\u{10C943}\u{10C935}\u{10C937}\u{10C967}\u{10C961}\u{10C97C}\u{10C972}\u{10C98A}\u{10C971}\u{10C988}\u{10C97C}\u{10C91F}\u{10C963}', 'teckenspråk'];
const VEM = ['00123', '\u{10C91B}\u{10C922}\u{10C935}\u{10C958}\u{10C91F}\u{10C97C}\u{10C986}\u{10C923}\u{10C97C}\u{10C97B}', 'vem'];

test('E5 handleden: en för-rörelse direkt före vrid eller slå kortas till halva längden', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(TECKENSPRAK, symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  const i = r.steg.findIndex((s) => s.typ === 'vrid' || s.typ === 'slå');
  assert.ok(i > 0, 'teckenspråk har en vridning');
  assert.equal(r.steg[i - 1].typ, 'för');
  assert.equal(r.steg[i - 1].langd, 0.06);
  // Övriga för-rörelser behåller standardlängden.
  assert.ok(r.steg.slice(i).filter((s) => s.typ === 'för').every((s) => s.langd === 0.12));
});

test('E5 farten och läget: kontakt utan eget läge i ett senare segment går till föregående läge, långsammare', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(TECKENSPRAK, symboler);
  const kontakt = r.steg.filter((s) => s.typ === 'kontakt');
  assert.deepStrictEqual(kontakt, [{ typ: 'kontakt', kontakt: 'andra', tid: 0.45 }]);
  assert.deepStrictEqual(valideraRecept('teckenspråk-utkast', r), []);
});

test('E5 kroppen: startkontakt mot hakan lyfts framåt, och ett upprepat formbyte går långsammare', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(VEM, symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.deepStrictEqual(r.start, { kontakt: 'haka', lyft: 0.04 });
  const upp = r.steg.find((s) => s.typ === 'upprepa');
  assert.deepStrictEqual(upp.steg, [{ typ: 'form', till: 'vinkel', tid: 0.4 }]);
  assert.deepStrictEqual(valideraRecept('vem-utkast', r), []);
  // Ansiktets lägen lyfts inte: äta börjar fortfarande i { kontakt: 'mun' } (testet för upprepa ovan).
});

test('E5 (sprint 58): teckenspråk och vem ligger i spelet som ogranskade utkast och klarar kontrolleraTecken', () => {
  for (const f of ['engine', 'signs', 'utseende', 'kontroll']) require(path.join(rot, 'motor', f + '.js'));
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const kategoriserade = new Set(omfang.kategorier.flatMap((k) => k.tecken));
  for (const [ord, lex] of [['teckenspråk', '05382'], ['vem', '00123']]) {
    assert.equal(tecken[ord]?.lex, lex, `${ord} har lex ${lex}`);
    assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
    assert.deepStrictEqual(globalThis.TeckenKontroll.kontrolleraTecken(tecken[ord]).fel, []);
    assert.equal(granskning.tecken[ord]?.status, 'utkast', `${ord} är ett ogranskat utkast`);
    assert.ok(kategoriserade.has(ord), `${ord} har en kategori i omfang.json`);
    assert.ok(tecken[ord].mun === undefined || tecken[ord].munKalla === 'auto', 'munspåret är neutralt eller ett utkast ur ordet (A11)');
  }
});

// E5 (sprint 59): reglerna för hörande (02664) och förstå (02570). Raderna ur lexikonet (SU,
// CC BY-NC-SA 4.0) står här som använda rader; dumpen checkas aldrig in.
const HORANDE = ['02664', '\u{10C907}\u{10C948}\u{10C953}\u{10C959}\u{10C91F}\u{10C97C}\u{10C963}', 'hörande'];
const FORSTA = ['02570', '\u{10C903}\u{10C948}\u{10C935}\u{10C936}\u{10C966}\u{10C961}\u{10C972}\u{10C98A}', 'förstå'];
const ladda = () => { for (const f of ['engine', 'signs', 'utseende', 'kontroll']) require(path.join(rot, 'motor', f + '.js')); return globalThis; };

test('E5 sidhuvudet: startkontakt mot örat lyfts minst 0,05 m utåt och framåt, och handen slutar vid ytan', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(HORANDE, symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.start.kontakt, 'öra');
  assert.ok(r.start.lyft >= 0.05, 'lyftet är minst 0,05 m');
  assert.deepStrictEqual(r.start.lyftHall, ['höger', 'fram']);
  assert.deepStrictEqual(valideraRecept('hörande-utkast', r), []);
  const { Tecken: T, TeckenUtseende: U, TeckenKontroll: K } = ladda();
  // Utan lyftet går pekfingret in i huvudkapseln; med lyftet är kollisionen 0 för alla tecknare.
  const utan = structuredClone(r);
  delete utan.start.lyft; delete utan.start.lyftHall;
  assert.ok(K.kollision(utan).fel.length > 0, 'utan lyft går handen in i huvudet');
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      assert.deepStrictEqual(K.kontrolleraTecken(r, { utseende: u }).fel, [], u.namn);
    }
  } finally { T.sattFigur(); }
  // Hakan och bålen behåller sitt lyft på 0,04 m (vem).
  assert.deepStrictEqual(lex2recept(VEM, symboler).start, { kontakt: 'haka', lyft: 0.04 });
});

test('E5 pannan: startläget vid pannan sänks med rörelsens amplitud så att handen håller sig i bild', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(FORSTA, symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.start.lage, 'panna');
  const upp = r.steg.filter((s) => s.typ === 'för' && s.hall === 'upp').reduce((s, x) => s + x.langd, 0);
  assert.ok(upp > 0, 'förstå förs uppåt');
  assert.ok(-r.start.flytt[1] >= upp, 'startläget sänks minst med uppåtrörelsens amplitud');
  assert.ok(r.start.flytt[2] > 0, 'och flyttas fram från pannan');
  assert.deepStrictEqual(valideraRecept('förstå-utkast', r), []);
  const { Tecken: T, TeckenUtseende: U, TeckenKontroll: K } = ladda();
  const utan = structuredClone(r);
  delete utan.start.flytt;
  assert.ok(K.bild(utan).fel.length > 0, 'utan sänkningen hamnar handen utanför bild');
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      assert.deepStrictEqual(K.kontrolleraTecken(r, { utseende: u }).fel, [], u.namn);
    }
  } finally { T.sattFigur(); }
});

test('E5 (sprint 59): hörande och förstå ligger i spelet som ogranskade utkast, och spelet har minst 22 tecken', () => {
  ladda();
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const kat = (ord) => omfang.kategorier.find((k) => k.tecken.includes(ord))?.id;
  assert.ok(Object.keys(tecken).length >= 22);
  for (const [ord, lex, k] of [['hörande', '02664', 'pekningar-personer'], ['förstå', '02570', 'raddning']]) {
    assert.equal(tecken[ord]?.lex, lex, `${ord} har lex ${lex}`);
    assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
    assert.deepStrictEqual(globalThis.TeckenKontroll.kontrolleraTecken(tecken[ord]).fel, []);
    assert.equal(granskning.tecken[ord]?.status, 'utkast', `${ord} är ett ogranskat utkast`);
    assert.equal(kat(ord), k, `${ord} har kategorin ${k}`);
    assert.ok(tecken[ord].mun === undefined || tecken[ord].munKalla === 'auto', 'munspåret är neutralt eller ett utkast ur ordet (A11)');
  }
});

// E4 (sprint 60): första halvan av batch 2 (pekningar och personer), framtagna med npm run tecken
// mot lexikondumpen. jag (02798, handen går in i bålen) och pojke (05903, utanför bild) togs bort,
// barn (00257) väntar på den öppna regelfrågan för U+10C978 (förs kort nedåt, B39), du (02817) och din (00275)
// på U+10C975 (förs kort framåt, B39) och vi (05491) på U+10C96F (båge, B39).
test('E4 (sprint 60): sex pekningar och personer ligger i spelet som ogranskade utkast med lexikonlänk och kategori', () => {
  ladda();
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const urval = fs.readFileSync(path.join(rot, 'data/lexikon/urval.csv'), 'utf8');
  const kat = (ord) => omfang.kategorier.find((k) => k.tecken.includes(ord))?.id;
  const nya = [['ni', '15855'], ['de', '15606'], ['själv', '02365'],
    ['person', '00594'], ['mamma', '00188'], ['pappa', '02557']];
  assert.ok(Object.keys(tecken).length >= 28);
  for (const [ord, lex] of nya) {
    assert.equal(tecken[ord]?.lex, lex, `${ord} har lex ${lex}`);
    assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
    assert.deepStrictEqual(globalThis.TeckenKontroll.kontrolleraTecken(tecken[ord]).fel, [], ord);
    assert.equal(granskning.tecken[ord]?.status, 'utkast', `${ord} är ett ogranskat utkast`);
    assert.equal(kat(ord), 'pekningar-personer', `${ord} har kategorin pekningar-personer`);
    assert.ok(tecken[ord].mun === undefined || tecken[ord].munKalla === 'auto', 'munspåret är neutralt eller ett utkast ur ordet (A11)');
    assert.ok(urval.includes(`\n${lex};${ord};`), `${ord} har sin lexikonrad i urval.csv`);
  }
  // Sprint 61 (E4): du, din, vi och barn kom in när regelfrågorna avgjordes. Sprint 62: jag kom in
  // med regeln för pekning mot den egna kroppen (testet nedan); pojke faller fortfarande.
  assert.equal(tecken.pojke, undefined, 'pojke faller på kontrollerna och ligger inte i spelet');
});

// E4 (sprint 61): regelfrågorna för korta rörelser är avgjorda. Lexikonraderna (SU, CC BY-NC-SA 4.0)
// är fixturer: du (02817) och din (00275) har 'förs kort framåt' (U+10C975), barn (00257) har
// 'förs kort nedåt' (U+10C978) och vi (05491) har bågen (U+10C96F).
const RADER_61 = {
  du: ['02817', '\u{10C948}\u{10C934}\u{10C936}\u{10C975}', 'du'],
  din: ['00275', '\u{10C922}\u{10C935}\u{10C937}\u{10C975}', 'din'],
  barn: ['00257', '\u{10C922}\u{10C934}\u{10C959}\u{10C963}\u{10C978}\u{10C97B}', 'barn'],
  // barn (06020, variant): Flata handen, framåtriktad och nedåtvänd, förs kort nedåt.
  barnKort: ['06020', '\u{10C922}\u{10C934}\u{10C959}\u{10C978}', 'barn'],
  vi: ['05491', '\u{10C948}\u{10C956}\u{10C958}\u{10C963}\u{10C96F}\u{10C98A}', 'vi'],
};
const rad61 = (kod) => symboler.rader.find((r) => r.kod === kod);

test('E4 (sprint 61) regel U+10C975: förs kort framåt blir ett för-steg framåt på 0,06 m och 0,3 s (du)', async () => {
  const { lex2recept, LANGD_KORT } = await imp('verktyg/lex2recept.mjs');
  assert.equal(LANGD_KORT, 0.06);
  assert.match(rad61('U+10C975')['regel-ok'], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(rad61('U+10C975').token['steg.langd'], 0.06);
  for (const ord of ['du', 'din']) {
    const r = lex2recept(RADER_61[ord], symboler);
    assert.equal(r.lucka, undefined, ord);
    const for_ = r.steg.filter((s) => s.typ === 'för');
    assert.deepEqual(for_, [{ typ: 'för', langd: 0.06, tid: 0.3, hall: 'fram' }], ord);
    assert.deepEqual(valideraRecept(ord, r), []);
  }
});

test('E4 (sprint 61) regel U+10C978: förs kort nedåt ger en kort rörelse på 0,06 m och 0,3 s (barn 06020)', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  assert.match(rad61('U+10C978')['regel-ok'], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(rad61('U+10C978').token['steg.langd'], 0.06);
  const r = lex2recept(RADER_61.barnKort, symboler);
  assert.equal(r.lucka, undefined);
  assert.deepEqual(r.steg.filter((s) => s.typ === 'för'), [{ typ: 'för', langd: 0.06, tid: 0.3, hall: 'ned' }]);
  assert.deepEqual(valideraRecept('barn', r), []);
  // barn i spelet (00257): 'förs åt höger med korta upprepade nedåtrörelser' är en sammansatt
  // rörelse (höger och ned i samma för-steg, upprepad); den första symbolen (förs åt höger) ger längden.
  const b = lex2recept(RADER_61.barn, symboler);
  const upp = b.steg.find((s) => s.typ === 'upprepa');
  assert.ok(upp && [].concat(upp.steg[0].hall).includes('ned'), 'barn 00257 har upprepade rörelser nedåt');
});

test('E4 (sprint 61) regel U+10C96F: bågen ger en båge i neutralrummet (vi)', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  assert.match(rad61('U+10C96F')['regel-ok'], /^\d{4}-\d{2}-\d{2}$/);
  const r = lex2recept(RADER_61.vi, symboler);
  assert.equal(r.lucka, undefined);
  const b = r.steg.find((s) => s.typ === 'båge');
  assert.ok(b, 'vi har ett bågsteg');
  assert.ok(b.langd >= 0.08 && b.langd <= 0.12, 'bågen är ca 0,1 m');
});

test('E4 (sprint 61): du, din, vi och barn ligger i spelet och klarar kontrollerna för alla förvalda tecknare', () => {
  ladda();
  const T = globalThis.Tecken, U = globalThis.TeckenUtseende, K = globalThis.TeckenKontroll;
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const urval = fs.readFileSync(path.join(rot, 'data/lexikon/urval.csv'), 'utf8');
  const kat = (ord) => omfang.kategorier.find((k) => k.tecken.includes(ord))?.id;
  const nya = [['du', '02817', 'pekningar-personer'], ['din', '00275', 'pekningar-personer'],
    ['vi', '05491', 'pekningar-personer'], ['barn', '00257', 'familj']];
  try {
    for (const [ord, lex, k] of nya) {
      assert.equal(tecken[ord]?.lex, lex, ord);
      assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
      for (const u of U.FORVAL) {
        T.sattFigur(U.los(u).matt);
        assert.deepStrictEqual(K.kontrolleraTecken(tecken[ord]).fel, [], ord + ' / ' + u.namn);
      }
      assert.equal(granskning.tecken[ord]?.status, 'utkast', ord);
      assert.equal(kat(ord), k, ord);
      assert.ok(tecken[ord].mun === undefined || tecken[ord].munKalla === 'auto', 'munspåret är neutralt eller ett utkast ur ordet (A11)');
      assert.ok(urval.includes(`\n${lex};${ord};tydlig-3d;`), ord + ' har sin lexikonrad i urval.csv');
    }
  } finally {
    T.sattFigur();
  }
});

// E4 (sprint 62): regeln för pekning mot den egna kroppen. Lexikonraden för jag (02798, SU,
// CC BY-NC-SA 4.0) är fixtur: 'Pekfingret, inåtriktat och högervänt, förs inåt till kontakt med bröstet'.
const JAG = ['02798', '\u{10C913}\u{10C948}\u{10C955}\u{10C957}\u{10C984}\u{10C97C}\u{10C91F}', 'jag'];

test('E4 (sprint 62) pekning mot den egna kroppen: jag börjar framför bröstet och förs inåt till kontakt', async () => {
  const { lex2recept, RIKT_PEK_KROPP, LYFT_PEK_START } = await imp('verktyg/lex2recept.mjs');
  const r = lex2recept(JAG, symboler);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  assert.equal(r.form, 'pek');
  assert.deepStrictEqual(r.rikt, [...RIKT_PEK_KROPP], 'pekfingret pekar inåt och lite mot kroppens mitt');
  assert.ok(RIKT_PEK_KROPP.filter((h) => h === 'in').length > RIKT_PEK_KROPP.length / 2, 'riktningen är mest inåt');
  assert.deepStrictEqual(r.start, { kontakt: 'bröst', lyft: LYFT_PEK_START }, 'start framför bröstet');
  const rorelse = r.steg.filter((s) => s.typ !== 'håll');
  assert.equal(rorelse.length, 1);
  assert.equal(rorelse[0].typ, 'kontakt');
  assert.equal(rorelse[0].kontakt, 'bröst');
  assert.ok(rorelse[0].lyft < LYFT_PEK_START, 'handen förs inåt mot bröstet');
  assert.deepStrictEqual(valideraRecept('jag', r), []);
  ladda();
  const T = globalThis.Tecken, U = globalThis.TeckenUtseende, K = globalThis.TeckenKontroll;
  try {
    for (const u of U.FORVAL) {
      T.sattFigur(U.los(u).matt);
      assert.deepStrictEqual(K.kontrolleraTecken(r).fel, [], 'jag / ' + u.namn);
    }
  } finally {
    T.sattFigur();
  }
});

test('E4 (sprint 62) pekningsregeln gäller bara inåtriktat pekfinger vid bålen', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  // du pekar framåt och påverkas inte.
  const du = lex2recept(['02817', '\u{10C948}\u{10C934}\u{10C936}\u{10C975}', 'du'], symboler);
  assert.equal(du.rikt, 'fram');
  // Samma transkription som jag men med flat hand: regeln gäller inte.
  const flat = lex2recept(['x', JAG[1].replace('\u{10C948}', '\u{10C922}'), 'x'], symboler);
  assert.notEqual(JAG[1], JAG[1].replace('\u{10C948}', '\u{10C922}'));
  if (!flat.lucka) assert.equal(flat.rikt, 'in');
});

test('E4 (sprint 62) steg.tur: i sidled, djupled och höjdled blir fram och tillbaka ett par gånger', async () => {
  const { lex2recept } = await imp('verktyg/lex2recept.mjs');
  const sym = symboler;
  const tur = (kod) => sym.rader.find((x) => x.kod === kod).token['steg.tur'];
  for (const kod of ['U+10C964', 'U+10C965', 'U+10C968']) assert.equal(tur(kod), true, kod);
  // vatten 05627: 'förs upp och ner ett par gånger' (andra segmentet).
  const r = lex2recept(['05627', '\u{10C91B}\u{10C945}\u{10C935}\u{10C936}\u{10C91F}\u{10C960}\u{10C945}\u{10C935}\u{10C936}\u{10C968}', 'vatten'], sym);
  assert.equal(r.lucka, undefined, JSON.stringify(r));
  const u = r.steg.find((s) => s.typ === 'upprepa');
  assert.ok(u, 'ett upprepa-steg');
  assert.equal(u.n, 2);
  assert.deepStrictEqual(u.steg.map((s) => s.hall), ['upp', 'ned']);
  assert.ok(!JSON.stringify(r).includes('"tur"'), 'tur-markören följer inte med till receptet');
});

test('E4 (sprint 62): jag och Familj, Mat och fika ligger i spelet som ogranskade utkast och klarar kontrollerna', () => {
  ladda();
  const T = globalThis.Tecken, U = globalThis.TeckenUtseende, K = globalThis.TeckenKontroll;
  const tecken = JSON.parse(fs.readFileSync(path.join(rot, 'data/tecken.json'), 'utf8'));
  const granskning = JSON.parse(fs.readFileSync(path.join(rot, 'data/granskning.json'), 'utf8'));
  const omfang = JSON.parse(fs.readFileSync(path.join(rot, 'data/omfang.json'), 'utf8'));
  const urval = fs.readFileSync(path.join(rot, 'data/lexikon/urval.csv'), 'utf8');
  const kat = (ord) => omfang.kategorier.find((k) => k.tecken.includes(ord))?.id;
  const nya = [['jag', '02798', 'pekningar-personer'], ['bror', '03563', 'familj'], ['syster', '03513', 'familj'],
    ['mormor', '01938', 'familj'], ['farfar', '01939', 'familj'], ['familj', '20361', 'familj'],
    ['bröd', '24114', 'mat-fika'], ['vatten', '05627', 'mat-fika'], ['fika', '04538', 'mat-fika'], ['glass', '19918', 'mat-fika']];
  try {
    for (const [ord, lex, k] of nya) {
      assert.equal(tecken[ord]?.lex, lex, ord);
      assert.deepStrictEqual(valideraRecept(ord, tecken[ord]), []);
      for (const u of U.FORVAL) {
        T.sattFigur(U.los(u).matt);
        assert.deepStrictEqual(K.kontrolleraTecken(tecken[ord]).fel, [], ord + ' / ' + u.namn);
      }
      assert.equal(granskning.tecken[ord]?.status, 'utkast', ord);
      assert.equal(kat(ord), k, ord);
      assert.ok(tecken[ord].mun === undefined || tecken[ord].munKalla === 'auto', 'munspåret är neutralt eller ett utkast ur ordet (A11)');
      assert.ok(urval.includes(`\n${lex};${ord};tydlig-3d;`), ord + ' har sin lexikonrad i urval.csv');
    }
  } finally {
    T.sattFigur();
  }
  // A8: farfar och mormor får olika varianter så att de inte blir samma tecken i spelet.
  assert.notDeepStrictEqual({ ...tecken.farfar, ord: '', lex: '' }, { ...tecken.mormor, ord: '', lex: '' });
  assert.notDeepStrictEqual({ ...tecken.bror, ord: '', lex: '' }, { ...tecken.syster, ord: '', lex: '' });
});

// E4 (sprint 72): avgränsaren U+10C97C delar alltid i segment, även när symboler.json har en
// egen avgr-rad, och en öppen fråga på en avgränsarrad parkerar inga tecken.
test('E4: U+10C97C delar i segment även med egen avgr-rad i symboler', async () => {
  const { delaSegment } = await imp('verktyg/lex2recept.mjs');
  const a = String.fromCodePoint(0x10c97c);
  const egen = { rader: [{ kod: 'U+10C960', token: { avgr: true } }] };
  assert.equal(delaSegment('ab' + a + 'cd', egen).length, 2);
  assert.equal(delaSegment('ab' + a + 'cd', symboler).length, 2);
  assert.equal(delaSegment('ab' + a + 'cd', { rader: [] }).length, 2);
});

test('E4: öppen fråga på en avgränsarrad parkerar inga tecken (oppnaFragor)', async () => {
  const { oppnaFragor } = await imp('verktyg/tecken.mjs');
  const fragor = oppnaFragor({
    rader: [
      { kod: 'U+10C97C', token: { avgr: true }, fraga: 'Öppen fråga', forekomst: ['00032'] },
      { kod: 'U+10C987', fraga: 'Öppen fråga', forekomst: ['02158'] },
    ],
  });
  assert.equal(fragor.has('00032'), false);
  assert.equal(fragor.get('02158')?.kod, 'U+10C987');
});
