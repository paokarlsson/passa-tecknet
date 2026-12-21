// N1: andel rätt per tecken och de svåraste tecknen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../app/statistik.js');

function minneslagring() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
}
const TECKEN = { hej: { ord: 'hej' }, tack: { ord: 'tack' }, bil: { ord: 'bil' }, äta: { ord: 'äta' } };

function serie(l, id, ratt, fel) {
  for (let i = 0; i < ratt; i++) S.registrera(l, id, true);
  for (let i = 0; i < fel; i++) S.registrera(l, id, false);
}

test('exporterar registrera, las, svarast och delningstext', () => {
  for (const f of ['registrera', 'las', 'svarast', 'delningstext']) assert.equal(typeof S[f], 'function');
});

test('tom lagring och ingen lagring ger tom statistik', () => {
  assert.deepEqual(S.las(minneslagring()), {});
  assert.deepEqual(S.las(null), {});
  assert.deepEqual(S.svarast(S.las(minneslagring()), TECKEN, 5), []);
  assert.equal(S.delningstext([], TECKEN), '');
});

test('trasig JSON och felaktiga poster ger tom statistik', () => {
  const l = minneslagring();
  l.setItem(S.NYCKEL, '{inte json');
  assert.deepEqual(S.las(l), {});
  l.setItem(S.NYCKEL, JSON.stringify({ hej: { ratt: 5, totalt: 2 }, tack: 'x', bil: { ratt: 1, totalt: 2 } }));
  assert.deepEqual(S.las(l), { bil: { ratt: 1, totalt: 2 } });
  // registrera fortsätter fungera efter trasig data
  l.setItem(S.NYCKEL, '[[[');
  assert.deepEqual(S.registrera(l, 'hej', true), { ratt: 1, totalt: 1 });
});

test('lagring som kastar fel tål registrera och las', () => {
  const trasig = { getItem() { throw new Error('nej'); }, setItem() { throw new Error('nej'); } };
  assert.deepEqual(S.las(trasig), {});
  assert.deepEqual(S.registrera(trasig, 'hej', false), { ratt: 0, totalt: 1 });
});

test('registrera räknar rätt och totalt', () => {
  const l = minneslagring();
  serie(l, 'hej', 2, 1);
  S.registrera(l, 'tack', false);
  assert.deepEqual(S.las(l), { hej: { ratt: 2, totalt: 3 }, tack: { ratt: 0, totalt: 1 } });
});

test('svarast kräver minst 3 försök', () => {
  const l = minneslagring();
  serie(l, 'hej', 0, 2);
  serie(l, 'tack', 2, 1);
  const lista = S.svarast(S.las(l), TECKEN, 10);
  assert.deepEqual(lista.map((r) => r.id), ['tack']);
  S.registrera(l, 'hej', false);
  assert.deepEqual(S.svarast(S.las(l), TECKEN, 10).map((r) => r.id), ['hej', 'tack']);
});

test('svarast sorterar på lägst andel rätt och begränsar till n', () => {
  const l = minneslagring();
  serie(l, 'hej', 3, 1);  // 75 %
  serie(l, 'tack', 1, 2); // 33 %
  serie(l, 'bil', 2, 2);  // 50 %
  serie(l, 'äta', 0, 3);  // 0 %
  const stat = S.las(l);
  assert.deepEqual(S.svarast(stat, TECKEN, 10).map((r) => r.id), ['äta', 'tack', 'bil', 'hej']);
  assert.deepEqual(S.svarast(stat, TECKEN, 2).map((r) => r.id), ['äta', 'tack']);
  const forsta = S.svarast(stat, TECKEN, 1)[0];
  assert.deepEqual(forsta, { id: 'äta', glosa: 'äta', ratt: 0, totalt: 3, andel: 0 });
});

test('delningstext ger glosa och procent som ren text', () => {
  const l = minneslagring();
  serie(l, 'tack', 1, 2);
  serie(l, 'hej', 3, 1);
  const lista = S.svarast(S.las(l), TECKEN, 5);
  assert.equal(S.delningstext(lista, TECKEN), 'tack: 33 %\nhej: 75 %');
  assert.equal(S.delningstext([{ id: 'okänd', ratt: 1, totalt: 2 }], TECKEN), 'okänd: 50 %');
});
