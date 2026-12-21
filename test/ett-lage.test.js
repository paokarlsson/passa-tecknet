'use strict';
// K-0114: spelet har bara läget Passa tecknet. Modultest.
const test = require('node:test');
const assert = require('node:assert');
const S = require('../app/spel.js');

const recept = () => ({
  a: { ord: 'A', form: 'f1' }, b: { ord: 'B', form: 'f2' }, c: { ord: 'C', form: 'f3' },
  d: { ord: 'D', form: 'f4' }, e: { ord: 'E', form: 'f5' },
});

test('K-0114: en sparad match med gammalt läge öppnas som Passa tecknet utan undantag', () => {
  const spel = S.nyttSpel({ recept: recept(), slump: S.skapaSlump(5), rundor: 4, spelare: ['Ada', 'Bo'], bomb: true });
  S.nastaFraga(spel);
  const ren = JSON.parse(JSON.stringify(S.sparaSpel(spel, 0)));
  assert.ok(!('lage' in ren), 'nya matcher sparar inget läge');
  for (const lage of ['hemligt', 'stafett', 'viskleken', 'okant', 42, null, { x: 1 }, ['passa']]) {
    const data = { ...ren, lage, hemligt: { fas: 'spelar' } };
    let laddat;
    assert.doesNotThrow(() => { laddat = S.laddaSpel(data, { recept: recept(), slump: S.skapaSlump(1) }); });
    assert.ok(laddat, `lage ${JSON.stringify(lage)} ska öppnas`);
    assert.deepStrictEqual(laddat.spelare.map((s) => s.namn), ['Ada', 'Bo']);
    assert.ok(laddat.fraga && laddat.fraga.tecken === spel.fraga.tecken, 'frågan är en vanlig Passa tecknet-fråga');
    assert.ok(!('lage' in laddat) && !('hemligt' in laddat), 'inget läge följer med in i spelet');
    assert.deepStrictEqual(S.sparaSpel(laddat, 0), ren, 'sparas om som en vanlig Passa tecknet-match');
  }
});
