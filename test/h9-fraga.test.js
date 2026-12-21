// H9: logiken för sorten Fråga eller inte? (app/fragaellerinte.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../app/fragaellerinte.js');
const Mening = require('../motor/mening.js');
const recept = require('../data/tecken.json');

// Slump som ger talen i tur och ordning.
const fast = (...tal) => { let i = 0; return () => tal[i++ % tal.length]; };
const ids = Object.keys(recept).filter((k) => !k.startsWith('_')).slice(0, 3);

test('väljer tecken med styrd slump och ger frågeansikte', () => {
  const r = F.skapa(ids, fast(0.99, 0.1));
  assert.equal(r.tecken, ids[ids.length - 1]);
  assert.equal(r.fraga, true);
  assert.deepEqual(r.ansikte, [{ lage: 'lyft', fran: 0, till: 0 }]);
  assert.deepEqual(r.mening.tecken, [r.tecken]);
  assert.equal(r.mening.ansikte, r.ansikte);
});

test('neutralt ansikte när slumpen säger inte fråga', () => {
  const r = F.skapa(ids, fast(0, 0.7));
  assert.equal(r.tecken, ids[0]);
  assert.equal(r.fraga, false);
  assert.deepEqual(r.ansikte, [{ lage: 'neutral', fran: 0, till: 0 }]);
});

test('ett enskilt tecken går att ange', () => {
  const r = F.skapa(ids[1], fast(0.2));
  assert.equal(r.tecken, ids[1]);
  assert.equal(r.fraga, true);
});

test('ansiktsspåret följer meningsformatet', () => {
  for (const s of [0.1, 0.9]) {
    const r = F.skapa(ids, fast(0.5, s));
    assert.deepEqual(Mening.valideraMening(r.mening, { recept }), []);
  }
});

test('rättning: ja är rätt vid frågeansikte, nej vid neutralt', () => {
  const fraga = F.skapa(ids, fast(0, 0.1));
  const neutral = F.skapa(ids, fast(0, 0.9));
  assert.equal(F.ratta(fraga, 'ja'), true);
  assert.equal(F.ratta(fraga, 'nej'), false);
  assert.equal(F.ratta(fraga, true), true);
  assert.equal(F.ratta(neutral, 'nej'), true);
  assert.equal(F.ratta(neutral, 'Ja'), false);
  assert.equal(F.ratta(neutral, false), true);
  assert.throws(() => F.ratta(fraga, 'kanske'));
});

test('tom lista ger fel', () => {
  assert.throws(() => F.skapa([], fast(0)));
});
