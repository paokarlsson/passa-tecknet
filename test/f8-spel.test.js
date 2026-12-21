// F8: feedback i spelet (app/index.html). Sidan kräver WebGL och kan inte köras
// i Node, så sparandet kontrolleras via app/feedback.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../app/feedback.js');

const NU = Date.UTC(2026, 11, 21, 9, 0, 0);

function fejkLagring() {
  const data = new Map();
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), data };
}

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
