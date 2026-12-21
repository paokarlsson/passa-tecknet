// F3: granskningsstatus per tecken i data/granskning.json, kontrollerad av valideraGranskning().
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const V = require('../motor/validera.js');
const recept = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'tecken.json'), 'utf8'));
const granskning = JSON.parse(fs.readFileSync(path.join(ROT, 'data', 'granskning.json'), 'utf8'));
const kopia = () => JSON.parse(JSON.stringify(granskning));
const post = (status, av = null, datum = null) => ({ status, av, datum, kommentar: '' });

test('data/granskning.json är giltig och täcker exakt tecken.json', () => {
  assert.deepStrictEqual(V.valideraGranskning(granskning, recept), []);
  assert.deepStrictEqual(Object.keys(granskning.tecken).sort(), Object.keys(recept).sort());
  for (const p of Object.values(granskning.tecken)) {
    assert.deepStrictEqual(Object.keys(p).sort(), ['av', 'datum', 'kommentar', 'status']);
  }
});

test('alla tecken står som utkast och får etiketten Utkast, maskinomvandlat, ogranskat', () => {
  for (const [id, p] of Object.entries(granskning.tecken)) {
    assert.strictEqual(p.status, 'utkast', id);
    assert.strictEqual(V.statusEtikett(granskning, id), 'Utkast, maskinomvandlat, ogranskat');
  }
});

test('granskat och godkant kräver av och ISO-datum', () => {
  const g = kopia();
  g.tecken.hej = post('godkant', 'Granskare A', '2026-12-01');
  g.tecken.tack = post('granskat', 'Granskare B', '2026-11-30');
  assert.deepStrictEqual(V.valideraGranskning(g, recept), []);
  g.tecken.hej = post('godkant', null, '2026-12-01');
  g.tecken.tack = post('granskat', '  ', '2026-12-01');
  const fel = V.valideraGranskning(g, recept);
  assert.ok(fel.some((f) => f.startsWith('hej: granskning.av')), fel.join('\n'));
  assert.ok(fel.some((f) => f.startsWith('tack: granskning.av')), fel.join('\n'));
});

test('fel datumformat avvisas', () => {
  for (const datum of ['2026-1-05', '05/01/2026', '2026-13-01', '2026-02-30', '2026-12-01T10:00', 20261201, null]) {
    const g = kopia();
    g.tecken.bil = post('granskat', 'Granskare A', datum);
    const fel = V.valideraGranskning(g, recept);
    assert.ok(fel.some((f) => f.startsWith('bil: granskning.datum')), 'godtogs: ' + datum);
  }
});

test('okänd status avvisas', () => {
  for (const status of ['godkänd', 'klar', '', undefined, 1, 'toString']) {
    const g = kopia();
    g.tecken.kaffe = post(status);
    const fel = V.valideraGranskning(g, recept);
    assert.ok(fel.some((f) => f.startsWith('kaffe: granskning.status: okänd status')), 'godtogs: ' + status);
  }
});

test('saknad post och främmande id avvisas', () => {
  const g = kopia();
  delete g.tecken.dricka;
  g.tecken.zebra = post('utkast');
  const fel = V.valideraGranskning(g, recept);
  assert.ok(fel.includes('dricka: saknar granskningspost'), fel.join('\n'));
  assert.ok(fel.some((f) => f.startsWith('zebra: granskningspost för tecken som inte finns')), fel.join('\n'));
});

test('__proto__ och toString slås upp med hasOwnProperty', () => {
  for (const id of ['toString', '__proto__', 'constructor', 'hasOwnProperty']) {
    const g = JSON.parse(JSON.stringify(granskning).replace('"tecken":{', '"tecken":{"' + id + '":{"status":"utkast","av":null,"datum":null,"kommentar":""},'));
    assert.ok(Object.prototype.hasOwnProperty.call(g.tecken, id), id);
    const fel = V.valideraGranskning(g, recept);
    assert.ok(fel.some((f) => f.startsWith(id + ': granskningspost för tecken som inte finns')), id + ': ' + fel.join('\n'));
  }
  // Recept med ärvda namn räknas inte som granskade bara för att Object.prototype har dem.
  const r = JSON.parse('{"toString":{},"__proto__":{}}');
  const fel = V.valideraGranskning({ version: 1, tecken: {} }, r);
  assert.ok(fel.includes('toString: saknar granskningspost'));
  assert.ok(fel.includes('__proto__: saknar granskningspost'));
  assert.strictEqual(V.statusEtikett(granskning, 'toString'), 'Utkast, maskinomvandlat, ogranskat');
});

