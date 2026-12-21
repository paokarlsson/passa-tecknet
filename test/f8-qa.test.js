// F8: tre prickar och feedback i QA-arket (motor/qa.html). Sidan kräver WebGL och kan inte köras
// i Node, så kopplingen kontrolleras i texten och sparandet via app/feedback.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../app/feedback.js');

const NU = Date.UTC(2026, 11, 21, 9, 0, 0);
const html = fs.readFileSync(path.join(__dirname, '..', 'motor', 'qa.html'), 'utf8');

function fejkLagring() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), data };
}

test('F8 QA: qa.html laddar app/feedback.js före sidans modul', () => {
  const i = html.indexOf('<script src="../app/feedback.js"></script>');
  assert.ok(i >= 0, 'feedback.js laddas inte');
  assert.ok(i < html.indexOf('<script type="module">'));
});

test('F8 QA: tre-prickarknappen har ett tillgängligt namn per tecken och ikonen är dold för skärmläsare', () => {
  assert.match(html, /createElement\('button'\)/);
  assert.match(html, /setAttribute\('aria-label', 'Tecknet ser fel ut: ' \+ id\)/);
  assert.match(html, /<circle[^>]*\/><circle[^>]*\/><circle/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /window\.qaFeedbackKnapp\(arkId, TeckenRecept\[arkId\]\)/);
});

test('F8 QA: formuläret har kryssrutor ur Feedback.KATEGORIER, vinkel, fart, kommentar och Dela feedback', () => {
  assert.match(html, /FB\.KATEGORIER\.map/);
  assert.match(html, /name="fel"/);
  assert.match(html, /id="feedback-vinkel"/);
  assert.match(html, /id="feedback-fart"/);
  assert.match(html, /id="feedback-kommentar"/);
  assert.match(html, /Dela feedback/);
  assert.match(html, /FB\.delaFil\(lista, navigator/);
  assert.match(html, /FB\.sparaQaFeedback\(localStorage/);
});

test('F8 QA: reservDela anropas efter delaFil och statusraden säger kopierad eller nedladdad', () => {
  const i = html.indexOf('FB.delaFil(');
  const j = html.indexOf('FB.reservDela(svar, navigator');
  assert.ok(i >= 0 && j > i, 'reservDela ska anropas efter delaFil');
  assert.match(html, /satt === 'kopierad' \? 'Texten är kopierad\.'/);
  assert.match(html, /'Filen ' \+ svar\.filnamn \+ ' laddades ner \(' \+ lista\.length \+ ' poster\)\.'/);
  // Nedladdningen sker bara via återanropet till reservDela, inte direkt efter delaFil.
  assert.ok(html.indexOf('a.download = filnamn') > j);
});

test('F8 QA: utan delning kopieras texten, och utan urklipp blir det nedladdning', async () => {
  const lista = [{ tecken: 'tack' }];
  const svar = await F.delaFil(lista, {}, NU);
  assert.equal(svar.satt, 'reserv');
  const kopierat = [];
  const laddat = [];
  const ladda = (n, t) => laddat.push([n, t]);
  const kopia = await F.reservDela(svar, { clipboard: { writeText: async (t) => kopierat.push(t) } }, ladda);
  assert.equal(kopia, 'kopierad');
  assert.deepEqual(kopierat, [svar.text]);
  assert.deepEqual(laddat, []);
  const ner = await F.reservDela(svar, {}, ladda);
  assert.equal(ner, 'nedladdad');
  assert.deepEqual(laddat, [[svar.filnamn, svar.text]]);
});

test('F8 QA: en feedback från QA-arket sparas med tecken-id, receptets hash, vinkel och fart', () => {
  const recept = { ord: 'tack', steg: [{ hand: 'flat' }] };
  const lagring = fejkLagring();
  // Värdena kommer som text ur select-elementen.
  const { post, lista } = F.sparaQaFeedback(lagring, {
    id: 'tack', recept, kategorier: ['rorelse', 'handform'], kommentar: 'Handen vänds fel', vinkel: '90', fart: '0.75',
  }, NU);
  assert.equal(post.tecken, 'tack');
  assert.equal(post.receptHash, F.receptHash(recept));
  assert.match(post.receptHash, /^[0-9a-f]{8}$/);
  assert.equal(post.vinkel, 90);
  assert.equal(post.fart, 0.75);
  assert.deepEqual(post.kategorier, ['handform', 'rorelse']);
  assert.equal(post.kommentar, 'Handen vänds fel');
  assert.equal(post.tid, new Date(NU).toISOString());
  assert.equal(lista.length, 1);
  assert.deepEqual(F.lasLista(lagring), [post]);
});

test('F8 QA: vinkel 0 bevaras och receptets version används om den finns', () => {
  const lagring = fejkLagring();
  const { post } = F.sparaQaFeedback(lagring, { id: 'hej', recept: { ord: 'hej', version: 3 }, vinkel: '0', fart: '1' }, NU);
  assert.equal(post.vinkel, 0);
  assert.equal(post.fart, 1);
  assert.equal(post.appversion, '3');
  assert.ok(post.receptHash);
});

test('F8 QA: utan tecken-id sparas ingenting, och Dela feedback delar listan', async () => {
  const lagring = fejkLagring();
  assert.throws(() => F.sparaQaFeedback(lagring, { kategorier: ['annat'] }, NU), TypeError);
  assert.deepEqual(F.lasLista(lagring), []);
  F.sparaQaFeedback(lagring, { id: 'vad', recept: { ord: 'vad' }, vinkel: 0, fart: 1 }, NU);
  const lista = F.lasLista(lagring);
  const svar = await F.delaFil(lista, {}, NU);
  assert.equal(svar.satt, 'reserv');
  assert.deepEqual(JSON.parse(svar.text), lista);
});
