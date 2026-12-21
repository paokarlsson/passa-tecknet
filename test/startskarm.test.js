// R6: antalet tecken på startskärmens pluggkort räknas med plugg.html:s urval.
const test = require('node:test');
const assert = require('node:assert');

test('R6: antalAttLara räknar som plugg.html', () => {
  const S = require('../app/spel.js');
  const P = require('../app/plugg.js');
  const recept = { a: {}, b: {}, c: { kategori: 'egen' }, d: {} };
  const omfang = { kategorier: [{ id: 'mat', tecken: ['a', 'b'] }, { id: 'djur', tecken: ['b', 'x'] }] };
  assert.strictEqual(S.PLUGGNYCKEL, P.NYCKEL);
  // Första besöket: alla ämnen, alltså alla tecken.
  assert.strictEqual(S.antalAttLara(recept, omfang, null), 4);
  assert.strictEqual(S.antalAttLara(recept, omfang, null), P.teckenMedNiva(recept, omfang).length);
  // Sparat val: bara ikryssade ämnen. b hör till mat (första kategorin vinner), c till sitt eget fält, d till ovrigt.
  const valda = (v) => JSON.stringify({ valda: v, lador: [] });
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['mat'])), 2);
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['djur'])), 0);
  assert.strictEqual(S.antalAttLara(recept, omfang, valda(['egen', 'ovrigt'])), 2);
  // Samma tal som plugg.js ger för samma val.
  for (const v of [['mat'], ['egen'], ['ovrigt', 'mat']]) {
    const set = new Set(P.tolkaSparat(valda(v)).valda);
    assert.strictEqual(S.antalAttLara(recept, omfang, valda(v)), P.teckenMedNiva(recept, omfang).filter((t) => set.has(t.kategori)).length);
  }
  // Trasigt sparat val ger tomt val som i plugg.html; saknade recept ger 0.
  assert.strictEqual(S.antalAttLara(recept, omfang, '{trasig'), 0);
  assert.strictEqual(S.antalAttLara(null, omfang, null), 0);
  assert.strictEqual(S.antalAttLara(recept, null, null), 4);
});
