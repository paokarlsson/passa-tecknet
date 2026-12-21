// C9: QA-vyn för de sex känsloansiktena kontrolleras statiskt (qa.html kräver WebGL).
const { test } = require('node:test');
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const rot = join(__dirname, '..');
const las = (f) => readFileSync(join(rot, f), 'utf8');

test('qa.html definierar window.qaKanslor och ritar en ruta per känsla i KANSLA', () => {
  const s = las('motor/qa.html');
  assert.match(s, /window\.qaKanslor\s*=\s*function/);
  const i = s.indexOf('window.qaKanslor');
  const kropp = s.slice(i, s.indexOf('window.qaAnsikte'));
  assert.match(kropp, /Object\.keys\(Tecken\.KANSLA\)/, 'utan namn ska alla i KANSLA visas');
  assert.match(kropp, /kansla:\s*nm/, 'varje ruta kompilerar ett recept med kansla');
  assert.match(kropp, /sikte:\s*\[0, 0\.35, 0\.05\],\s*zoom:\s*2\.9/, 'närbild som i qaAnsikte');
  assert.match(kropp, /klistra\(.*,\s*nm\)/, 'känslans namn som etikett');
});

test('qaArk visar receptets kansla i informationsrutan om den finns', () => {
  const s = las('motor/qa.html');
  assert.match(s, /recept\.kansla !== undefined\) rader\.push\(\['känsla'/);
});

test('shoot.py har läget kanslor som anropar window.qaKanslor', () => {
  const py = las('verktyg/shoot.py');
  assert.match(py, /lage == 'kanslor'/);
  assert.match(py, /window\.qaKanslor\(/);
});
