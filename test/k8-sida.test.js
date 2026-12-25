// K8 (sprint 80, tredje delen): sidan Möt tecknarna (app/personer.html) presenterar de tio
// återkommande personerna ur motor/personer.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');

/** Personerna ur motor/personer.js. */
const personer = () => require('../motor/personer.js');

test('K8-sida: personer.js exporterar alla tio med namn, ålder, gillar och presentation', () => {
  const P = personer();
  assert.strictEqual(P.NAMN.length, 10);
  for (const namn of P.NAMN) {
    const p = P.person(namn);
    assert.strictEqual(p.namn, namn);
    assert.ok(Number.isInteger(p.alder) && p.alder > 0, namn + ': ålder');
    assert.ok(p.gillar && p.presentation, namn + ': gillar och presentation');
    assert.ok(P.personISituation(namn, 'standard').bakgrund.farg, namn + ': standardsituationens bakgrund');
  }
});

