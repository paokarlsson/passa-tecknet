// F2: verktyg/granskning-in.mjs läser in delade granskningsfiler. Allt mot tillfälliga filer.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const VERKTYG = path.join(ROT, 'verktyg', 'granskning-in.mjs');
const G = require('../app/granska.js');

const tom = () => ({
  version: 1,
  tecken: {
    hej: { status: 'utkast', av: null, datum: null, kommentar: '' },
    tack: { status: 'utkast', av: null, datum: null, kommentar: '' },
    bil: { status: 'utkast', av: null, datum: null, kommentar: '' },
  },
});

function katalog() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'granskning-in-'));
}
function skriv(dir, namn, innehall) {
  const f = path.join(dir, namn);
  fs.writeFileSync(f, typeof innehall === 'string' ? innehall : JSON.stringify(innehall, null, 1));
  return f;
}
function kor(...args) {
  const r = spawnSync(process.execPath, [VERKTYG, ...args], { encoding: 'utf8' });
  return { kod: r.status, ut: r.stdout, fel: r.stderr };
}

// Anna godkänner hej och underkänner tack; Bo underkänner bil och bedömer munnen på hej.
function tvaFiler(dir) {
  let a = G.godkann(tom(), 'hej', { av: 'Anna', datum: '2026-01-01' });
  a = G.underkann(a, 'tack', { av: 'Anna', datum: '2026-01-02', kommentar: 'Handformen är fel' });
  let b = G.underkann(tom(), 'bil', { av: 'Bo', datum: '2026-01-03', kommentar: 'Rörelsen går för långt' });
  b = G.bedomMun(b, 'hej', { av: 'Bo', datum: '2026-01-04', ok: false, kommentar: 'Munnen visar fel ord' });
  return [skriv(dir, 'anna.json', G.exportera(a, 'Anna')), skriv(dir, 'bo.json', G.exportera(b, 'Bo'))];
}

test('två delade filer blir en målfil med båda granskarnas beslut och historik', () => {
  const dir = katalog();
  const [f1, f2] = tvaFiler(dir);
  const mal = skriv(dir, 'mal.json', tom());
  const r = kor('--mal', mal, f1, f2);
  assert.strictEqual(r.kod, 0, r.fel);
  const g = JSON.parse(fs.readFileSync(mal, 'utf8'));
  assert.strictEqual(g.version, 1);
  assert.strictEqual(g.tecken.hej.status, 'godkant');
  assert.strictEqual(g.tecken.hej.av, 'Anna');
  assert.strictEqual(g.tecken.hej.mun.av, 'Bo');
  assert.strictEqual(g.tecken.hej.mun.ok, false);
  assert.strictEqual(g.tecken.tack.status, 'underkant');
  assert.strictEqual(g.tecken.tack.av, 'Anna');
  assert.strictEqual(g.tecken.bil.status, 'underkant');
  assert.strictEqual(g.tecken.bil.av, 'Bo');
  const vem = (id) => G.historik(g, id).map((h) => h.vem + ':' + h.beslut);
  assert.deepStrictEqual(vem('hej'), ['Anna:godkant', 'Bo:mun-underkant']);
  assert.deepStrictEqual(vem('tack'), ['Anna:underkant']);
  assert.deepStrictEqual(vem('bil'), ['Bo:underkant']);
});

test('att läsa in samma fil två gånger ger ingen dubblerad historik', () => {
  const dir = katalog();
  const [f1, f2] = tvaFiler(dir);
  const mal = skriv(dir, 'mal.json', tom());
  assert.strictEqual(kor('--mal', mal, f1, f2).kod, 0);
  assert.strictEqual(kor('--mal', mal, f1, f2).kod, 0);
  const g = JSON.parse(fs.readFileSync(mal, 'utf8'));
  assert.strictEqual(G.historik(g, 'hej').length, 2);
});

