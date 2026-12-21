// F8: kärnan i feedbackmodulen (app/feedback.js), utan UI.
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../app/feedback.js');

const NU = Date.UTC(2026, 11, 20, 10, 30, 0);

function fejkLagring(start) {
  const data = new Map(start ? Object.entries(start) : []);
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    data,
  };
}

test('kategorierna är sju, frysta och har svenska etiketter', () => {
  assert.deepEqual(F.KATEGORIER, ['handform', 'lage', 'rorelse', 'riktning', 'mun-ansikte', 'fel-tecken', 'annat']);
  assert.ok(Object.isFrozen(F.KATEGORIER));
  assert.ok(Object.isFrozen(F.ETIKETTER));
  for (const k of F.KATEGORIER) assert.equal(typeof F.ETIKETTER[k], 'string');
  assert.equal(F.ETIKETTER.lage, 'Läge');
  assert.equal(F.ETIKETTER['mun-ansikte'], 'Mun eller ansikte');
});

test('receptHash är stabil när nycklarna kommer i annan ordning', () => {
  const a = { id: 'hjalp', handform: { h: 'flata', v: 'A' }, steg: [{ t: 0, lage: 'neutral' }] };
  const b = { steg: [{ lage: 'neutral', t: 0 }], handform: { v: 'A', h: 'flata' }, id: 'hjalp' };
  assert.equal(F.receptHash(a), F.receptHash(b));
  assert.match(F.receptHash(a), /^[0-9a-f]{8}$/);
  assert.notEqual(F.receptHash(a), F.receptHash({ ...a, id: 'inte' }));
  // Ordningen i listor betyder något.
  assert.notEqual(F.receptHash({ s: [1, 2] }), F.receptHash({ s: [2, 1] }));
});

test('skapaFeedback ger alla fält och tid som ISO', () => {
  const recept = { id: 'vad', steg: [] };
  const p = F.skapaFeedback(
    { tecken: 'vad', recept, appversion: '57', niva: 2, tecknare: 'standard', vinkel: 30, fart: 0.5, kategorier: ['rorelse', 'handform'], kommentar: 'Rörelsen går åt fel håll' },
    NU,
  );
  assert.deepEqual(p, {
    tecken: 'vad',
    receptHash: F.receptHash(recept),
    appversion: '57',
    niva: 2,
    tecknare: 'standard',
    vinkel: 30,
    fart: 0.5,
    kategorier: ['handform', 'rorelse'],
    kommentar: 'Rörelsen går åt fel håll',
    tid: '2026-12-20T10:30:00.000Z',
  });
});

test('skapaFeedback validerar tecken-id och kategorier', () => {
  assert.throws(() => F.skapaFeedback({}, NU), TypeError);
  assert.throws(() => F.skapaFeedback({ tecken: '  ' }, NU), TypeError);
  assert.throws(() => F.skapaFeedback(null, NU), TypeError);
  assert.throws(() => F.skapaFeedback({ tecken: 'vad', kategorier: ['ljud'] }, NU), /okänd felkategori/);
  assert.throws(() => F.skapaFeedback({ tecken: 'vad', kategorier: 'handform' }, NU), TypeError);
  assert.throws(() => F.skapaFeedback({ tecken: 'vad' }, NaN), TypeError);
});

test('skapaFeedback kortar kommentaren och fyller saknade fält med null', () => {
  const p = F.skapaFeedback({ tecken: 'inte', kommentar: 'x'.repeat(900), kategorier: ['annat', 'annat'] }, NU);
  assert.equal(p.kommentar.length, 500);
  assert.deepEqual(p.kategorier, ['annat']);
  assert.equal(p.receptHash, null);
  assert.equal(p.appversion, null);
  assert.equal(p.niva, null);
  assert.equal(p.vinkel, null);
  assert.equal(p.fart, null);
});

test('sparaFeedback och lasLista går via lagringen', () => {
  const lagring = fejkLagring();
  assert.deepEqual(F.lasLista(lagring), []);
  const p1 = F.skapaFeedback({ tecken: 'hjalp', kategorier: ['lage'] }, NU);
  const p2 = F.skapaFeedback({ tecken: 'vad', kategorier: ['fel-tecken'] }, NU + 1000);
  F.sparaFeedback(lagring, p1);
  const lista = F.sparaFeedback(lagring, p2);
  assert.equal(lista.length, 2);
  assert.ok(lagring.data.has('passa-tecknet-feedback'));
  assert.deepEqual(F.lasLista(lagring), [p1, p2]);
  assert.throws(() => F.sparaFeedback(lagring, {}), TypeError);
});