test('fellistan fungerar med felText och trasig form ger fel', () => {
  const g = kopia();
  g.tecken.hej = post('klar');
  assert.match(V.felText(V.valideraGranskning(g, recept)), /^Trasiga recept \(1 fel\):\nhej: granskning\.status/);
  assert.ok(V.valideraGranskning(null, recept).length);
  assert.ok(V.valideraGranskning([], recept).length);
  assert.ok(V.valideraGranskning({ version: 1 }, recept).length);
  assert.ok(V.valideraGranskning({ version: 2, tecken: granskning.tecken }, recept).length);
});

test('appen visar etiketten och precachar granskning.json, QA-arket visar statusen', () => {
  const html = fs.readFileSync(path.join(ROT, 'app', 'index.html'), 'utf8');
  assert.match(html, /id="status-etikett"/);
  assert.match(html, /Utkast, maskinomvandlat, ogranskat/);
  assert.match(html, /\.\.\/data\/granskning\.json/);
  const { FILER } = require('../app/sw.js');
  assert.ok(FILER.includes('../data/granskning.json'));
  const qa = fs.readFileSync(path.join(ROT, 'motor', 'qa.html'), 'utf8');
  assert.match(qa, /\.\.\/data\/granskning\.json/);
  assert.match(qa, /Status: /);
});

test('statusEtikett visar granskat och godkant, och okänd status visas som utkast', () => {
  const g = kopia();
  g.tecken.hej = post('godkant', 'Granskare A', '2026-12-01');
  g.tecken.tack = post('granskat', 'Granskare B', '2026-12-01');
  g.tecken.bil = post('klar');
  assert.strictEqual(V.statusEtikett(g, 'hej'), 'Godkänt');
  assert.strictEqual(V.statusEtikett(g, 'tack'), 'Granskat – inte godkänt än');
  assert.strictEqual(V.statusEtikett(g, 'bil'), 'Utkast, maskinomvandlat, ogranskat');
  assert.strictEqual(V.statusEtikett(null, 'hej'), 'Utkast, maskinomvandlat, ogranskat');
  assert.strictEqual(V.statusEtikett(g, 'finnsinte'), 'Utkast, maskinomvandlat, ogranskat');
});

test('utkast kräver inte av eller datum, men kommentar måste vara text', () => {
  const g = kopia();
  g.tecken.hej = { status: 'utkast', av: null, datum: null, kommentar: 42 };
  const fel = V.valideraGranskning(g, recept);
  assert.strictEqual(fel.length, 1, fel.join('\n'));
  assert.match(fel[0], /^hej: granskning\.kommentar: måste vara en sträng/);
});

// F2: status underkant och de valfria fälten mun, historik och omgranskas.
test('F2: underkant kräver av, datum och kommentar', () => {
  const g = kopia();
  g.tecken.hej = { status: 'underkant', av: 'Granskare A', datum: '2026-12-01', kommentar: 'Fel handform' };
  assert.deepStrictEqual(V.valideraGranskning(g, recept), []);
  g.tecken.hej = { status: 'underkant', av: 'Granskare A', datum: '2026-12-01', kommentar: '' };
  g.tecken.tack = { status: 'underkant', av: null, datum: null, kommentar: 'x' };
  const fel = V.valideraGranskning(g, recept);
  assert.ok(fel.some((f) => f.startsWith('hej: granskning.kommentar')), fel.join('\n'));
  assert.ok(fel.some((f) => f.startsWith('tack: granskning.av')), fel.join('\n'));
  assert.ok(fel.some((f) => f.startsWith('tack: granskning.datum')), fel.join('\n'));
});

test('F2: mun, historik och omgranskas godtas, poster utan dem är fortfarande giltiga', () => {
  const g = kopia();
  g.tecken.hej = {
    status: 'granskat', av: 'A', datum: '2026-12-02', kommentar: 'Fel handform', omgranskas: 'A',
    mun: { ok: false, kommentar: 'Rundad mun', av: 'A', datum: '2026-12-01' },
    historik: [
      { vem: 'A', nar: '2026-12-01', beslut: 'underkant', kommentar: 'Fel handform' },
      { vem: 'B', nar: '2026-12-02', beslut: 'omgranskning' },
    ],
  };
  g.tecken.tack.mun = { ok: true };
  g.tecken.bil.historik = [];
  assert.deepStrictEqual(V.valideraGranskning(g, recept), []);
  assert.deepStrictEqual(V.valideraGranskning(granskning, recept), []);
});

