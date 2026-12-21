// P4: README beskriver sorter, trappa, motor, recept och granskning, och alla relativa länkar fungerar.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROT = path.join(__dirname, '..');
const readme = fs.readFileSync(path.join(ROT, 'README.md'), 'utf8');
const rubriker = [...readme.matchAll(/^#{2,3} (.+)$/gm)].map((m) => m[1]);

test('README har rubriker för sorter, trappa, motor, recept och granskning', () => {
  for (const [namn, mönster] of [
    ['sorter', /sorter/i], ['trappa', /trappa/i], ['motor', /motor/i],
    ['recept', /recept/i], ['granskning', /granskning/i],
  ]) {
    assert.ok(rubriker.some((r) => mönster.test(r)), 'rubrik för ' + namn + ' saknas');
  }
});

function relativaLankar(text) {
  const utanKod = text.replace(/```[\s\S]*?```/g, '');
  return [...utanKod.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1])
    .filter((l) => !/^[a-z][a-z0-9+.-]*:/i.test(l) && !l.startsWith('#'));
}

test('varje relativ länk i README pekar på en fil som finns', () => {
  const lankar = relativaLankar(readme);
  assert.ok(lankar.length > 0, 'inga relativa länkar hittades');
  for (const l of lankar) {
    const fil = decodeURI(l.split('#')[0].split('?')[0]);
    const full = path.join(ROT, fil);
    assert.ok(fs.existsSync(full) && fs.statSync(full).isFile(), 'länken pekar inte på en fil: ' + l);
  }
});

test('README hänvisar till dokumenten, nämner licenserna, utkasten och npm start/test', () => {
  for (const l of ['docs/koncept.md', 'app/sorter.js', 'data/omfang.json', 'docs/receptformat.md',
    'docs/arbetsflode.md', 'data/LICENS.md', 'LICENSE']) {
    assert.ok(relativaLankar(readme).includes(l), 'länk saknas till ' + l);
  }
  assert.match(readme, /ogranskade utkast/);
  assert.match(readme, /npm start/);
  assert.match(readme, /npm test/);
});

test('länkkontrollen hittar trasiga länkar (självtest)', () => {
  const l = relativaLankar('[a](finns/inte.md) [b](https://x.se) [c](#ankare)\n```\n[d](kod.md)\n```');
  assert.deepStrictEqual(l, ['finns/inte.md']);
});
