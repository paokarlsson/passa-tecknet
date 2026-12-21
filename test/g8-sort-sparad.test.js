'use strict';
// K-0119 (G8, B11): en sparad match med en rundsort ska inte raderas vid omladdning.
const { test } = require('node:test');
const assert = require('node:assert');
const S = require('../app/spel.js');

const recept = () => ({
  a: { ord: 'A', form: 'f1' }, b: { ord: 'B', form: 'f2' }, c: { ord: 'C', form: 'f3' },
  d: { ord: 'D', form: 'f4' }, e: { ord: 'E', form: 'f5' },
});

function spelMedFraga(tecken, alternativ) {
  const r = recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(7), rundor: 4, spelare: ['Ada', 'Bo'] });
  S.nastaFraga(spel);
  spel.spelare[0].poang = 30;
  spel.spelare[0].svit = 2;
  spel.spelare[1].poang = 10;
  spel.poang = 40;
  spel.fraga.tecken = tecken;
  spel.fraga.alternativ = alternativ;
  return { spel, ctx: { recept: r, slump: S.skapaSlump(1) } };
}

function kontrolleraBehallen(spel, ctx) {
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  const laddat = S.laddaSpel(data, ctx);
  assert.ok(laddat, 'matchen får inte förkastas');
  assert.strictEqual(laddat.fraga, null);
  assert.deepStrictEqual(laddat.spelare.map((s) => [s.namn, s.poang, s.svit]), [['Ada', 30, 2], ['Bo', 10, 0]]);
  assert.strictEqual(laddat.poang, 40);
  assert.strictEqual(laddat.tur, spel.tur);
  // Fortsätt drar en ny fråga när ingen är öppen.
  const ny = S.nastaFraga(laddat);
  assert.ok(ny && recept()[ny.tecken]);
}

test('K-0119: Bokstavera (tecken är ordet ALMA) behåller matchen och släpper frågan', () => {
  const { spel, ctx } = spelMedFraga('ALMA', ['ALMA', 'ALVA', 'ELMA']);
  kontrolleraBehallen(spel, ctx);
});

test('K-0119: påhittat id (pussla-ratt) behåller matchen och släpper frågan', () => {
  const { spel, ctx } = spelMedFraga('pussla-ratt', ['pussla-ratt', 'pussla-fel1', 'pussla-fel2']);
  kontrolleraBehallen(spel, ctx);
});

test('K-0119: ett vanligt tecken i frågan behålls som förut', () => {
  const r = recept();
  const spel = S.nyttSpel({ recept: r, slump: S.skapaSlump(7), rundor: 4, spelare: ['Ada', 'Bo'] });
  const f = S.nastaFraga(spel);
  const laddat = S.laddaSpel(JSON.parse(JSON.stringify(S.sparaSpel(spel, 0))), { recept: r });
  assert.strictEqual(laddat.fraga.tecken, f.tecken);
});

test('K-0119: trasiga spelardata, tur och bomb ger fortfarande null', () => {
  const { spel, ctx } = spelMedFraga('ALMA', ['ALMA', 'ALVA']);
  const data = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  const andrad = (fn) => { const d = JSON.parse(JSON.stringify(data)); fn(d); return d; };
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.spelare[0].poang = 'x'; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.spelare[0].namn = ''; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.spelare = []; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.tur = 9; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.fraga.spelare = 9; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.bomb = { stubin: -1, kvar: 3 }; }), ctx), null);
  assert.strictEqual(S.laddaSpel(andrad((d) => { d.version = 99; }), ctx), null);
});
