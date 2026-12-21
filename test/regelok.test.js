// B29 (regelgranskning): varje regel i data/lexikon/symboler.json som pilotbatchen använder
// ska ha regel-ok (datum då regeln kontrollerades mot ett närbildsark) eller en öppen fråga
// (fraga). Pilotbatchen är PILOTLISTA i verktyg/lexikon.mjs och dess rader i data/lexikon/urval.csv.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROT = path.join(__dirname, '..');
const FIL = path.join(ROT, 'data', 'lexikon', 'symboler.json');
const URVAL = path.join(ROT, 'data', 'lexikon', 'urval.csv');
const LEXIKON = pathToFileURL(path.join(ROT, 'verktyg', 'lexikon.mjs')).href;

const tabell = () => JSON.parse(fs.readFileSync(FIL, 'utf8'));
const normal = (s) => s.trim().toLowerCase();

// Lexikon-id i urval.csv för pilotglosorna.
function pilotIds(pilotlista) {
  const ord = new Set(pilotlista.map(normal));
  const ids = new Set();
  for (const l of fs.readFileSync(URVAL, 'utf8').split('\n')) {
    if (!/^\d/.test(l)) continue;
    const [id, glosa] = l.split(';');
    if (ord.has(normal(glosa))) ids.add(id);
  }
  return ids;
}

async function pilotregler() {
  const { PILOTLISTA } = await import(LEXIKON);
  const ids = pilotIds(PILOTLISTA);
  assert.ok(ids.size > 0, 'urval.csv ska ha rader för pilotbatchen');
  return tabell().rader.filter((r) => (r.forekomst || []).some((id) => ids.has(id)));
}

const markt = (r) => /^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) || (typeof r.fraga === 'string' && r.fraga.trim() !== '');

test('B29: varje rad har ark som heltal >= 0, regel-ok tom eller ISO-datum och fraga som text', () => {
  for (const r of tabell().rader) {
    assert.match(r['regel-ok'], /^(|\d{4}-\d{2}-\d{2})$/, r.kod + ' ' + r.namn + ': regel-ok');
    assert.ok(Number.isInteger(r.ark) && r.ark >= 0, r.kod + ' ' + r.namn + ': ark ska vara ett heltal >= 0');
    if ('fraga' in r) assert.ok(typeof r.fraga === 'string' && r.fraga.trim(), r.kod + ': fraga ska vara text');
    if (r['regel-ok']) assert.ok(r.ark >= 1, r.kod + ': regel-ok med datum kräver minst ett närbildsark');
  }
});

// Larmlista: en rad per pilotregel som saknar både regel-ok och fraga, med kodpunkt och namn.
const larm = (regler) => regler.filter((r) => !markt(r)).map((r) => r.kod + ' (' + r.namn + ')');

// B31 (dubbelkroken, stora nyphanden, 4-handen), B32 (långfingret, måtthanden, hållhanden) och
// B10 (ovanpå; grepp om raden finns). Kontrolleras alltid, och dessutom som pilotregler när de
// förekommer i pilotens transkription.
const EXTRA = ['U+10C93D', 'U+10C932', 'U+10C9AA', 'U+10C92C', 'U+10C94B', 'U+10C92B', 'U+10C939'];

test('B29: varje pilotregel har regel-ok med datum eller en öppen fråga (en kontroll per regel)', async (t) => {
  const regler = await pilotregler();
  for (const r of regler) {
    await t.test(r.kod + ' ' + r.namn, () => {
      assert.ok(markt(r), r.kod + ' (' + r.namn + '): pilotregeln saknar både regel-ok och fraga');
    });
  }
  const ok = regler.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok'])).length;
  const fragor = regler.filter((r) => !/^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) && markt(r)).length;
  // Räkningen läses av B30-spåret (regel-tittar i produktionsloggen).
  console.log('B29: ' + regler.length + ' pilotregler, regel-ok ' + ok + ', öppna frågor ' + fragor +
    ', omärkta ' + larm(regler).length);
  assert.deepEqual(larm(regler), []);
});

