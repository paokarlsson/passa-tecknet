// H12: logiken för sorten Svara i tecken (app/svaraitecken.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/svaraitecken.js');
const data = require('../data/meningar.json');

const fast = (...tal) => { let i = 0; return () => tal[i++ % tal.length]; };

test('exporterar ny runda, domarens beslut och poäng', () => {
  for (const f of ['fragor', 'nyttSpel', 'nyRunda', 'doma', 'poang']) assert.equal(typeof S[f], 'function', f);
});

test('väljer bara ja/nej-frågor ur meningar.json', () => {
  const lista = S.fragor(data);
  assert.ok(lista.length >= 2);
  for (const m of lista) {
    assert.ok(m.svenska.endsWith('?'), m.id);
    assert.ok(m.ansikte.some((a) => a.lage === 'lyft'), m.id);
  }
  const ids = lista.map((m) => m.id);
  assert.ok(ids.includes('du-trott'));
  assert.ok(!ids.includes('vad-namn-du'));
  assert.ok(!ids.includes('jag-dricka-inte-kaffe'));
});

test('turordning: svarare och domare roterar, domaren svarar näst', () => {
  const lista = S.fragor(data);
  let spel = S.nyttSpel(['Ada', 'Bo', 'Cy']);
  const sett = [];
  for (let i = 0; i < 4; i++) {
    const r = S.nyRunda(spel, lista, fast(0));
    sett.push([r.runda.nummer, r.runda.svarare, r.runda.domare]);
    spel = S.doma(r.spel, r.runda, { svar: 'ja', stammer: true }).spel;
  }
  assert.deepEqual(sett, [[1, 'Ada', 'Bo'], [2, 'Bo', 'Cy'], [3, 'Cy', 'Ada'], [4, 'Ada', 'Bo']]);
  assert.throws(() => S.nyttSpel(['Ensam']));
});

test('poäng: svararen när det stämde, domaren när den läste rätt', () => {
  const lista = S.fragor(data);
  let spel = S.nyttSpel(['Ada', 'Bo']);
  let r = S.nyRunda(spel, lista, fast(0));
  let d = S.doma(r.spel, r.runda, { svar: 'nick', stammer: true, avsett: 'ja' });
  assert.deepEqual(d.resultat, { svar: true, stammer: true, lasteRatt: true, svarare: 'Ada', domare: 'Bo' });
  assert.deepEqual(d.spel.poang, { Ada: 1, Bo: 1 });
  r = S.nyRunda(d.spel, lista, fast(0));
  d = S.doma(r.spel, r.runda, { svar: 'nej', stammer: false, avsett: 'ja' });
  assert.equal(d.resultat.lasteRatt, false);
  assert.deepEqual(d.spel.poang, { Ada: 1, Bo: 1 });
  r = S.nyRunda(d.spel, lista, fast(0));
  d = S.doma(r.spel, r.runda, { svar: 'skaka', stammer: true });
  assert.equal(d.resultat.lasteRatt, null);
  assert.deepEqual(d.spel.poang, { Ada: 2, Bo: 1 });
  assert.deepEqual(S.poang(d.spel), [{ namn: 'Ada', poang: 2 }, { namn: 'Bo', poang: 1 }]);
  assert.deepEqual(spel.poang, { Ada: 0, Bo: 0 }, 'indata ändras inte');
  assert.throws(() => S.doma(d.spel, r.runda, { svar: 'kanske', stammer: true }));
  assert.throws(() => S.doma(d.spel, r.runda, { svar: 'ja' }));
});

test('samma fråga kommer inte två gånger i rad', () => {
  const lista = S.fragor(data);
  let spel = S.nyttSpel(['Ada', 'Bo']);
  let forra = null;
  const slump = fast(0, 0.99, 0.5, 0, 0, 0.3);
  for (let i = 0; i < 50; i++) {
    const r = S.nyRunda(spel, lista, slump);
    assert.notEqual(r.runda.fraga.id, forra);
    forra = r.runda.fraga.id;
    spel = S.doma(r.spel, r.runda, { svar: 'ja', stammer: true }).spel;
  }
  // Med två frågor och slump som alltid väljer första måste de växla.
  const tva = lista.slice(0, 2);
  spel = S.nyttSpel(['Ada', 'Bo']);
  const ids = [];
  for (let i = 0; i < 4; i++) {
    const r = S.nyRunda(spel, tva, fast(0));
    ids.push(r.runda.fraga.id);
    spel = r.spel;
  }
  assert.deepEqual(ids, [tva[0].id, tva[1].id, tva[0].id, tva[1].id]);
});
