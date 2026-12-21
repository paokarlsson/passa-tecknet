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

// K-0137: en fråga som väntar på motorn säger det med backlogg-id: 'Väntar på motorn: B<nr>.'
const VANTAR_MOTOR = /Väntar på motorn: B\d+\b/;
const vantarMotor = (r) => typeof r.fraga === 'string' && VANTAR_MOTOR.test(r.fraga);
const oppen = (r) => !/^\d{4}-\d{2}-\d{2}$/.test(r['regel-ok']) && typeof r.fraga === 'string' && r.fraga.trim() !== '';
// Pilotregler med öppen fråga som inte väntar på motorn (larmlista med kodpunkt och namn).
const oppnaUtanMotor = (regler) => regler.filter((r) => oppen(r) && !vantarMotor(r)).map((r) => r.kod + ' (' + r.namn + ')');

test('K-0137: ingen pilotregel har en öppen fråga utom de som väntar på motorn (backlogg-id)', async () => {
  const regler = await pilotregler();
  const motor = regler.filter((r) => oppen(r) && vantarMotor(r));
  console.log('K-0137: ' + regler.length + ' pilotregler, öppna frågor som väntar på motorn ' + motor.length +
    ' (' + motor.map((r) => r.kod + ' ' + r.fraga.match(VANTAR_MOTOR)[0].split(': ')[1]).join(', ') + ')');
  assert.deepEqual(oppnaUtanMotor(regler), []);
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