test('B29: raderna från B31, B32 och B10 är märkta', () => {
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const kod of EXTRA) {
    const r = rader.get(kod);
    assert.ok(r, kod + ' saknas i symboler.json');
    assert.ok(markt(r), kod + ' (' + r.namn + '): saknar både regel-ok och fraga');
  }
  for (const r of tabell().rader) if (/grepp/i.test(r.namn)) {
    assert.ok(markt(r), r.kod + ' (' + r.namn + '): greppet saknar både regel-ok och fraga');
  }
});

test('B29 negativt: en kopia av en pilotregel utan regel-ok och fraga larmar med kodpunkt', async () => {
  const regler = await pilotregler();
  const orig = regler[0];
  const kopia = { ...structuredClone(orig), 'regel-ok': '' };
  delete kopia.fraga;
  assert.deepEqual(larm([...regler.slice(1), kopia]), [orig.kod + ' (' + orig.namn + ')']);
  assert.throws(() => assert.ok(markt(kopia), kopia.kod + ' (' + kopia.namn + '): pilotregeln saknar både regel-ok och fraga'),
    (e) => e.message.includes(orig.kod));
  // Tom fråga räknas inte; datum eller text gör raden märkt.
  assert.ok(!markt({ ...kopia, fraga: '  ' }));
  assert.ok(markt({ ...kopia, fraga: 'Öppen fråga.' }));
  assert.ok(markt({ ...kopia, 'regel-ok': '2026-12-20' }));
  assert.ok(!markt({ ...kopia, 'regel-ok': '20 dec' }));
});

// B29 (sprint 38): kontaktarket för pilotens regler (verktyg/regelark.mjs). Varje pilotregel ska
// ha arkfil ('<arknamn> <datum>' eller 'ej renderat') eller en öppen fråga. arkfil är alltid text.
const REGELARK = pathToFileURL(path.join(ROT, 'verktyg', 'regelark.mjs')).href;
const ARKFIL = /^((regelark-\d{2}|kontaktark-[a-z0-9]+)\.jpg \d{4}-\d{2}-\d{2}|ej renderat)$/;

test('B29: arkfil är text på formen "<arknamn> <datum>" eller "ej renderat"', () => {
  for (const r of tabell().rader) {
    if (!('arkfil' in r)) continue;
    assert.equal(typeof r.arkfil, 'string', r.kod + ': arkfil ska vara en sträng');
    assert.match(r.arkfil, ARKFIL, r.kod + ' ' + r.namn + ': arkfil');
  }
});

test('B29: varje pilotregel har arkfil eller en öppen fråga', async () => {
  const saknar = (await pilotregler()).filter((r) => typeof r.arkfil !== 'string' &&
    !(typeof r.fraga === 'string' && r.fraga.trim() !== ''));
  assert.deepEqual(saknar.map((r) => r.kod + ' (' + r.namn + ')'), []);
});

test('B29: regelark väljer samma regler som testet, högst två tecken per regel och 20 per ark', async () => {
  const ra = await import(REGELARK);
  const regler = await pilotregler();
  assert.deepEqual((await ra.pilotregler()).map((r) => r.kod), regler.map((r) => r.kod));
  const tecken = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
  const plan = ra.planera(regler, tecken);
  assert.equal(plan.flatMap((a) => a.regler).length, regler.length);
  for (const a of plan) {
    assert.ok(a.regler.length <= 20 && a.regler.length > 0, a.namn);
    for (const r of a.regler) {
      assert.ok(r.tecken.length <= 2, r.kod);
      for (const id of r.tecken) assert.ok(tecken[id], id);
    }
  }
  // Varje pilotregels arkfil pekar på det ark planen lägger regeln i (eller 'ej renderat').
  const arkFor = new Map(plan.flatMap((a) => a.regler.map((r) => [r.kod, a.namn])));
  // K-0136: en pilotregel som setts på ett närbildsark (kontaktark-*) har det arket i arkfil.
  for (const r of regler) if (typeof r.arkfil === 'string' && r.arkfil !== 'ej renderat' && !r.arkfil.startsWith('kontaktark-')) {
    assert.equal(r.arkfil.split(' ')[0], arkFor.get(r.kod), r.kod + ': fel ark');
  }
});

