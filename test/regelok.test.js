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

// Pilotregler utan regel-ok och utan fraga i dag (sprint 37, 2026-12-20; teamets val, kan
// ändras av produktägaren). Listan ska KRYMPA: när en regel får regel-ok efter ett närbildsark
// eller en öppen fråga tas den bort härifrån. Lägg aldrig till nya kodpunkter här för att få
// testet grönt; en ny omärkt regel ska ge rött.
const KAND_OMARKT = new Set([
  'U+10C903', 'U+10C907', 'U+10C90A', 'U+10C90C', 'U+10C91B', 'U+10C91F', 'U+10C922',
  'U+10C923', 'U+10C924', 'U+10C926', 'U+10C927', 'U+10C92D', 'U+10C93A', 'U+10C942',
  'U+10C943', 'U+10C945', 'U+10C948', 'U+10C94A', 'U+10C961', 'U+10C963', 'U+10C966',
  'U+10C967', 'U+10C968', 'U+10C970', 'U+10C971', 'U+10C972', 'U+10C979', 'U+10C97B',
  'U+10C97D', 'U+10C97E', 'U+10C97F', 'U+10C983', 'U+10C985', 'U+10C986', 'U+10C988',
  'U+10C989', 'U+10C98A',
]);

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

test('B29: ingen pilotregel saknar både regel-ok och fraga utanför KAND_OMARKT', async () => {
  const regler = await pilotregler();
  const omarkta = regler.filter((r) => !markt(r));
  console.log('B29: ' + regler.length + ' regler i pilotbatchen, ' + (regler.length - omarkta.length) +
    ' märkta (regel-ok eller fraga), ' + omarkta.length + ' omärkta');
  const nya = omarkta.filter((r) => !KAND_OMARKT.has(r.kod));
  assert.deepEqual(nya.map((r) => r.kod + ' ' + r.namn), [],
    'omärkta pilotregler utan regel-ok och fraga: ' + nya.map((r) => r.kod + ' (' + r.namn + ')').join(', '));
});

test('B29: KAND_OMARKT har bara omärkta pilotregler (listan krymper när regler märks)', async () => {
  const regler = new Map((await pilotregler()).map((r) => [r.kod, r]));
  for (const kod of KAND_OMARKT) {
    const r = regler.get(kod);
    assert.ok(r, kod + ' används inte av pilotbatchen; ta bort den ur KAND_OMARKT');
    assert.ok(!markt(r), kod + ' (' + r.namn + ') är märkt; ta bort den ur KAND_OMARKT');
  }
});

test('B29: en ny omärkt pilotregel ger fel med kodpunkt och namn', async () => {
  const ny = { kod: 'U+10C9FF', namn: 'påhittad regel', 'regel-ok': '', ark: 0 };
  const fel = [ny].filter((r) => !markt(r) && !KAND_OMARKT.has(r.kod)).map((r) => r.kod + ' (' + r.namn + ')');
  assert.deepEqual(fel, ['U+10C9FF (påhittad regel)']);
  assert.ok(markt({ ...ny, fraga: 'Öppen fråga.' }));
  assert.ok(markt({ ...ny, 'regel-ok': '2026-12-20' }));
});

// B29 (sprint 38): kontaktarket för pilotens regler (verktyg/regelark.mjs). Varje pilotregel ska
// ha arkfil ('<arknamn> <datum>' eller 'ej renderat') eller en öppen fråga. arkfil är alltid text.
const REGELARK = pathToFileURL(path.join(ROT, 'verktyg', 'regelark.mjs')).href;
const ARKFIL = /^(regelark-\d{2}\.jpg \d{4}-\d{2}-\d{2}|ej renderat)$/;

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
  for (const r of regler) if (typeof r.arkfil === 'string' && r.arkfil !== 'ej renderat') {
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
