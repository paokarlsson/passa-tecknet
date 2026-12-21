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

// K-0115: formuläret ligger i en behållare med hidden och visas först efter tryck på Passa tecknet.
test('K-0115: spelarformuläret ligger i #spelinstallning med hidden, tillbakaknappen överst', () => {
  const m = /<div id="spelinstallning" hidden>([\s\S]*?)<\/div>\s*<\/div>\s*<div id="passa"/.exec(html);
  assert.ok(m, '#spelinstallning med hidden ska avsluta #start');
  const inne = m[1];
  assert.match(inne.trimStart(), /^<button id="tillbaka-start"[^>]*type="button">Tillbaka till startskärmen<\/button>/);
  for (const id of ['spelare-rubrik', 'namnlista', 'laggTill', 'niva-val', 'sort', 'doljUtkast', 'installningar', 'starta-fot', 'starta']) {
    assert.ok(inne.includes(`id="${id}"`), `#${id} ska ligga i behållaren`);
  }
  assert.match(inne, /<h2 id="spelare-rubrik" tabindex="-1">/);
  assert.match(inne, /class="ingress"/, 'ingressen döljs tillsammans med formuläret');
  // Korten ligger utanför behållaren och är inte dolda från början (Pausad match undantaget).
  const utanfor = start.slice(0, start.indexOf('<div id="spelinstallning"'));
  for (const id of ['lage-spel', 'om-lank', 'plugg-antal']) assert.ok(utanfor.includes(`id="${id}"`), `#${id} ska ligga utanför behållaren`);
  assert.match(utanfor, /<section id="fortsatt-kort"[^>]*hidden>/);
  assert.match(utanfor, /<div id="startkort">/);
  assert.doesNotMatch(utanfor, /id="startkort"[^>]*hidden/);
});

test('K-0115: Passa tecknet visar formuläret och flyttar fokus; Tillbaka döljer det och fokuserar Passa tecknet', () => {
  const till = /\$\('lage-spel'\)\.addEventListener\('click', \(\) => \{([\s\S]*?)\n  \}\);/.exec(html);
  assert.ok(till, 'lyssnare på #lage-spel saknas');
  assert.match(till[1], /\$\('spelinstallning'\)\.hidden = false/);
  assert.match(till[1], /\$\('startkort'\)\.hidden = true/);
  assert.match(till[1], /\$\('spelare-rubrik'\)\.focus\(\)/);
  const tillbaka = /\$\('tillbaka-start'\)\.addEventListener\('click', \(\) => \{([\s\S]*?)\n  \}\);/.exec(html);
  assert.ok(tillbaka, 'lyssnare på #tillbaka-start saknas');
  assert.match(tillbaka[1], /\$\('spelinstallning'\)\.hidden = true/);
  assert.match(tillbaka[1], /\$\('startkort'\)\.hidden = false/);
  assert.match(tillbaka[1], /\$\('lage-spel'\)\.focus\(\)/);
  // Nya spelare går tillbaka till korten.
  assert.match(html, /\$\('spelinstallning'\)\.hidden = true; \/\/ K-0115/);
});

