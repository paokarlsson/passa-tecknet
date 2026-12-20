// B40: alla vanliga symboler (minst 200 lexikontecken) har en rad i symboltabellen med token
// eller en lucka-kod som finns i backloggen. Den frysta listan (nyckeln vanliga i
// data/lexikon/symboler.json, bara kodpunkt och antal) gör att testet fungerar utan den lokala
// lexikondumpen. Finns dumpen kontrolleras dessutom att listan stämmer med dumpen.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const FIL = path.join(ROT, 'data', 'lexikon', 'symboler.json');
const BACKLOGG = path.join(ROT, 'docs', 'backlogg.csv');
const DUMP = process.env.LEXIKON_DUMP || '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';
const tabell = () => JSON.parse(fs.readFileSync(FIL, 'utf8'));
const backloggIds = () => new Set(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')[0]));

test('B40: vanliga är en fryst lista med kodpunkt och antal (minst 200), vanligast först', () => {
  const v = tabell().vanliga;
  assert.ok(v && Array.isArray(v.symboler), 'nyckeln vanliga.symboler saknas');
  assert.equal(v.grans, 200);
  assert.ok(v.symboler.length >= 50, 'listan ska ha de vanliga symbolerna');
  let forra = Infinity;
  const sedda = new Set();
  for (const s of v.symboler) {
    assert.deepEqual(Object.keys(s).sort(), ['antal', 'kod'], 'bara kod och antal, inga lexikonrader');
    assert.match(s.kod, /^U\+10C9[0-9A-F]{2}$/, s.kod);
    assert.ok(Number.isInteger(s.antal) && s.antal >= v.grans, s.kod + ': ' + s.antal);
    assert.ok(s.antal <= forra, s.kod + ': listan ska vara sorterad efter antal');
    assert.ok(!sedda.has(s.kod), s.kod + ' finns två gånger');
    sedda.add(s.kod);
    forra = s.antal;
  }
  assert.match(v.tackning, /^Täckning: \d+ av \d+ \(\d+,\d %\)$/);
});

test('B40: varje vanlig symbol har en rad med token eller en lucka-kod som finns i backloggen', () => {
  const t = tabell();
  const rader = new Map(t.rader.map((r) => [r.kod, r]));
  const ids = backloggIds();
  const saknas = [];
  for (const s of t.vanliga.symboler) {
    const r = rader.get(s.kod);
    if (!r || !(r.token || r.lucka)) { saknas.push(`${s.kod} (${s.antal} tecken)`); continue; }
    if ('lucka' in r) assert.ok(ids.has(r.lucka), `${s.kod}: lucka ${r.lucka} finns inte i docs/backlogg.csv`);
  }
  assert.deepEqual(saknas, [], 'vanliga symboler utan rad: ' + saknas.join(', '));
});

test('B40: nya rader har en öppen fråga tills regeln är granskad och namnet ur tsplex', () => {
  const nya = tabell().rader.filter((r) => /^B40 /.test(r.not || ''));
  assert.ok(nya.length >= 20, 'B40-raderna ska finnas');
  for (const r of nya) {
    if (!r['regel-ok']) assert.ok(typeof r.fraga === 'string' && /Öppen fråga/.test(r.fraga), r.kod + ': öppen fråga saknas');
    assert.ok(r.namn && r.namn.trim(), r.kod);
  }
});

test('B40: lucka-koderna för vanliga symboler pekar på öppna backloggrader (inte Klar eller Struken)', () => {
  const status = new Map(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')).map((f) => [f[0], f[5]]));
  const t = tabell();
  const vanliga = new Set(t.vanliga.symboler.map((s) => s.kod));
  for (const r of t.rader) {
    if (!vanliga.has(r.kod) || !('lucka' in r)) continue;
    assert.ok(!['Klar', 'Struken'].includes(status.get(r.lucka)), `${r.kod}: lucka ${r.lucka} är ${status.get(r.lucka)}`);
  }
});

test('B40: symbolfrekvens() räknar en gång per tecken och vanligaUtanRad() hittar saknade', async () => {
  const { symbolfrekvens, vanligaUtanRad } = await import('../verktyg/frekvens.mjs');
  const a = String.fromCodePoint(0x10C922), b = String.fromCodePoint(0x10C926), c = String.fromCodePoint(0x10C903);
  const tecken = [['1', a + a + c], ['2', a + b], ['3', '#' + b], { transkription: a }];
  assert.deepEqual(symbolfrekvens(tecken, { grans: 1 }), [
    { kod: 'U+10C922', antal: 3 }, { kod: 'U+10C903', antal: 1 }, { kod: 'U+10C926', antal: 1 }]);
  assert.deepEqual(symbolfrekvens(tecken, { grans: 2 }), [{ kod: 'U+10C922', antal: 3 }]);
  const tab = { rader: [{ kod: 'U+10C922', token: { form: 'flat' } }, { kod: 'U+10C903', lucka: 'B9' }, { kod: 'U+10C926' }] };
  assert.deepEqual(vanligaUtanRad(symbolfrekvens(tecken, { grans: 1 }), tab), [{ kod: 'U+10C926', antal: 1 }]);
  assert.throws(() => symbolfrekvens([], { grans: -1 }));
});

test('B40: den frysta listan stämmer med lexikondumpen (kräver lokal dump)', async (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const { symbolfrekvens, vanligaUtanRad } = await import('../verktyg/frekvens.mjs');
  const { lasCsv } = await import('../verktyg/lexikon.mjs');
  const vanliga = symbolfrekvens(lasCsv(fs.readFileSync(DUMP, 'utf8')));
  assert.deepEqual(vanligaUtanRad(vanliga, tabell()), [], 'vanlig symbol i dumpen saknar rad');
  assert.deepEqual(tabell().vanliga.symboler.map((s) => s.kod).sort(), vanliga.map((s) => s.kod).sort(),
    'den frysta listan ska ha samma symboler som dumpen');
});
