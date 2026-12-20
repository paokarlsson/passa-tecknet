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
