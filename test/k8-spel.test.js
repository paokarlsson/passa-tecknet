// K8 (sprint 81, fjärde delen): spelet Passa tecknet visar de tio återkommande personerna.
// Tecknaren väljs bland de tio vid varje fråga (aldrig samma två gånger i rad), kläderna är
// personens egna, bakgrunden följer frågans kategori, och personens namn står vid figuren.
const test = require('node:test');
const assert = require('node:assert');

/** Personerna ur motor/personer.js. */
const personer = () => require('../motor/personer.js');

test('K8: 20 val i rad växlar inom de tio och aldrig samma två gånger i rad', () => {
  const P = personer();
  for (let fro = 0; fro < 30; fro++) {
    let s = fro * 7919 + 3;
    const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    let forra = null;
    for (let i = 0; i < 20; i++) {
      const namn = P.nastaPerson(forra, slump);
      assert.ok(P.NAMN.includes(namn), namn + ' är en av de tio');
      assert.notStrictEqual(namn, forra, 'samma person två gånger i rad');
      forra = namn;
    }
  }
  // Med Math.random som i spelet.
  let forra = null;
  for (let i = 0; i < 20; i++) {
    const namn = P.nastaPerson(forra, Math.random);
    assert.ok(P.NAMN.includes(namn));
    assert.notStrictEqual(namn, forra);
    forra = namn;
  }
});

test('K8: situationen har en bakgrundsfärg för både känd och saknad kategori', () => {
  const P = personer();
  const kand = P.personISituation(P.NAMN[0], 'mat-fika');
  assert.match(kand.bakgrund.farg, /^#[0-9a-f]{6}$/i);
  assert.strictEqual(kand.id, P.NAMN[0]);
  assert.strictEqual(P.personISituation(P.NAMN[1], undefined).situation, 'standard');
  assert.match(P.personISituation(P.NAMN[1], undefined).bakgrund.farg, /^#[0-9a-f]{6}$/i);
});