test('B29: valjTecken matchar lex mot forekomst och skrivArkfil ändrar inga andra fält', async () => {
  const ra = await import(REGELARK);
  const tecken = { c: { lex: '1' }, a: { lex: '1' }, b: { lex: '1' }, d: { lex: '2' } };
  assert.deepEqual(ra.valjTecken({ forekomst: ['1'] }, tecken), ['a', 'b']);
  assert.deepEqual(ra.valjTecken({ forekomst: ['9'] }, tecken), []);
  assert.deepEqual(ra.grupper([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  const text = JSON.stringify({ rader: [{ kod: 'X', 'regel-ok': '', ark: 1, forekomst: [] }, { kod: 'Y', ark: 0 }] }, null, 2);
  const ny = JSON.parse(ra.skrivArkfil(text, new Map([['X', 'regelark-01.jpg 2026-12-20']])));
  assert.deepEqual(ny.rader[0], { kod: 'X', 'regel-ok': '', ark: 1, arkfil: 'regelark-01.jpg 2026-12-20', forekomst: [] });
  assert.deepEqual(ny.rader[1], { kod: 'Y', ark: 0 });
  // Idempotent: en andra körning byter värdet i stället för att lägga till en rad till.
  const igen = JSON.parse(ra.skrivArkfil(ra.skrivArkfil(text, new Map([['X', 'ej renderat']])), new Map([['X', 'regelark-02.jpg 2026-12-21']])));
  assert.equal(igen.rader[0].arkfil, 'regelark-02.jpg 2026-12-21');
});

// B41 (sprint 46): regelgranskningen börjar med ett kontaktark (regelark-01.jpg, en titt).
// Reglerna som fick regel-ok har datum, minst ett sett ark och arkfil mot arket; de övriga har
// kvar en öppen fråga som säger vad som syntes. Antalet tittar finns i produktionsloggen.
const B41_OK = ['U+10C922', 'U+10C926', 'U+10C903', 'U+10C90C', 'U+10C91F'];
const B41_OPPNA = ['U+10C924', 'U+10C945', 'U+10C94A'];

test('B41: regelark-01.jpg har setts och varje regel är regel-ok eller har en öppen fråga', async () => {
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const kod of B41_OK) {
    const r = rader.get(kod);
    assert.equal(r['regel-ok'], '2026-12-20', kod);
    assert.ok(r.ark >= 1, kod + ': ark ska vara minst 1');
    assert.equal(r.arkfil, 'regelark-01.jpg 2026-12-20', kod);
    assert.ok(!('fraga' in r), kod + ': fraga ska vara tömd');
  }
  for (const kod of B41_OPPNA) {
    const r = rader.get(kod);
    assert.ok(r.ark >= 1, kod + ': arket har setts');
    // E16 (sprint 51): de öppna B41-frågorna avgjordes av teamet (regel-ok och beslut).
    if (r['regel-ok'] === '2026-12-20') assert.match(r.beslut, /E16.*teamets val.*kan ändras av produktägaren/, kod);
    else { assert.equal(r['regel-ok'], '', kod); assert.match(r.fraga, /B41/, kod); }
  }
  // Varje pilotregel på regelark-01.jpg är nu antingen regel-ok eller har en fråga från B41.
  const pa01 = (await pilotregler()).filter((r) => r.arkfil === 'regelark-01.jpg 2026-12-20');
  assert.ok(pa01.length > 0 && pa01.length <= 20);
  for (const r of pa01) {
    assert.ok(r['regel-ok'] || /B41/.test(r.fraga), r.kod + ' (' + r.namn + '): ska ha regel-ok eller en fråga från B41');
  }
});

test('B41: produktionsloggen har en rad med regel-tittar som räknar in arket', () => {
  const rader = fs.readFileSync(path.join(ROT, 'planering', 'produktionslogg.csv'), 'utf8').trim().split('\n');
  const i = rader[0].split(';').indexOf('regel-tittar');
  assert.ok(i >= 0);
  // regel-tittar är summan av ark (verktyg/tecken.mjs); före B41 var den 10, B41 lade till 8.
  assert.ok(rader.slice(1).some((r) => Number(r.split(';')[i]) >= 18), 'ingen rad med regel-tittar >= 18');
});

// B41 (sprint 47): verktyg för att stänga de öppna frågorna. oppnaFragor larmar på varje fraga
// som börjar med 'Öppen fråga'; syntetisktRecept ritar regler utan tecken; --narbild ger 160 px.
test('B41: oppnaFragor hittar frågor som börjar med "Öppen fråga" och räknar dem', async () => {
  const ra = await import(REGELARK);
  assert.deepEqual(ra.oppnaFragor([{ kod: 'A', fraga: 'Öppen fråga: x' }, { kod: 'B', fraga: 'lucka B9' },
    { kod: 'C' }, { kod: 'D', fraga: '  Öppen fråga (B41)' }]).map((r) => r.kod), ['A', 'D']);
  const oppna = ra.oppnaFragor(tabell().rader);
  // Larmet skärps till deepEqual(oppna, []) när granskningen är klar (B41, se ej_klart sprint 47).
  console.log('B41: öppna frågor kvar ' + oppna.length + ': ' + oppna.map((r) => r.kod).join(', '));
  assert.ok(Array.isArray(oppna));
});

// K-0135 (B6/B41): de 16 handformsraderna med öppen fråga renderades i närbild på
// kontaktark-handform.jpg (verktyg/regelark.mjs --handform --rendera --narbild --skriv).
// Varje rad är regel-ok med datum och arkfil, eller har en fråga som säger vad som syns fel.
const K135_OK = ['U+10C925', 'U+10C929', 'U+10C946', 'U+10C928', 'U+10C92A', 'U+10C944', 'U+10C930', 'U+10C9AB', 'U+10C92F'];
const K135_FEL = ['U+10C94C', 'U+10C949', 'U+10C92E', 'U+10C951', 'U+10C947', 'U+10C94E', 'U+10C93F'];

test('K-0135: handformsraderna är regel-ok med arkfil eller har en uppdaterad fråga från närbilden', async () => {
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const kod of [...K135_OK, ...K135_FEL]) {
    const r = rader.get(kod);
    assert.equal(r.grupp, 'handform', kod);
    assert.equal(r.arkfil, 'kontaktark-handform.jpg 2026-12-21', kod);
    assert.ok(r.ark >= 1, kod + ': ark');
  }
  for (const kod of K135_OK) {
    assert.equal(rader.get(kod)['regel-ok'], '2026-12-21', kod);
    assert.ok(!('fraga' in rader.get(kod)), kod + ': fraga ska vara borttagen');
  }
  // K-0148: N, E och K rättades i motorn efter närbilden och har en ny fråga (test/b6-handformer-6.test.js).
  const K148 = ['U+10C94C', 'U+10C947', 'U+10C94E'];
  for (const kod of K135_FEL) {
    const r = rader.get(kod);
    if (K148.includes(kod) && /^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok'])) continue;
    assert.equal(r['regel-ok'], '', kod);
    if (K148.includes(kod)) assert.match(r.fraga, /^Öppen fråga \(K-0148.*närbildsark/, kod);
    else assert.match(r.fraga, /^Öppen fråga \(K-0135.*kontaktark-handform\.jpg/, kod);
  }
  // Ingen handformsrad har kvar en öppen fråga som inte bygger på närbildsarket.
  const ra = await import(REGELARK);
  for (const r of ra.oppnaHandformer(tabell().rader)) assert.match(r.fraga, /K-0135|K-0148/, r.kod);
  assert.equal(ra.handformArkNamn(0), 'kontaktark-handform.jpg');
  assert.equal(ra.handformArkNamn(1), 'kontaktark-handform2.jpg');
});

test('K-0135: produktionsloggen har en rad med regel-tittar inklusive de 16 närbildstittarna', () => {
  const rader = fs.readFileSync(path.join(ROT, 'planering', 'produktionslogg.csv'), 'utf8').trim().split('\n');
  const i = rader[0].split(';').indexOf('regel-tittar');
  assert.ok(rader.slice(1).some((r) => r.startsWith('2026-12-21;') && Number(r.split(';')[i]) >= 72));
});

// K-0136 (B41): de 17 läges-, kontakt-, relations- och interaktionsraderna med öppen fråga
// renderades i närbild på kontaktark-lage.jpg (verktyg/regelark.mjs --lage --rendera --narbild --skriv).
const K136_OK = ['U+10C913', 'U+10C900', 'U+10C93C', 'U+10C902', 'U+10C906', 'U+10C916'];
const K136_FEL = ['U+10C9B4', 'U+10C987', 'U+10C93B', 'U+10C95B', 'U+10C914', 'U+10C91E', 'U+10C95A',
  'U+10C96D', 'U+10C915', 'U+10C96E', 'U+10C912'];

test('K-0136: lägesraderna är regel-ok med arkfil eller har en uppdaterad fråga från närbilden', async () => {
  const ra = await import(REGELARK);
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  for (const kod of [...K136_OK, ...K136_FEL]) {
    const r = rader.get(kod);
    assert.ok(ra.LAGESGRUPPER.includes(r.grupp), kod + ': grupp ' + r.grupp);
    // Flätas behåller B33-arket i arkfil (test/symboler.test.js); frågan nämner närbilden.
    assert.equal(r.arkfil, kod === 'U+10C9B4' ? 'kontaktark-b33.jpg 2026-12-20' : 'kontaktark-lage.jpg 2026-12-21', kod);
    assert.ok(r.ark >= 1, kod + ': ark');
  }
  for (const kod of K136_OK) {
    assert.equal(rader.get(kod)['regel-ok'], '2026-12-21', kod);
    assert.ok(!('fraga' in rader.get(kod)), kod + ': fraga ska vara borttagen');
  }
  for (const kod of K136_FEL) {
    const r = rader.get(kod);
    assert.equal(r['regel-ok'], '', kod);
    assert.match(r.fraga, /^Öppen fråga \(K-0136.*kontaktark-lage\.jpg/, kod);
  }
  // Ingen läges-, kontakt- eller relationsrad har kvar en öppen fråga som inte bygger på närbilden.
  for (const r of ra.oppnaLagen(tabell().rader)) assert.match(r.fraga, /K-0136/, r.kod);
  assert.equal(ra.lageArkNamn(0), 'kontaktark-lage.jpg');
  assert.equal(ra.lageArkNamn(1), 'kontaktark-lage2.jpg');
  assert.match(tabell().beskrivning, /K-0136/);
});

test('K-0136: produktionsloggen har en rad med regel-tittar inklusive de 17 lägestittarna', () => {
  const rader = fs.readFileSync(path.join(ROT, 'planering', 'produktionslogg.csv'), 'utf8').trim().split('\n');
  const i = rader[0].split(';').indexOf('regel-tittar');
  assert.ok(rader.slice(1).some((r) => r.startsWith('2026-12-21;') && Number(r.split(';')[i]) >= 89));
});

// K-0137 (B41/B33/B34): rörelse-, rörelseart-, attityd- och avgränsarrader samt flätas, spelar,
// böjs och växelvis renderades i närbild på kontaktark-rorelse.jpg och kontaktark-rorelse2.jpg
// (verktyg/regelark.mjs --rorelse --rendera --narbild). Rörelser bedömdes på rörelsespåret (tolv rutor).
// En fråga som väntar på motorn säger det med backlogg-id: 'Väntar på motorn: B<nr>.'
const VANTAR_MOTOR = /Väntar på motorn: B\d+\b/;
const vantarMotor = (r) => typeof r.fraga === 'string' && VANTAR_MOTOR.test(r.fraga);
const oppen = (r) => !/^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) && typeof r.fraga === 'string' && r.fraga.trim() !== '';
// Pilotregler med öppen fråga som inte väntar på motorn (larmlista med kodpunkt och namn).
const oppnaUtanMotor = (regler) => regler.filter((r) => oppen(r) && !vantarMotor(r)).map((r) => r.kod + ' (' + r.namn + ')');

const K137_OK = ['U+10C934', 'U+10C935', 'U+10C955', 'U+10C956', 'U+10C937', 'U+10C938', 'U+10C958',
  'U+10C959', 'U+10C962', 'U+10C980', 'U+10C991', 'U+10C977'];
const K137_MOTOR = { 'U+10C9B4': 'B33', 'U+10C973': 'B34', 'U+10C9A8': 'B34', 'U+10C9B6': 'B35',
  'U+10C982': 'B35', 'U+10C987': 'B35', 'U+10C97C': 'B36', 'U+10C960': 'B36' };
// Sågs men kunde inte avgöras på arket (höger/vänster eller djupled syns inte framifrån); ingen motorändring.
const K137_OPPNA = ['U+10C953', 'U+10C954', 'U+10C936', 'U+10C957', 'U+10C98C', 'U+10C98B', 'U+10C976'];

test('K-0137: ingen pilotregel har en öppen fråga utom de som väntar på motorn (backlogg-id)', async () => {
  const regler = await pilotregler();
  const motor = regler.filter((r) => oppen(r) && vantarMotor(r));
  console.log('K-0137: ' + regler.length + ' pilotregler, öppna frågor som väntar på motorn ' + motor.length +
    ' (' + motor.map((r) => r.kod + ' ' + r.fraga.match(VANTAR_MOTOR)[0].split(': ')[1]).join(', ') + ')');
  assert.deepEqual(oppnaUtanMotor(regler), []);
  // De pilotregler som väntar på motorn just nu: växelvis (B35) och avgränsaren (B36).
  assert.deepEqual(motor.map((r) => r.kod).sort(), ['U+10C97C', 'U+10C987']);
});

test('K-0137 negativt: en pilotregel med öppen fråga utan backlogg-id larmar med kodpunkt', async () => {
  const regler = await pilotregler();
  const orig = regler[0];
  const kopia = { ...structuredClone(orig), 'regel-ok': '', fraga: 'Öppen fråga: syns inte på arket.' };
  assert.deepEqual(oppnaUtanMotor([...regler.slice(1), kopia]), [orig.kod + ' (' + orig.namn + ')']);
  assert.ok(!vantarMotor({ fraga: 'Öppen fråga (B39, sprint 45): stämmer regeln?' }), 'ett sprint-id räknas inte');
  assert.ok(vantarMotor({ fraga: 'Öppen fråga: x. Väntar på motorn: B35.' }));
  assert.deepEqual(oppnaUtanMotor([{ ...kopia, fraga: 'Öppen fråga: x. Väntar på motorn: B34.' }]), []);
  assert.deepEqual(oppnaUtanMotor([{ ...kopia, 'regel-ok': '2026-12-21' }]), []);
});

test('K-0137: rörelse-, attityd- och avgränsarraderna samt flätas, spelar och böjs är granskade på närbilden', async () => {
  const ra = await import(REGELARK);
  const rader = new Map(tabell().rader.map((r) => [r.kod, r]));
  const alla = [...K137_OK, ...Object.keys(K137_MOTOR), ...K137_OPPNA];
  assert.equal(new Set(alla).size, 27);
  for (const kod of alla) assert.ok(rader.get(kod).ark >= 1, kod + ': ark');
  for (const kod of K137_OK) {
    const r = rader.get(kod);
    assert.equal(r['regel-ok'], '2026-12-21', kod);
    assert.ok(!('fraga' in r), kod + ': fraga ska vara borttagen');
    assert.match(r.arkfil, /^kontaktark-rorelse2?\.jpg 2026-12-21$/, kod);
    assert.match(r.not, /K-0137: närbild kontaktark-rorelse2?\.jpg/, kod);
  }
  for (const [kod, id] of Object.entries(K137_MOTOR)) {
    const r = rader.get(kod);
    assert.equal(r['regel-ok'], '', kod);
    assert.match(r.fraga, /K-0137, närbild kontaktark-rorelse2?\.jpg/, kod);
    assert.equal(r.fraga.match(VANTAR_MOTOR)[0], 'Väntar på motorn: ' + id, kod);
  }
  for (const kod of K137_OPPNA) {
    const r = rader.get(kod);
    assert.equal(r['regel-ok'], '', kod);
    assert.match(r.fraga, /^Öppen fråga \(K-0137, närbild kontaktark-rorelse2?\.jpg/, kod);
  }
  // Flätas och växelvis behåller sina tidigare ark i arkfil (B33 och K-0136).
  assert.equal(rader.get('U+10C9B4').arkfil, 'kontaktark-b33.jpg 2026-12-20');
  assert.equal(rader.get('U+10C987').arkfil, 'kontaktark-lage.jpg 2026-12-21');
  // Ingen rad i grupperna har kvar en öppen fråga som inte bygger på närbilden.
  for (const r of tabell().rader) {
    if (!(ra.RORELSEGRUPPER.includes(r.grupp) || ra.RORELSE_EXTRA.includes(r.kod)) || !oppen(r)) continue;
    assert.match(r.fraga, /K-0137/, r.kod + ' (' + r.namn + ')');
  }
  for (const r of ra.oppnaRorelser(tabell().rader)) assert.ok(alla.includes(r.kod), r.kod);
  assert.equal(ra.rorelseArkNamn(0), 'kontaktark-rorelse.jpg');
  assert.equal(ra.rorelseArkNamn(1), 'kontaktark-rorelse2.jpg');
  const motor = alla.filter((k) => vantarMotor(rader.get(k))).length;
  console.log('K-0137: 27 tittar, regel-ok ' + K137_OK.length + ', väntar på motorn ' + motor + ', öppna utan motor ' + K137_OPPNA.length);
  assert.equal(motor, 8);
});

test('K-0137: produktionsloggen har en rad med regel-tittar inklusive de 27 rörelsetittarna', () => {
  const rader = fs.readFileSync(path.join(ROT, 'planering', 'produktionslogg.csv'), 'utf8').trim().split('\n');
  const i = rader[0].split(';').indexOf('regel-tittar');
  assert.ok(rader.slice(1).some((r) => r.startsWith('2026-12-21;') && Number(r.split(';')[i]) >= 116));
  const summa = tabell().rader.reduce((s, r) => s + r.ark, 0);
  assert.ok(rader.slice(1).some((r) => Number(r.split(';')[i]) === summa), 'regel-tittar ska vara summan av ark (' + summa + ')');
});

test('B41: syntetisktRecept bygger ett minimalt recept av token utan att röra tecken.json', async () => {
  const ra = await import(REGELARK);
  const fore = fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8');
  const hand = ra.syntetisktRecept({ kod: 'U+X', namn: 'vinkelhanden', token: { form: 'vinkel' } });
  assert.equal(hand.form, 'vinkel');
  assert.deepEqual(hand.start, { lage: 'bröst' });
  const lage = ra.syntetisktRecept({ kod: 'U+Y', namn: 'örat', token: { 'start.lage': 'öra' } });
  assert.equal(lage.start.lage, 'öra');
  assert.equal(lage.form, 'flat');
  const steg = ra.syntetisktRecept({ kod: 'U+Z', namn: 'kontakt', token: { 'steg.typ': 'kontakt' } });
  assert.equal(steg.steg.at(-1).typ, 'kontakt');
  assert.deepEqual(ra.receptFor({ tecken: [] }, {}, { kod: 'U+X', namn: 'v', token: {} }).length, 1);
  assert.deepEqual(ra.receptFor({ tecken: ['a'] }, { a: { lex: '1' } }), [{ id: 'a', lex: '1' }]);
  assert.equal(ra.rutstorlek(true), 160);
  assert.equal(ra.rutstorlek(false), 40);
  assert.equal(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'), fore);
});
