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

test('index.html lägger ikonerna i aria-hidden span och behåller texten Rätt, Fel, liv och Vinnare', () => {
  const html = utanKommentarer(las('index.html'));
  assert.match(html, /<script src="\.\/ikoner\.js"><\/script>/);
  // Hjälpfunktionen: span.ikon, aria-hidden, innehåll från Ikoner.svg.
  assert.match(html, /const ikonSpan = \(namn\) => \{[\s\S]*?s\.setAttribute\('aria-hidden', 'true'\);[\s\S]*?window\.Ikoner\.svg\(namn\)/);
  // Rätt/fel på svarsknapparna och i återkopplingen.
  assert.match(html, /ikonSpan\(ratt \? 'ratt' : 'fel'\)/);
  assert.match(html, /dold\.textContent = ratt \? 'rätt' : 'fel'/);
  assert.match(html, /a\.textContent = res\.ratt \? `Rätt! \+\$\{res\.poang\} p` : `Fel, det var/);
  assert.match(html, /a\.prepend\(ikonSpan\(res\.ratt \? 'ratt' : 'fel'\)\)/);
  // Liv: hjärtikon i poängremsan och topplistan, texten (t.ex. "3 liv") finns kvar.
  assert.match(html, /\$\('poang-liv'\)\.textContent = sp\.ute \? 'Ute' : liv;/);
  assert.match(html, /\$\('poang-liv'\)\.prepend\(ikonSpan\('hjarta'\)\)/);
  assert.match(html, /\$\('poang-liv'\)\.setAttribute\('aria-label', sp\.ute \? `\$\{sp\.namn\} är ute` : liv\)/);
  assert.match(html, /span\('livrad', rad\.ute \? 'Ute' : rad\.livText\)/);
  assert.match(html, /lr\.prepend\(ikonSpan\('hjarta'\)\)/);
  // Vinnare: stjärnikon före markeringstexten.
  assert.match(html, /m\.prepend\(ikonSpan\('stjarna'\)\)/);
  // Nivåvalet: bocken är en ikon, inte CSS-innehåll.
  assert.match(html, /k\.prepend\(ikonSpan\('ratt'\)\)/);
});

test('spel.js ger texterna Vinnare och liv utan glyfer', () => {
  const l = S.topplista({ spelare: [{ namn: 'A', poang: 5, ratt: 1, liv: 2 }, { namn: 'B', poang: 3, ratt: 1, liv: 0, ute: true }] });
  const rader = S.topplisteRader(l);
  assert.strictEqual(rader[0].markering, 'Vinnare');
  assert.strictEqual(rader[0].livText, '2 liv');
});

test('design.css visar bockikonen bara för vald nivå och har ingen glyf i content', () => {
  const css = utanKommentarer(las('design.css'));
  assert.ok(!/content:\s*"[✓✗♥★⋯]/.test(css));
  assert.match(css, /\.nivaval \[role="radio"\] \.ikon\{display:none\}/);
  assert.match(css, /\.nivaval \[role="radio"\]\[aria-checked="true"\] \.ikon\{display:inline-flex\}/);
});

test('plugg.html: knappen Mer får meny-ikonen från ikoner.js', () => {
  const html = utanKommentarer(las('plugg.html'));
  assert.match(html, /<script src="\.\/ikoner\.js"><\/script>/);
  assert.match(html, /<button[^>]*id="prickar"[^>]*aria-label="Mer"[^>]*><\/button>/);
  assert.match(html, /\$\('prickar'\)\.innerHTML = window\.Ikoner\.svg\('meny'\)/);
});
