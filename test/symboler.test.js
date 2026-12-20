// B25 (del 1, handformer, läge, kontakt och relation): symboltabellen data/lexikon/symboler.json.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet, CC BY-NC-SA 4.0.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../motor/engine.js');

const { Tecken } = globalThis;
const ROT = path.join(__dirname, '..');
const FIL = path.join(ROT, 'data', 'lexikon', 'symboler.json');
const URVAL = path.join(ROT, 'data', 'lexikon', 'urval.csv');
const UTDRAG = path.join(__dirname, 'fixtur', 'lexikon-utdrag.csv');
const BACKLOGG = path.join(ROT, 'docs', 'backlogg.csv');
const DUMP = process.env.LEXIKON_CSV ||
  '/tmp/claude-0/s/110202904289/scratchpad/lexikon/lexicon-data.csv';

// Handformernas kodpunkter i lexikonets transkription (gruppen "handform").
const HANDFORMKODER = new Set([
  0x10C922, 0x10C923, 0x10C924, 0x10C925, 0x10C926, 0x10C927, 0x10C928, 0x10C929,
  0x10C92A, 0x10C92B, 0x10C92C, 0x10C92D, 0x10C92E, 0x10C92F, 0x10C930, 0x10C931,
  0x10C932, 0x10C933, 0x10C93D, 0x10C93F, 0x10C942, 0x10C943, 0x10C944, 0x10C945,
  0x10C946, 0x10C947, 0x10C948, 0x10C949, 0x10C94A, 0x10C94B, 0x10C94C, 0x10C94E,
  0x10C951, 0x10C952, 0x10C95F, 0x10C9AA, 0x10C9AB, 0x10C9AC, 0x10C9AD, 0x10C9B1,
]);
// Kodpunkter för läge, kontakt (interaktionsart kontakt och medial kontakt) och relation.
const LAGEKODER = new Set([
  0x10C900, 0x10C902, 0x10C903, 0x10C904, 0x10C905, 0x10C906, 0x10C907, 0x10C908, 0x10C909,
  0x10C90A, 0x10C90B, 0x10C90C, 0x10C911, 0x10C912, 0x10C913, 0x10C914, 0x10C915, 0x10C916,
  0x10C917, 0x10C918, 0x10C919, 0x10C91A, 0x10C91B, 0x10C91C, 0x10C91E, 0x10C920, 0x10C921,
  0x10C93C, 0x10C93E, 0x10C940, 0x10C95C, 0x10C95E, 0x10C9B2, 0x10C9B3,
]);
const KONTAKTKODER = new Set([0x10C91F, 0x10C961, 0x10C9B7]);
const RELATIONSKODER = new Set([0x10C939, 0x10C93A, 0x10C93B, 0x10C95A, 0x10C95B, 0x10C96B, 0x10C98E, 0x10C9B4]);
const GRUPPKODER = { 'läge': LAGEKODER, kontakt: KONTAKTKODER, relation: RELATIONSKODER };
const kodText = (cp) => 'U+' + cp.toString(16).toUpperCase();

const tabell = () => JSON.parse(fs.readFileSync(FIL, 'utf8'));
const urvalsId = () => fs.readFileSync(URVAL, 'utf8').split('\n')
  .filter((l) => /^\d/.test(l)).map((l) => l.split(';')[0]);

// Kodpunkter ur mängden koder i transkriptionen för de id som finns i urvalet.
function koderI(csvText, ids, mangd) {
  const koder = new Set();
  for (const rad of csvText.split('\n')) {
    const m = rad.match(/^"(\d+)","([^"]*)"/);
    if (!m || !ids.has(m[1])) continue;
    for (const c of m[2]) {
      const cp = c.codePointAt(0);
      if (mangd.has(cp)) koder.add(kodText(cp));
    }
  }
  return koder;
}
const handformerI = (csvText, ids) => koderI(csvText, ids, HANDFORMKODER);

test('symboler.json är giltig JSON med SU-erkännande, licens och under 200 kB', () => {
  assert.ok(fs.statSync(FIL).size < 200 * 1024);
  const t = tabell();
  assert.match(t.kalla, /Stockholms universitet/);
  assert.match(t.kalla, /teckensprakslexikon\.su\.se/);
  assert.equal(t.licens, 'CC BY-NC-SA 4.0');
  assert.match(t.status, /ogranskat/);
  assert.ok(Array.isArray(t.rader) && t.rader.length > 0);
});

test('varje rad har kod, grupp, namn, token eller lucka och regel-ok tom', () => {
  for (const r of tabell().rader) {
    assert.match(r.kod, /^U\+10C9[0-9A-F]{2}$/, r.kod);
    assert.equal(typeof r.grupp, 'string');
    assert.ok(r.namn && typeof r.namn === 'string', r.kod);
    assert.ok(('token' in r) !== ('lucka' in r), r.kod + ': exakt en av token och lucka');
    assert.equal(r['regel-ok'], '', r.kod);
    if (r.grupp === 'handform') assert.ok(HANDFORMKODER.has(parseInt(r.kod.slice(2), 16)), r.kod);
  }
});

