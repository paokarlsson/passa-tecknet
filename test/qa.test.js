// QA-arket, arbetsflödet för nya tecken och licensregeln kontrolleras statiskt
// (qa.html kräver WebGL och kan inte köras i Node).
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
const las = (f) => readFileSync(join(rot, f), 'utf8');

test('qa.html har window.qaArk och läser ?ark=', () => {
  const s = las('motor/qa.html');
  assert.match(s, /window\.qaArk\s*=/);
  assert.match(s, /URLSearchParams/);
  assert.match(s, /get\('ark'\)/);
  assert.match(s, /utkast: 'utkast, maskinomvandlat, ogranskat'/, 'F4: statustexten för utkast');
  assert.match(s, /Ogranskat utkast/);
  assert.match(s, /Okänt tecken/);
  assert.match(s, /n = 12/, 'tolv rutor över slaget');
});

test('shoot.py har läget ark', () => {
  const s = las('verktyg/shoot.py');
  assert.match(s, /'ark'/);
  assert.match(s, /window\.qaArk/);
});

test('docs/arbetsflode.md beskriver alla sju stegen', () => {
  const fil = 'docs/arbetsflode.md';
  assert.ok(existsSync(join(rot, fil)), fil + ' saknas');
  const s = las(fil);
  for (let i = 1; i <= 7; i++) assert.match(s, new RegExp('^## ' + i + '\\. ', 'm'), 'steg ' + i + ' saknas');
  for (const ord of ['data/tecken.json', 'npm test', 'motor/validera.js', 'qa.html?ark', 'shoot.py', 'ogranskat utkast', 'F1', 'omgranskning'])
    assert.ok(s.includes(ord), 'arbetsflödet nämner inte ' + ord);
  assert.match(s, /kopier/, 'regeln om att inte kopiera saknas');
  for (const ord of ['CC BY-NC-SA 4.0', 'Stockholms universitet', 'MIT', 'kurser'])
    assert.ok(s.includes(ord), 'licensstycket nämner inte ' + ord);
});

test('README och arbetssatt.md länkar till arbetsflödet', () => {
  assert.ok(las('README.md').includes('docs/arbetsflode.md'));
  assert.ok(las('docs/arbetssatt.md').includes('arbetsflode.md'));
});

test('README har avsnittet Licens och ursprung', () => {
  const s = las('README.md');
  const m = s.match(/^## Licens och ursprung\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  assert.ok(m, 'avsnittet saknas');
  for (const ord of ['CC BY-NC-SA 4.0', 'Stockholms universitet', 'MIT', 'ogranskade', 'docs/arbetsflode.md', 'lexikon', 'kurser', 'filmer', 'döva granskare'])
    assert.ok(m[1].includes(ord), 'avsnittet nämner inte ' + ord);
  assert.ok(!m[1].includes('nyskapat'), "avsnittet säger fortfarande 'nyskapat'");
});

test('qaArk avvisar id som inte är egna recept (t.ex. toString)', () => {
  const s = las('motor/qa.html');
  const kropp = s.slice(s.indexOf('window.qaArk'), s.indexOf('window.qaArk') + 400);
  assert.match(kropp, /hasOwnProperty\.call\(TeckenRecept, id\)/);
});

test('E2: ett kommando ger arket (shoot.py ark + arbetsflödet)', () => {
  const py = las('verktyg/shoot.py');
  assert.match(py, /elif lage == 'ark'/, "shoot.py saknar läget 'ark'");
  assert.match(py, /window\.qaArk\(/, 'shoot.py anropar inte window.qaArk');
  const doc = las('docs/arbetsflode.md');
  assert.match(doc, /shoot\.py/, 'arbetsflode.md nämner inte shoot.py');
  assert.ok(doc.includes('qa.html?ark='), 'arbetsflode.md nämner inte qa.html?ark=');
});

test('B37: qa.html har window.qaFil som ritar ett receptobjekt utan att skriva i TeckenRecept', () => {
  const s = las('motor/qa.html');
  assert.match(s, /window\.qaFil\s*=\s*function\s*\(recept,\s*cell\)/);
  const i = s.indexOf('window.qaFil');
  const kropp = s.slice(i, s.indexOf('function ritaArk', i));
  assert.match(kropp, /ReceptValidering\.valideraRecept/, 'qaFil validerar inte receptet');
  assert.match(kropp, /ritaArk\(/, 'qaFil återanvänder inte arkets rityta');
  assert.doesNotMatch(kropp, /TeckenRecept\s*\[[^\]]*\]\s*=/, 'qaFil får inte skriva i TeckenRecept');
  assert.match(s, /function ritaArk\(id, recept, cell, st, fel\)/);
  const ark = s.slice(s.indexOf('window.qaArk'), i);
  assert.match(ark, /ritaArk\(id, TeckenRecept\[id\]/, 'qaArk ska slå upp id och anropa ritaArk');
});

test("B37: shoot.py har läget 'fil' som läser JSON-filen och anropar qaFil", () => {
  const s = las('verktyg/shoot.py');
  assert.match(s, /elif lage == 'fil'/, "shoot.py saknar läget 'fil'");
  assert.match(s, /window\.qaFil\(r,\s*c\)/, 'shoot.py anropar inte window.qaFil');
  assert.match(s, /json\.load\(/, 'receptfilen ska läsas med json.load');
  assert.match(s, /\[sys\.argv\[3\]\] if lage == 'fil'/, 'sökvägen får inte delas på komma');
  assert.match(s, /shoot\.py UT\.png fil recept\.json/, 'kommentaren högst upp nämner inte läget fil');
});

test('E3: arbetsflode.md beskriver teckenkön och pilotens resultat, loggen har de nya kolumnerna', () => {
  const doc = las('docs/arbetsflode.md');
  assert.match(doc, /^## Maskinomvandling med teckenkön$/m);
  assert.match(doc, /^## Pilotens resultat/m);
  for (const ord of ['npm run tecken', 'LEXIKON_DUMP', '--fixvarv', 'produktionslogg.csv', 'väntar', 'aldrig till agenten', 'utkast', 'lexikonet', 'Pilotens resultat', 'B36'])
    assert.ok(doc.includes(ord), 'arbetsflode.md saknar ' + ord);
  assert.match(doc, /0 av 24/);
  const huvud = las('planering/produktionslogg.csv').split('\n')[0].trim().split(';');
  for (const kol of ['tokens_per_tecken', 'andel_grona_utan_ai'])
    assert.ok(huvud.includes(kol), 'produktionslogg.csv saknar kolumnen ' + kol);
});