test('R6: spelarraderna är vita kort i fyrfärgsrytm', () => {
  assert.match(html, /li\.className = 'spelare'/);
  for (const [n, farg] of [[1, 'sol'], [2, 'mint'], [3, 'lila'], [4, 'korall']]) {
    assert.match(css, new RegExp(`li\\.spelare:nth-child\\(4n\\+${n}\\)\\{border-left-color:var\\(--${farg}\\)\\}`));
  }
  assert.match(css, /#namnlista li\.spelare(,\.topplista li\.spelare)?\{background:var\(--kort\)/); // R7 (sprint 77): topplistans kort delar regeln
  assert.match(start, /id="laggTill" class="knapp knapp-spoke"/);
});

test('R6: svårigheten är en radiogrupp med Lätt, Medel och Svår', () => {
  const grupper = [...html.matchAll(/<div class="nivaval" role="radiogroup">([\s\S]*?)<\/div>/g)];
  assert.strictEqual(grupper.length, 1);
  const radio = [...grupper[0][1].matchAll(/<button type="button" role="radio" aria-checked="false"[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.deepStrictEqual(radio, ['Lätt', 'Medel', 'Svår']);
  // H4 (K-0004) kräver en rullista för sorten (test/h4-spel.test.js). Den undantas; nivån och
  // allt annat får ingen rullista. Lägesvalet är borttaget (K-0114).
  const tillatna = (start.match(/<select id="sort"/g) || []).length;
  assert.strictEqual((start.match(/<select/g) || []).length, tillatna);
  assert.ok(tillatna <= 1);
  assert.doesNotMatch(html, /<select id="lage"/);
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

// R6 del 2 (sprint 72): titeln, antal tecken på pluggkortet och sidfoten bara på startskärmen.
test('R6: titeln är exakt Passa tecknet, utan rest av Vad betyder tecknet?', () => {
  assert.strictEqual((/<title>([^<]*)<\/title>/.exec(html) || [])[1], 'Passa tecknet');
  assert.doesNotMatch(html, /Vad betyder tecknet\? – Passa tecknet/);
});

test('R6: pluggkortet har ett antal-element som fylls från tecken.json', () => {
  const plugg = start.slice(start.indexOf('lageskort plugg'), start.indexOf('</a>', start.indexOf('lageskort plugg')));
  assert.match(plugg, /<span class="lageantal" id="plugg-antal">… tecken att lära<\/span>/);
  // Sprint 73: räknas med samma urval som plugg.html (S.antalAttLara), och döljs om det blir 0.
  assert.match(html, /S\.antalAttLara\(recept, omfang, sparatPlugg\)[\s\S]{0,80}\$\('plugg-antal'\)/);
  assert.match(html, /localStorage\.getItem\(S\.PLUGGNYCKEL\)/);
  assert.match(html, /el\.textContent = antal \+ ' tecken att lära'/);
  assert.match(html, /else el\.hidden = true/);
  assert.match(stil, /\.lageantal\{grid-area:antal/);
});

test('R6: sidfoten döljs i spelets vyer och syns bara på startskärmen', () => {
  for (const vy of ['passa', 'spelvy', 'slut']) assert.match(stil, new RegExp(`body\\[data-skarm="${vy}"\\] \\.sidfot`));
  assert.doesNotMatch(stil, /body\[data-skarm="start"\] \.sidfot/);
  assert.match(html, /document\.body\.dataset\.skarm = vy/);
});

// R6 del 3 (sprint 73): passa-skärmen, rätt kommentar i spel.js och antalet med plugg.html:s urval.
test('R6: passa-skärmen har body[data-skarm], färgad bakgrund, stor bricka och Ge mobilen till', () => {
  assert.match(stil, /body\[data-skarm="passa"\]\{background:var\(--[a-z]+\)\}/);
  assert.match(stil, /body\[data-skarm="passa"\] #passa \.avatar\{width:9rem;height:9rem/);
  assert.match(html, /`Ge mobilen till \$\{nasta\}`/);
  assert.doesNotMatch(html, /Passa mobilen till/);
});

test('R6: spel.js säger inte längre Vad betyder tecknet?', () => {
  const spelkod = fs.readFileSync(path.join(APP, 'spel.js'), 'utf8');
  assert.doesNotMatch(spelkod, /Vad betyder tecknet\?/);
});

test('R6: antalAttLara räknar som plugg.html', () => {
  const S = require('../app/spel.js');
  const P = require('../app/plugg.js');
  const recept = { a: {}, b: {}, c: { kategori: 'egen' }, d: {} };
  const omfang = { kategorier: [{ id: 'mat', tecken: ['a', 'b'] }, { id: 'djur', tecken: ['b', 'x'] }] };
  assert.strictEqual(S.PLUGGNYCKEL, P.NYCKEL);
  // Första besöket: alla ämnen, alltså alla tecken.
  assert.strictEqual(S.antalAttLara(recept, omfang, null), 4);
  assert.strictEqual(S.antalAttLara(recept, omfang, null), P.teckenMedNiva(recept, omfang).length);
  // Sparat val: bara ikryssade ämnen. b hör till mat (första kategorin vinner), c till sitt eget fält, d till ovrigt.
  const valda = (v) => JSON.stringify({ valda: v, lador: [] });
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['mat'])), 2);
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['djur'])), 0);
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['egen', 'ovrigt'])), 2);
  // Samma tal som plugg.js ger för samma val.
  for (const v of [['mat'], ['egen'], ['ovrigt', 'mat']]) {
    const set = new Set(P.tolkaSparat(valda(v)).valda);
    assert.strictEqual(S.antalAttLara(recept, omfang, valda(v)), P.teckenMedNiva(recept, omfang).filter((t) => set.has(t.kategori)).length);
  }
  // Trasigt sparat val ger tomt val som i plugg.html; saknade recept ger 0.
  assert.strictEqual(S.antalAttLara(recept, omfang, '{trasig'), 0);
  assert.strictEqual(S.antalAttLara(null, omfang, null), 0);
  assert.strictEqual(S.antalAttLara(recept, null, null), 4);
});
