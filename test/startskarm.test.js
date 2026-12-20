// R6 (sprint 71): startskärmen i klistermärkesstil. Läser app/index.html och app/design.css som text.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(APP, 'design.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const stil = (/<style>([\s\S]*?)<\/style>/.exec(html) || [])[1] || '';
const start = html.slice(html.indexOf('<div id="start"'), html.indexOf('<div id="passa"'));

test('R6: titeln i Lilita med kontur och lutning, och emblemet', () => {
  const titel = html.slice(html.indexOf('<header class="titelblock"'), html.indexOf('</header>'));
  assert.match(titel, /<svg class="emblem"/);
  assert.match(titel, /<h1>Passa tecknet<\/h1>/);
  assert.match(css, /h1,h2,h3,\.tecknamn\{font-family:var\(--rubrik\)/);
  assert.match(css, /\.titelblock h1\{[^}]*-webkit-text-stroke/);
  assert.match(css, /\.titelblock h1\{[^}]*rotate\(-2deg\)/);
});

test('R6: två lägeskort, Passa tecknet gult och först, Pluggkort lila under Plugga själv', () => {
  const kort = [...start.matchAll(/class="lageskort ([a-z]+)"/g)].map((m) => m[1]);
  assert.deepStrictEqual(kort, ['spel', 'plugg']);
  const spel = start.indexOf('lageskort spel'), rubrik = start.indexOf('>Plugga själv</h2>'), plugg = start.indexOf('lageskort plugg');
  assert.ok(spel > 0 && spel < rubrik && rubrik < plugg, 'spelkortet först, sedan rubriken Plugga själv och pluggkortet');
  assert.match(start, /<a class="lageskort plugg" href="\.\/plugg\.html">/);
  assert.match(start, /Sällskapsspel för 2–8/);
  assert.match(css, /\.lageskort\.spel\{background:var\(--sol\)/);
  assert.match(css, /\.lageskort\.plugg\{background:var\(--lila\)/);
  assert.match(css, /\.lageskort\{[^}]*border:var\(--linje\)[^}]*box-shadow:4px 4px 0/);
  assert.match(css, /\.lageskort:active\{transform:translate/);
  // Spelkortet leder till spelarinställningen.
  assert.match(html, /\$\('lage-spel'\)\.addEventListener\('click'[\s\S]{0,200}spelare-rubrik/);
});

test('R6: spelarraderna är vita kort i fyrfärgsrytm', () => {
  assert.match(html, /li\.className = 'spelare'/);
  for (const [n, farg] of [[1, 'sol'], [2, 'mint'], [3, 'lila'], [4, 'korall']]) {
    assert.match(css, new RegExp(`li\\.spelare:nth-child\\(4n\\+${n}\\)\\{border-left-color:var\\(--${farg}\\)\\}`));
  }
  assert.match(css, /#namnlista li\.spelare\{background:var\(--kort\)/);
  assert.match(start, /id="laggTill" class="knapp knapp-spoke"/);
});

test('R6: svårigheten är en radiogrupp med Lätt, Medel och Svår', () => {
  const grupper = [...html.matchAll(/<div class="nivaval" role="radiogroup">([\s\S]*?)<\/div>/g)];
  assert.strictEqual(grupper.length, 1);
  const radio = [...grupper[0][1].matchAll(/<button type="button" role="radio" aria-checked="false"[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.deepStrictEqual(radio, ['Lätt', 'Medel', 'Svår']);
  assert.doesNotMatch(start, /<select/);
  assert.doesNotMatch(html, /createElement\('select'\)/);
  // Klick och piltangenter sätter aria-checked och samma värde som rullistan gav.
  assert.match(html, /setAttribute\('aria-checked'/);
  assert.match(html, /ArrowRight/);
  assert.match(html, /grupp: sel \? sel\.dataset\.varde : 'Medel'/);
});

test('R6: index.html har inga egna body-, h1-, main- eller footerregler; design.css äger dem', () => {
  for (const sel of ['body', 'h1', 'main', 'footer', '#laddfel', '\\*']) {
    assert.doesNotMatch(stil, new RegExp(`(^|[\\n}])${sel}\\s*\\{`), `${sel} ska inte ha egen regel i index.html`);
    assert.match(css, new RegExp(`(^|[\\n}])${sel}\\{`), `design.css ska ha ${sel}`);
  }
  assert.ok(!stil.includes('body {') && !stil.includes('h1 {'));
});