test('--rattning listar underkända tecken med id, granskare och kommentar och skriver inget', () => {
  const dir = katalog();
  const [f1, f2] = tvaFiler(dir);
  const mal = skriv(dir, 'mal.json', tom());
  const fore = fs.readFileSync(mal, 'utf8');
  const r = kor('--mal', mal, '--rattning', f1, f2);
  assert.strictEqual(r.kod, 0, r.fel);
  assert.match(r.ut, /tack\n\s+hand .*Anna.*Handformen är fel/);
  assert.match(r.ut, /bil\n\s+hand .*Bo.*Rörelsen går för långt/);
  assert.match(r.ut, /hej\n\s+mun .*Bo.*Munnen visar fel ord/);
  assert.ok(!/ hand .*hej/.test(r.ut));
  assert.strictEqual(fs.readFileSync(mal, 'utf8'), fore, 'målfilen ska vara orörd');
});

test('--rattning utan filer läser målfilen', () => {
  const dir = katalog();
  const mal = skriv(dir, 'mal.json', G.underkann(tom(), 'bil', { av: 'Cia', datum: '2026-02-01', kommentar: 'Fel plats' }));
  const r = kor('--mal', mal, '--rattning');
  assert.strictEqual(r.kod, 0, r.fel);
  assert.match(r.ut, /bil\n\s+hand .*Cia.*Fel plats/);
  const ingen = kor('--mal', skriv(dir, 'tom.json', tom()), '--rattning');
  assert.match(ingen.ut, /Inga underkända tecken/);
});

test('trasiga indatafiler ger exit-kod över 0 och lämnar målfilen orörd', () => {
  const dir = katalog();
  const [f1] = tvaFiler(dir);
  const mal = skriv(dir, 'mal.json', tom());
  const fore = fs.readFileSync(mal, 'utf8');
  const trasiga = {
    'trasig.json': '{ detta är inte json',
    'tecken.json': JSON.stringify({ version: 1 }),
    'status.json': JSON.stringify({ version: 1, tecken: { hej: { status: 'konstig' } } }),
    'lista.json': '[]',
    'version.json': JSON.stringify({ version: 2, tecken: {} }),
  };
  for (const [namn, text] of Object.entries(trasiga)) {
    const bad = skriv(dir, namn, text);
    const r = kor('--mal', mal, f1, bad);
    assert.notStrictEqual(r.kod, 0, namn);
    assert.ok(r.fel.includes(namn), 'felet nämner filen ' + namn + ': ' + r.fel);
    assert.strictEqual(fs.readFileSync(mal, 'utf8'), fore, namn + ' lämnar målfilen orörd');
  }
  const saknas = kor('--mal', mal, f1, path.join(dir, 'finns-inte.json'));
  assert.notStrictEqual(saknas.kod, 0);
  assert.strictEqual(fs.readFileSync(mal, 'utf8'), fore);
});

test('felaktiga argument ger fel och inget skrivs', () => {
  const dir = katalog();
  const mal = skriv(dir, 'mal.json', tom());
  const fore = fs.readFileSync(mal, 'utf8');
  assert.notStrictEqual(kor('--mal', mal).kod, 0);
  assert.notStrictEqual(kor('--mal').kod, 0);
  assert.notStrictEqual(kor('--mal', mal, '--nagot', 'x.json').kod, 0);
  assert.strictEqual(fs.readFileSync(mal, 'utf8'), fore);
});

test('en trasig målfil ger fel och skrivs inte över', () => {
  const dir = katalog();
  const [f1] = tvaFiler(dir);
  const mal = skriv(dir, 'mal.json', 'inte json');
  const r = kor('--mal', mal, f1);
  assert.notStrictEqual(r.kod, 0);
  assert.strictEqual(fs.readFileSync(mal, 'utf8'), 'inte json');
});

test('testet rör inte data/granskning.json', () => {
  const riktig = path.join(ROT, 'data', 'granskning.json');
  const fore = fs.readFileSync(riktig, 'utf8');
  const dir = katalog();
  const [f1, f2] = tvaFiler(dir);
  kor('--mal', skriv(dir, 'mal.json', tom()), f1, f2);
  assert.strictEqual(fs.readFileSync(riktig, 'utf8'), fore);
});