test('F2: fel typer i mun, historik och omgranskas avvisas', () => {
  const fall = [
    [{ mun: 'ok' }, 'granskning.mun:'],
    [{ mun: [] }, 'granskning.mun:'],
    [{ mun: { ok: 'ja' } }, 'granskning.mun.ok'],
    [{ mun: { ok: false } }, 'granskning.mun.kommentar'],
    [{ mun: { ok: true, kommentar: 3 } }, 'granskning.mun.kommentar'],
    [{ mun: { ok: true, datum: '2026-1-1' } }, 'granskning.mun.datum'],
    [{ mun: { ok: true, av: '' } }, 'granskning.mun.av'],
    [{ historik: {} }, 'granskning.historik:'],
    [{ historik: [null] }, 'granskning.historik[0]:'],
    [{ historik: [{ vem: '', nar: '2026-12-01', beslut: 'godkant' }] }, 'granskning.historik[0].vem'],
    [{ historik: [{ vem: 'A', nar: 'igår', beslut: 'godkant' }] }, 'granskning.historik[0].nar'],
    [{ historik: [{ vem: 'A', nar: '2026-12-01', beslut: 'klar' }] }, 'granskning.historik[0].beslut'],
    [{ historik: [{ vem: 'A', nar: '2026-12-01', beslut: 'godkant', kommentar: 1 }] }, 'granskning.historik[0].kommentar'],
    [{ omgranskas: '' }, 'granskning.omgranskas'],
  ];
  for (const [extra, start] of fall) {
    const g = kopia();
    Object.assign(g.tecken.hej, extra);
    const fel = V.valideraGranskning(g, recept);
    assert.ok(fel.some((f) => f.startsWith('hej: ' + start)), JSON.stringify(extra) + ': ' + fel.join('\n'));
  }
});

// E4 (sprint 65): de tolv nya tecknen i Hemma, skola och jobb och Vardagsverb är ogranskade
// utkast med lexikonlänk (lex) och en rad med SU-källa i data/lexikon/urval.csv.
test('E4 (sprint 65): nya tecken är utkast med lexikon-id i urval.csv', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rot = path.join(__dirname, '..');
  const g = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'granskning.json'), 'utf8'));
  const t = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'tecken.json'), 'utf8'));
  const urval = fs.readFileSync(path.join(rot, 'data', 'lexikon', 'urval.csv'), 'utf8');
  assert.match(urval, /Stockholms universitet/);
  const ids = new Set(urval.split('\n').filter((l) => /^\d/.test(l)).map((l) => l.split(';')[0]));
  const nya = ['arbeta', 'bok', 'säng', 'penna', 'bord', 'papper', 'gå', 'sova', 'se', 'komma', 'köpa', 'skriva'];
  for (const ord of nya) {
    assert.ok(t[ord], ord);
    assert.match(t[ord].lex, /^\d{5}$/, ord + ': lexikonlänk');
    assert.ok(ids.has(t[ord].lex), ord + ': rad i urval.csv');
    assert.equal(g.tecken[ord].status, 'utkast', ord);
  }
});

// E4 (sprint 66): nya tecken i Resa och väder och Vardagsverb är ogranskade utkast med
// lexikonlänk, rad i urval.csv och rätt kategori i omfang.json. Nyckeln är ordet.
test('E4 (sprint 66): nya tecken är utkast med lexikon-id, urval-rad och kategori', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rot = path.join(__dirname, '..');
  const g = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'granskning.json'), 'utf8'));
  const t = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'tecken.json'), 'utf8'));
  const om = JSON.parse(fs.readFileSync(path.join(rot, 'data', 'omfang.json'), 'utf8'));
  const urval = fs.readFileSync(path.join(rot, 'data', 'lexikon', 'urval.csv'), 'utf8');
  const urvalOrd = new Map(urval.split('\n').filter((l) => /^\d/.test(l)).map((l) => [l.split(';')[0], l.split(';')[1]]));
  const nya = {
    'resa-vader': ['resa', 'buss', 'tåg', 'regn', 'snö', 'cykel'],
    vardagsverb: ['tänka', 'sitta', 'leka'],
    familj: ['farbror', 'faster', 'barnbarn'],
    djur: ['get', 'myra'],
    beskrivande: ['kort', 'lång'],
  };
  for (const [kat, ordlista] of Object.entries(nya)) {
    const k = om.kategorier.find((x) => x.id === kat);
    for (const ord of ordlista) {
      assert.ok(t[ord], ord);
      assert.equal(t[ord].ord, ord, ord + ': nyckeln är ordet');
      assert.match(t[ord].lex, /^\d{5}$/, ord + ': lexikonlänk');
      assert.equal(urvalOrd.get(t[ord].lex), ord, ord + ': rad i urval.csv med samma ord');
      assert.equal(g.tecken[ord].status, 'utkast', ord);
      assert.ok(k.tecken.includes(ord), ord + ': i kategorin ' + kat);
    }
  }
});
