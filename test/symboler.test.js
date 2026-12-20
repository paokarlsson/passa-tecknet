// B25 (del 1, handformer): symboltabellen data/lexikon/symboler.json.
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
const kodText = (cp) => 'U+' + cp.toString(16).toUpperCase();

const tabell = () => JSON.parse(fs.readFileSync(FIL, 'utf8'));
const urvalsId = () => fs.readFileSync(URVAL, 'utf8').split('\n')
  .filter((l) => /^\d/.test(l)).map((l) => l.split(';')[0]);

// Handformskodpunkter i transkriptionen för de id som finns i urvalet.
function handformerI(csvText, ids) {
  const koder = new Set();
  for (const rad of csvText.split('\n')) {
    const m = rad.match(/^"(\d+)","([^"]*)"/);
    if (!m || !ids.has(m[1])) continue;
    for (const c of m[2]) {
      const cp = c.codePointAt(0);
      if (HANDFORMKODER.has(cp)) koder.add(kodText(cp));
    }
  }
  return koder;
}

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
