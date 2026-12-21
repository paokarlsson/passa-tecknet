// R10: de sista textglyferna (✓ ✗ ♥ ★ ⋯) är ersatta med ikonerna från app/ikoner.js (R9).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const las = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const Ikoner = require('../app/ikoner.js');
const S = require('../app/spel.js');

/** Tar bort HTML-, block- och radkommentarer (men inte // i URL:er som https://). */
function utanKommentarer(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

const GLYFER = ['✓', '✗', '♥', '★', '⋯'];

test('index.html, plugg.html, spel.js och design.css saknar glyferna ✓ ✗ ♥ ★ ⋯ utanför kommentarer', () => {
  for (const fil of ['index.html', 'plugg.html', 'spel.js', 'design.css']) {
    const kod = utanKommentarer(las(fil));
    for (const g of GLYFER) assert.ok(!kod.includes(g), `${fil} innehåller ${g}`);
  }
});

test('ikonerna som används finns i ikoner.js och är aria-hidden', () => {
  for (const namn of ['ratt', 'fel', 'hjarta', 'stjarna', 'meny']) {
    assert.ok(Ikoner.namn.includes(namn), namn);
    assert.match(Ikoner.svg(namn), /aria-hidden="true"/);
  }
});

test('spel.js ger texterna Vinnare och liv utan glyfer', () => {
  const l = S.topplista({ spelare: [{ namn: 'A', poang: 5, ratt: 1, liv: 2 }, { namn: 'B', poang: 3, ratt: 1, liv: 0, ute: true }] });
  const rader = S.topplisteRader(l);
  assert.strictEqual(rader[0].markering, 'Vinnare');
  assert.strictEqual(rader[0].livText, '2 liv');
});
