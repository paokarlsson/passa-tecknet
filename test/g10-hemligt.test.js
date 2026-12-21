// G10: logiken för läget Hemligt uppdrag.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const H = require('../app/hemligt.js');

function draAlla(t, n) {
  const dragna = [];
  for (let i = 0; i < n; i++) {
    t = H.draUppdrag(t);
    dragna.push(t.uppdrag);
    t = H.lyckat(t);
  }
  return { t, dragna };
}

test('modulen exporterar starta, dra, lyckat, avslöjat och ställning', () => {
  for (const f of ['skapa', 'draUppdrag', 'lyckat', 'avslojat', 'stallning', 'agent', 'kvarAttDra']) {
    assert.equal(typeof H[f], 'function', f);
  }
});

test('minst 20 korta och unika uppdrag', () => {
  assert.ok(H.UPPDRAG.length >= 20);
  assert.equal(new Set(H.UPPDRAG).size, H.UPPDRAG.length);
  for (const u of H.UPPDRAG) assert.ok(u.length > 0 && u.length <= 60, u);
});

test('samma frö ger samma ordning, annat frö annan ordning', () => {
  const n = H.UPPDRAG.length;
  const a = draAlla(H.skapa(['A', 'B'], { fro: 42 }), n).dragna;
  const b = draAlla(H.skapa(['A', 'B'], { fro: 42 }), n).dragna;
  const c = draAlla(H.skapa(['A', 'B'], { fro: 7 }), n).dragna;
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('inget uppdrag upprepas förrän alla dragits, sedan ny omgång', () => {
  const n = H.UPPDRAG.length;
  let { t, dragna } = draAlla(H.skapa(['A', 'B', 'C'], { fro: 1 }), n);
  assert.equal(new Set(dragna).size, n);
  assert.deepEqual([...dragna].sort(), [...H.UPPDRAG].sort());
  assert.equal(H.kvarAttDra(t), 0);
  const andra = draAlla(t, n);
  assert.equal(andra.t.omgang, 2);
  assert.equal(new Set(andra.dragna).size, n);
});

test('slut på uppdrag utan omstart ger slut och inget uppdrag', () => {
  let t = H.skapa(['A', 'B'], { fro: 3, uppdrag: ['x', 'y'], omstart: false });
  t = draAlla(t, 2).t;
  const u = H.draUppdrag(t);
  assert.equal(u.slut, true);
  assert.equal(u.uppdrag, null);
  assert.equal(u.fas, 'dra');
  assert.throws(() => H.lyckat(u));
});

test('en spelare: lyckat ger poäng, avslöjat går inte, turen stannar', () => {
  let t = H.skapa(['Ensam'], { fro: 5 });
  t = H.draUppdrag(t);
  assert.equal(H.agent(t), 'Ensam');
  assert.throws(() => H.avslojat(t, 'Ensam'));
  t = H.lyckat(t);
  assert.equal(t.poang.Ensam, 1);
  assert.equal(H.agent(t), 'Ensam');
});

test('avslöjat ger poäng till den som avslöjade, inte agenten', () => {
  let t = H.skapa(['A', 'B', 'C'], { fro: 9 });
  t = H.draUppdrag(t);
  assert.equal(H.agent(t), 'A');
  t = H.avslojat(t, 'C');
  assert.deepEqual(t.poang, { A: 0, B: 0, C: 1 });
  assert.equal(H.agent(t), 'B');
  t = H.draUppdrag(t);
  t = H.lyckat(t);
  assert.deepEqual(t.poang, { A: 0, B: 1, C: 1 });
  assert.equal(H.agent(t), 'C');
  assert.deepEqual(H.stallning(t), [{ namn: 'B', poang: 1 }, { namn: 'C', poang: 1 }, { namn: 'A', poang: 0 }]);
  assert.throws(() => H.avslojat(H.draUppdrag(t), 'Okänd'));
});

test('turordningen går runt och tillståndet ändras inte', () => {
  const t0 = H.skapa(['A', 'B'], { fro: 2 });
  const fore = JSON.stringify(t0);
  const t1 = H.draUppdrag(t0);
  assert.equal(JSON.stringify(t0), fore);
  assert.throws(() => H.draUppdrag(t1));
  const t2 = H.lyckat(H.draUppdrag(H.lyckat(t1)));
  assert.equal(H.agent(t2), 'A');
});

test('ogiltig start kastar fel', () => {
  assert.throws(() => H.skapa([]));
  assert.throws(() => H.skapa(['A', 'A']));
  assert.throws(() => H.skapa(['A'], { uppdrag: [] }));
});
