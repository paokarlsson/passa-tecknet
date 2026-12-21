// F8: tre prickar och feedback i spelet (app/index.html). Sidan kräver WebGL och kan inte köras
// i Node, så kopplingen kontrolleras i texten och sparandet via app/feedback.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../app/feedback.js');
const SW = require('../app/sw.js');

const NU = Date.UTC(2026, 11, 21, 9, 0, 0);
const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');

function fejkLagring() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), data };
}

test('F8 spel: index.html laddar app/feedback.js före sidans modul och sw.js cachar den', () => {
  const i = html.indexOf('<script src="./feedback.js"></script>');
  assert.ok(i >= 0, 'feedback.js laddas inte');
  assert.ok(i < html.indexOf('<script type="module">'));
  assert.ok(SW.FILER.includes('./feedback.js'));
});

test('F8 spel: tre-prickarknappen sitter i tecknarkortet och namnet avslöjar inte svaret', () => {
  const start = html.indexOf('<div id="tecknarkort"');
  const kort = html.slice(start, html.indexOf('<!-- H3: Udda fågeln visar', start));
  const knapp = kort.match(/<button[^>]*id="prickar"[^>]*>/);
  assert.ok(knapp, 'prickknappen saknas i #tecknarkort');
  assert.match(knapp[0], /aria-label="Mer"/);
  assert.match(knapp[0], /aria-controls="feedbackDialog"/);
  assert.match(knapp[0], /aria-haspopup="dialog"/);
  assert.doesNotMatch(knapp[0], /\$\{|recept|ord/);
  assert.match(html, /\$\('prickar'\)\.innerHTML = window\.Ikoner\.svg\('meny'\)/);
});

test('F8 spel: formuläret har kryssrutorna ur Feedback.KATEGORIER', () => {
  const dialog = html.slice(html.indexOf('<dialog id="feedbackDialog"'), html.indexOf('</dialog>'));
  const varden = [...dialog.matchAll(/<input type="checkbox" name="fel" value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(varden, [...F.KATEGORIER]);
  assert.match(dialog, /id="feedback-kommentar"/);
  assert.match(dialog, /Dela feedback/);
  assert.match(dialog, /aria-labelledby="feedback-rubrik"/);
  // Rubriken nämner inget ord eller tecken.
  assert.match(dialog, /<h2 id="feedback-rubrik">Tecknet ser fel ut<\/h2>/);
});

test('F8 spel: Escape och Stäng stänger formuläret och fokus går tillbaka till knappen', () => {
  assert.match(html, /e\.key === 'Escape'/);
  assert.match(html, /addEventListener\('cancel'/);
  const f = html.slice(html.indexOf('function stangFeedback()'));
  assert.match(f.slice(0, f.indexOf('}\n') + 2), /\$\('prickar'\)\.focus\(\)/);
  assert.match(html, /\$\('feedback-stang'\)\.addEventListener\('click', stangFeedback\)/);
});

test('F8 spel: spara skickar tecken-id, receptets hash/version, nivå, tecknare, vinkel och fart', () => {
  assert.match(html, /FB\.skapaFeedback\(\{/);
  for (const nyckel of ['tecken: id', 'recept: r', 'appversion', 'niva', 'tecknare:', 'vinkel', 'fart: fart \\* installningar\\.fart']) {
    assert.match(html, new RegExp(nyckel), nyckel);
  }
  assert.match(html, /FB\.sparaFeedback\(localStorage, post\)/);
  assert.match(html, /FB\.delaFil\(lista, navigator/);
});

test('F8 spel: en feedback från spelet sparas med tecken-id, nivå och tecknare', () => {
  const recept = { ord: 'tack', version: 2, steg: [{ hand: 'flat' }] };
  const lagring = fejkLagring();
  const post = F.skapaFeedback({
    tecken: 'tack', recept, appversion: recept.version, niva: 3, tecknare: 'Alva',
    vinkel: 0, fart: 0.75, kategorier: ['rorelse', 'handform'], kommentar: 'Handen vänds fel',
  }, NU);
  const lista = F.sparaFeedback(lagring, post);
  assert.equal(lista.length, 1);
  const sparad = F.lasLista(lagring)[0];
  assert.equal(sparad.tecken, 'tack');
  assert.equal(sparad.niva, 3);
  assert.equal(sparad.tecknare, 'Alva');
  assert.equal(sparad.vinkel, 0);
  assert.equal(sparad.fart, 0.75);
  assert.equal(sparad.appversion, '2');
  assert.equal(sparad.receptHash, F.receptHash(recept));
  assert.deepEqual(sparad.kategorier, ['handform', 'rorelse']);
});