test('trasig JSON eller fel form i lagringen ger en tom lista', () => {
  assert.deepEqual(F.lasLista(fejkLagring({ 'passa-tecknet-feedback': '{trasig' })), []);
  assert.deepEqual(F.lasLista(fejkLagring({ 'passa-tecknet-feedback': '{"a":1}' })), []);
  assert.deepEqual(F.lasLista(null), []);
  const kastar = { getItem: () => { throw new Error('nej'); }, setItem: () => {} };
  assert.deepEqual(F.lasLista(kastar), []);
  // Sparning efter trasig data börjar om med en ny lista.
  const lagring = fejkLagring({ 'passa-tecknet-feedback': 'inte json' });
  const p = F.skapaFeedback({ tecken: 'teckensprak' }, NU);
  assert.deepEqual(F.sparaFeedback(lagring, p), [p]);
});

test('delaFil delar en fil via navigator.share när det går', async () => {
  const delat = [];
  const nav = {
    canShare: (d) => Array.isArray(d.files) && d.files.length === 1,
    share: async (d) => { delat.push(d); },
  };
  const lista = [F.skapaFeedback({ tecken: 'vad', kategorier: ['riktning'] }, NU)];
  const svar = await F.delaFil(lista, nav, NU);
  assert.equal(svar.satt, 'delad');
  assert.equal(svar.filnamn, 'feedback-2026-12-20.json');
  assert.equal(delat.length, 1);
  const fil = delat[0].files[0];
  assert.equal(fil.name, 'feedback-2026-12-20.json');
  assert.deepEqual(JSON.parse(await fil.text()), lista);
});

test('delaFil ger reserven med JSON-texten utan delning', async () => {
  const lista = [F.skapaFeedback({ tecken: 'hjalp' }, NU)];
  const utan = await F.delaFil(lista, {}, NU);
  assert.equal(utan.satt, 'reserv');
  assert.equal(utan.filnamn, 'feedback-2026-12-20.json');
  assert.deepEqual(JSON.parse(utan.text), lista);

  const kanInte = await F.delaFil(lista, { canShare: () => false, share: async () => { throw new Error('ska inte anropas'); } }, NU);
  assert.equal(kanInte.satt, 'reserv');

  const felar = await F.delaFil(lista, { canShare: () => true, share: async () => { throw new Error('trasig'); } }, NU);
  assert.equal(felar.satt, 'reserv');

  const avbruten = await F.delaFil(lista, { canShare: () => true, share: async () => { const e = new Error('av'); e.name = 'AbortError'; throw e; } }, NU);
  assert.equal(avbruten.satt, 'avbruten');

  assert.equal((await F.delaFil(lista, undefined, NU)).satt, 'reserv');
});

test('reservDela kopierar texten när urklipp finns', async () => {
  const kopierat = [];
  const nav = { clipboard: { writeText: async (t) => { kopierat.push(t); } } };
  const svar = { satt: 'reserv', filnamn: 'feedback-2026-12-20.json', text: '[1]' };
  const laddat = [];
  const satt = await F.reservDela(svar, nav, (n, t) => laddat.push([n, t]));
  assert.equal(satt, 'kopierad');
  assert.deepEqual(kopierat, ['[1]']);
  assert.deepEqual(laddat, []);
});

test('reservDela laddar ner när kopiering saknas eller misslyckas', async () => {
  const svar = { satt: 'reserv', filnamn: 'feedback-2026-12-20.json', text: '[2]' };
  for (const nav of [{}, undefined, { clipboard: {} }, { clipboard: { writeText: async () => { throw new Error('nekad'); } } }]) {
    const laddat = [];
    const satt = await F.reservDela(svar, nav, (n, t) => laddat.push([n, t]));
    assert.equal(satt, 'nedladdad');
    assert.deepEqual(laddat, [['feedback-2026-12-20.json', '[2]']]);
  }
});

test('F8: plugg.html och index.html använder reservDela efter delaFil', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const fil of ['plugg.html', 'index.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'app', fil), 'utf8');
    assert.ok(html.indexOf('FB.delaFil') !== -1 && html.indexOf('FB.reservDela') > html.indexOf('FB.delaFil'), fil);
    assert.ok(html.includes('Texten är kopierad.'), fil);
  }
});

test('modulen sätter globalThis.Feedback', () => {
  assert.equal(globalThis.Feedback, F);
});

