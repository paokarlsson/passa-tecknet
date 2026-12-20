// B30: teckenkön. Kör kedjan (utdrag, sortering, lex2recept, validering) mot fixturen
// i en temporär katalog, utan nätverk.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const rot = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rot, 'package.json'), 'utf8'));
const lasTecken = () => import(pathToFileURL(path.join(rot, 'verktyg/tecken.mjs')).href);
const fixtur = path.join(rot, 'test/fixtur/lexikon-utdrag.csv');

test('package.json har skriptet tecken', () => {
  assert.strictEqual(pkg.scripts.tecken, 'node verktyg/tecken.mjs');
});

test('korKedja mot fixturen skriver teckenko.md och en loggrad, deterministiskt och under 60 s', async () => {
  const { korKedja, LOGGRUBRIK, VANTARUBRIK } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const t0 = Date.now();
    const a = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    const md1 = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const b = korKedja({ kalla: fixtur, utKatalog: kat, datum: '2026-12-20' });
    const md2 = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const tid = Date.now() - t0;
    assert.ok(tid < 60000, `kedjan tog ${tid} ms`);
    assert.strictEqual(md1, md2, 'två körningar ska ge samma kö');
    assert.strictEqual(a.loggrad, b.loggrad);

    assert.match(md1, /Stockholms universitet/);
    assert.match(md1, /CC BY-NC-SA 4\.0/);
    assert.match(md1, /ogranskade utkast/);
    assert.match(md1, /## Inte gröna/);
    assert.ok(md1.includes('## ' + VANTARUBRIK));
    // Tecken med lucka står bara under Väntar, inte i tabellen.
    const [fore, efter] = md1.split('## ' + VANTARUBRIK);
    assert.match(efter, /kaffe \(02042\): lucka B\d+/);
    assert.doesNotMatch(fore, /\| kaffe \|/);
    assert.strictEqual(a.tecken, a.grona + a.vantar + a.fel);

    const logg = fs.readFileSync(path.join(kat, 'produktionslogg.csv'), 'utf8').trim().split('\n');
    assert.strictEqual(logg[0], LOGGRUBRIK);
    assert.strictEqual(logg.length, 3, 'en rubrikrad och en rad per körning');
    const falt = logg[1].split(';');
    assert.strictEqual(falt.length, 6);
    assert.strictEqual(falt[0], '2026-12-20');
    assert.deepStrictEqual(falt.slice(1).map(Number), [a.tecken, a.grona, a.vantar, a.fel, a.regelTittar]);
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('regel_tittar är summan av ark och 0 när fältet saknas', async () => {
  const { regelTittar } = await lasTecken();
  assert.strictEqual(regelTittar({ rader: [{ kod: 'a' }, { kod: 'b' }] }), 0);
  assert.strictEqual(regelTittar({ rader: [{ ark: 2 }, { ark: 0 }, {}, { ark: 3 }] }), 5);
  assert.strictEqual(regelTittar({}), 0);
});

test('symboler utan ark ger regel_tittar 0 i loggraden', async () => {
  const { korKedja } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    const sym = JSON.parse(fs.readFileSync(path.join(rot, 'data/lexikon/symboler.json'), 'utf8'));
    for (const r of sym.rader) delete r.ark;
    const symFil = path.join(kat, 'symboler.json');
    fs.writeFileSync(symFil, JSON.stringify(sym));
    const r = korKedja({ kalla: fixtur, symbolerSokvag: symFil, utKatalog: kat, datum: '2026-12-20' });
    assert.ok(r.loggrad.endsWith(';0'));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});

test('sortering är stabil på glosa och lex-id', async () => {
  const { sortera } = await lasTecken();
  const ut = sortera([{ ord: 'tack', id: '2' }, { ord: 'hej', id: '9' }, { ord: 'tack', id: '1' }, { ord: 'hej', id: '9', x: 1 }]);
  assert.deepStrictEqual(ut.map((t) => t.ord + t.id + (t.x ?? '')), ['hej9', 'hej91', 'tack1', 'tack2']);
});

test('testaren: ord som saknas i källan står i tabellen Inte gröna med orsak, inte under Väntar', async () => {
  const { korKedja, VANTARUBRIK } = await lasTecken();
  const kat = fs.mkdtempSync(path.join(os.tmpdir(), 'teckenko-'));
  try {
    // Bara kommentarsraden och hej: alla andra pilotord saknas i källan.
    const rader = fs.readFileSync(fixtur, 'utf8').split('\n').filter((l) => l.startsWith('#') || l.startsWith('"00032"'));
    const kalla = path.join(kat, 'liten.csv');
    fs.writeFileSync(kalla, rader.join('\n') + '\n');
    const r = korKedja({ kalla, utKatalog: kat, datum: '2026-12-20' });
    assert.strictEqual(r.tecken, 1);
    const md = fs.readFileSync(path.join(kat, 'teckenko.md'), 'utf8');
    const [fore, efter] = md.split('## ' + VANTARUBRIK);
    assert.match(fore, /\| Glosa \| Lex-id \| Orsak \|/);
    assert.match(fore, /\| kaffe \|  \| saknas i källan \|/);
    assert.doesNotMatch(efter, /kaffe/);
    assert.ok(r.loggrad.startsWith('2026-12-20;1;'));
  } finally {
    fs.rmSync(kat, { recursive: true, force: true });
  }
});