test('kodpunkterna är unika', () => {
  const koder = tabell().rader.map((r) => r.kod);
  assert.equal(new Set(koder).size, koder.length);
});

test('varje token.form finns i Tecken.HANDFORM', () => {
  for (const r of tabell().rader) {
    if (!r.token || !('form' in r.token)) continue;
    assert.ok(Object.hasOwn(Tecken.HANDFORM, r.token.form), r.kod + ': ' + r.token.form);
  }
});

test('varje lucka finns som id i docs/backlogg.csv', () => {
  const ids = new Set(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')[0]));
  for (const r of tabell().rader) {
    if (!('lucka' in r)) continue;
    assert.ok(ids.has(r.lucka), r.kod + ': ' + r.lucka);
  }
});

test('varje handformskodpunkt i utdraget för urvalets id har en rad', () => {
  const ids = new Set(urvalsId());
  const koder = handformerI(fs.readFileSync(UTDRAG, 'utf8'), ids);
  assert.ok(koder.size >= 4, 'utdraget ska ha handformer');
  const rader = new Set(tabell().rader.filter((r) => r.grupp === 'handform').map((r) => r.kod));
  for (const k of koder) assert.ok(rader.has(k), 'rad saknas för ' + k);
});

test('varje handformskodpunkt i hela urvalet har en rad (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const koder = handformerI(fs.readFileSync(DUMP, 'utf8'), new Set(urvalsId()));
  const rader = new Set(tabell().rader.filter((r) => r.grupp === 'handform').map((r) => r.kod));
  for (const k of koder) assert.ok(rader.has(k), 'rad saknas för ' + k);
});

test('läge, kontakt och relation: grupp stämmer med kodpunkten och token har rätt fält', () => {
  const TILLATNA = ['start.lage', 'start.kontakt', 'del', 'flytt'];
  for (const r of tabell().rader) {
    if (!(r.grupp in GRUPPKODER)) continue;
    assert.ok(GRUPPKODER[r.grupp].has(parseInt(r.kod.slice(2), 16)), r.kod + ' hör inte till ' + r.grupp);
    if (r.token) {
      const falt = Object.keys(r.token);
      assert.equal(falt.length, 1, r.kod);
      assert.ok(TILLATNA.includes(falt[0]), r.kod + ': ' + falt[0]);
    }
    if (r.grupp === 'läge') assert.ok(r.token && 'start.lage' in r.token, r.kod + ': läge ska ha start.lage');
    if ('lucka' in r) assert.match(r.lucka, /^B(9|10|11|33)$/, r.kod);
  }
});

test('varje lage-token finns i Tecken.LAGE', () => {
  const lagen = tabell().rader.filter((r) => r.token && 'start.lage' in r.token);
  assert.ok(lagen.length >= 5, 'tabellen ska ha lägesrader');
  for (const r of lagen) {
    assert.ok(Object.hasOwn(Tecken.LAGE, r.token['start.lage']), r.kod + ': ' + r.token['start.lage']);
  }
});

test('varje lucka i läge, kontakt och relation finns som id i docs/backlogg.csv', () => {
  const ids = new Set(fs.readFileSync(BACKLOGG, 'utf8').split('\n').map((l) => l.split(';')[0]));
  const luckor = tabell().rader.filter((r) => r.grupp in GRUPPKODER && 'lucka' in r);
  assert.ok(luckor.some((r) => r.lucka === 'B10'), 'ovanpå ska vänta på B10');
  for (const r of luckor) assert.ok(ids.has(r.lucka), r.kod + ': ' + r.lucka);
});

test('varje kodpunkt för läge, kontakt och relation i utdraget för urvalets id har en rad', () => {
  const ids = new Set(urvalsId());
  const text = fs.readFileSync(UTDRAG, 'utf8');
  for (const [grupp, mangd] of Object.entries(GRUPPKODER)) {
    const koder = koderI(text, ids, mangd);
    assert.ok(koder.size >= 1, 'utdraget ska ha ' + grupp);
    const rader = new Set(tabell().rader.filter((r) => r.grupp === grupp).map((r) => r.kod));
    for (const k of koder) assert.ok(rader.has(k), grupp + ': rad saknas för ' + k);
  }
});

test('varje kodpunkt för läge, kontakt och relation i hela urvalet har en rad (kräver lokal lexikondump)', (t) => {
  if (!fs.existsSync(DUMP)) { t.skip('lexikondumpen finns inte lokalt'); return; }
  const text = fs.readFileSync(DUMP, 'utf8');
  const ids = new Set(urvalsId());
  for (const [grupp, mangd] of Object.entries(GRUPPKODER)) {
    const rader = new Set(tabell().rader.filter((r) => r.grupp === grupp).map((r) => r.kod));
    for (const k of koderI(text, ids, mangd)) assert.ok(rader.has(k), grupp + ': rad saknas för ' + k);
  }
});