// F8: kopplingen i Pluggkort (app/plugg.js + app/plugg.html).
test('F8: Pluggkort sparar en post med rätt tecken-id, receptets hash och nivå i lagringen', () => {
  const P = require('../app/plugg.js');
  const recept = { ord: 'tack', lex: 1, steg: [{ hand: 'flat' }] };
  const omfang = { kategorier: [], nivaer: [{ niva: 1, tecken: 20, kategorier: ['raddning'] }], raddningspaket: ['tack'] };
  const indata = P.feedbackIndata({ id: 'tack', recept, omfang, kategorier: ['handform', 'rorelse'], kommentar: 'Handen ser konstig ut', tecknare: 'Alva' });
  const lagring = fejkLagring();
  const { post, lista } = P.sparaTeckenFeedback(F, lagring, indata, NU);
  assert.equal(post.tecken, 'tack');
  assert.equal(post.receptHash, F.receptHash(recept));
  assert.deepEqual(post.kategorier, ['handform', 'rorelse']);
  assert.equal(post.kommentar, 'Handen ser konstig ut');
  assert.equal(post.tecknare, 'Alva');
  assert.equal(post.tid, new Date(NU).toISOString());
  assert.ok(post.niva === null || Number.isFinite(post.niva));
  assert.equal(lista.length, 1);
  assert.deepEqual(F.lasLista(lagring), [post]);
  // En andra post läggs till, den första finns kvar.
  P.sparaTeckenFeedback(F, lagring, P.feedbackIndata({ id: 'hej', kategorier: ['annat'] }), NU + 1000);
  assert.deepEqual(F.lasLista(lagring).map((p) => p.tecken), ['tack', 'hej']);
});

test('F8: nivån hämtas ur omfang.json för ett tecken som finns där', () => {
  const P = require('../app/plugg.js');
  const S = require('../app/spel.js');
  const omfang = require('../data/omfang.json');
  const recept = require('../data/tecken.json');
  const id = Object.keys(recept).find((k) => S.nivaForTecken(omfang, k));
  assert.ok(id, 'inget tecken med nivå');
  const post = F.skapaFeedback(P.feedbackIndata({ id, recept: recept[id], omfang, kategorier: [] }), NU);
  assert.equal(post.niva, S.nivaForTecken(omfang, id).niva);
  assert.equal(post.receptHash, F.receptHash(recept[id]));
});

test('F8: Pluggkort sparar inget utan tecken-id', () => {
  const P = require('../app/plugg.js');
  const lagring = fejkLagring();
  assert.throws(() => P.sparaTeckenFeedback(F, lagring, P.feedbackIndata({ kategorier: ['annat'] }), NU), TypeError);
  assert.deepEqual(F.lasLista(lagring), []);
});

test('F8: kryssrutorna i plugg.html är exakt feedbackmodulens kategorier', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'plugg.html'), 'utf8');
  const dialog = html.slice(html.indexOf('<dialog id="feedbackDialog"'), html.indexOf('</dialog>'));
  const varden = [...dialog.matchAll(/<input type="checkbox" name="fel" value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(varden, [...F.KATEGORIER]);
});

// Testaren, sprint 58: feedbacken gäller tecknet i figuren och avslöjar inte facit.
test('F8: feedbackMal gäller tecknet som visas i figuren, inte alltid kortets tecken', () => {
  const P = require('../app/plugg.js');
  // Ingen figur (ord-tecken före val, utan WebGL): ingen feedback.
  assert.equal(P.feedbackMal({ visat: null, aktuellt: 'hej', ord: 'hej', ordSynligt: true }), null);
  // Ord-tecken: spelaren tittar på felsvaret 'tack' -> posten gäller 'tack', ordet avslöjas inte.
  const fel = P.feedbackMal({ visat: 'tack', aktuellt: 'hej', ord: 'hej', ordSynligt: true, valjer: true });
  assert.equal(fel.id, 'tack');
  assert.doesNotMatch(fel.rubrik, /tack|hej/);
  // Ord-tecken med rätt alternativ i figuren: rubriken får inte avslöja att det är rätt.
  const ratt = P.feedbackMal({ visat: 'hej', aktuellt: 'hej', ord: 'hej', ordSynligt: true, valjer: true });
  assert.equal(ratt.id, 'hej');
  assert.doesNotMatch(ratt.rubrik, /hej/);
  // Tecken-ord före Visa ordet: ordet är dolt och ska inte stå i rubriken.
  const dolt = P.feedbackMal({ visat: 'hej', aktuellt: 'hej', ord: 'hej', ordSynligt: false });
  assert.doesNotMatch(dolt.rubrik, /hej/);
  // Efter svaret i tecken-ord, eller i ord-tecken: ordet syns redan och står i rubriken.
  assert.deepEqual(P.feedbackMal({ visat: 'hej', aktuellt: 'hej', ord: 'hej', ordSynligt: true }),
    { id: 'hej', rubrik: 'Tecken: hej' });
});

test('F8: plugg.html döljer prickarna när figuren inte visar något tecken och använder feedbackMal', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'plugg.html'), 'utf8');
  assert.match(html, /<button[^>]*id="prickar"[^>]*\bhidden\b/, 'prickarna är dolda tills ett tecken visas');
  assert.match(html, /\$\('prickar'\)\.hidden = !\(scen && id\)/);
  assert.match(html, /P\.feedbackMal\(\{\s*visat: visatTecken/);
});
