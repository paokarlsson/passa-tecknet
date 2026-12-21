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

test('F8 spel: spara skickar nivå, vinkel och fart tillsammans med Feedback.spelIndata', () => {
  assert.match(html, /FB\.skapaFeedback\(Object\.assign\(\{\}, indata, \{/);
  for (const nyckel of ['niva', 'vinkel', 'fart: fart \\* installningar\\.fart']) {
    assert.match(html, new RegExp(nyckel), nyckel);
  }
  assert.match(html, /FB\.sparaFeedback\(localStorage, post\)/);
  assert.match(html, /FB\.delaFil\(lista, navigator/);
});

test('F8 spel: index.html använder spelIndata med ritasTecken och döljer #prickar när den ger null', () => {
  assert.match(html, /FB\.spelIndata\(\{ fraga: spel\.fraga, ritas: ritasTecken\(spel\.fraga\)/);
  assert.match(html, /tecknare: forraTecknare/);
  assert.match(html, /\$\('prickar'\)\.hidden = !window\.Feedback\.spelIndata\(\{ fraga: f, ritas: ritasTecken\(f\)/);
  assert.match(html, /fbIndata = spelIndataNu\(\);\s*if \(!fbIndata\) return;/);
  // Det gamla sättet (facit och tecknarens id rakt in) får inte finnas kvar.
  assert.doesNotMatch(html, /const id = spel\.fraga\.tecken;/);
  assert.doesNotMatch(html, /forraTecknare\.id \|\| forraTecknare\.namn/);
});

const RECEPT = { ord: 'tack', version: 2, steg: [{ hand: 'flat' }] };

test('F8 spelIndata: vanlig runda ger det ritade tecknet, receptet och version', () => {
  const d = F.spelIndata({ fraga: { tecken: 'tack', alternativ: ['tack', 'hej'] }, ritas: 'tack', recept: RECEPT, tecknare: { id: 'anna' } });
  assert.equal(d.tecken, 'tack');
  assert.equal(d.recept, RECEPT);
  assert.equal(d.appversion, 2);
  assert.equal(d.tecknare, 'anna');
  const post = F.skapaFeedback(d, NU);
  assert.equal(post.tecken, 'tack');
  assert.equal(post.receptHash, F.receptHash(RECEPT));
});

test('F8 spelIndata: i Udda fågeln sparas tecknet som visas, inte facit', () => {
  const fraga = { udda: true, tecken: 'hej', alternativ: ['tack', 'hej', 'ja', 'nej'] };
  const d = F.spelIndata({ fraga, ritas: 'ja', recept: RECEPT, tecknare: { id: 'anna' } });
  assert.equal(d.tecken, 'ja');
  assert.notEqual(d.tecken, fraga.tecken);
});

test('F8 spelIndata: meningsrundor och Bokstavera ger null', () => {
  const rundor = [
    { vadsager: { mening: 'm1' }, tecken: 'vadsager-ratt' },
    { pussla: { mening: 'm1' }, tecken: 'pussla-ratt' },
    { fragaellerinte: { mening: {} }, tecken: 'fraga-ja' },
    { svaraitecken: { mening: 'm1' }, tecken: 'svara-ja' },
    { bokstavera: { ord: 'ALMA' }, tecken: 'ALMA' },
  ];
  for (const fraga of rundor) {
    assert.equal(F.spelIndata({ fraga, ritas: fraga.tecken, recept: undefined, tecknare: { id: 'anna' } }), null, fraga.tecken);
  }
  assert.equal(F.spelIndata({}), null);
  assert.equal(F.spelIndata(), null);
});

test('F8 spelIndata: egen figur sparas som egen, utan spelarens namn', () => {
  const fraga = { tecken: 'tack', alternativ: ['tack', 'hej'] };
  for (const tecknare of [{ id: 'egen-Alva', spelare: 'Alva', egen: true }, 'egen-Alva']) {
    const d = F.spelIndata({ fraga, ritas: 'tack', recept: RECEPT, tecknare });
    assert.equal(d.tecknare, 'egen');
    const post = F.skapaFeedback(d, NU);
    assert.equal(post.tecknare, 'egen');
    assert.doesNotMatch(JSON.stringify(post), /Alva/);
  }
  // En spelare med egen figur men som just nu inte använder den (egen: false) får personens id.
  assert.equal(F.spelIndata({ fraga, ritas: 'tack', recept: RECEPT, tecknare: { id: 'maja', spelare: 'Alva', egen: false } }).tecknare, 'maja');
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
