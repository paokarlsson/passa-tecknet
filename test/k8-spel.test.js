// K8 (sprint 81, fjärde delen): spelet Passa tecknet visar de sex återkommande personerna.
// Tecknaren väljs bland de sex vid varje fråga (aldrig samma två gånger i rad), kläder och
// bakgrund följer frågans kategori, och personens namn står vid figuren.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(fs.readFileSync(path.join(rot, 'motor', f), 'utf8'), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

test('K8: 20 val i rad växlar inom de sex och aldrig samma två gånger i rad', () => {
  const P = personer();
  for (let fro = 0; fro < 30; fro++) {
    let s = fro * 7919 + 3;
    const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    let forra = null;
    for (let i = 0; i < 20; i++) {
      const namn = P.nastaInomSex(forra, slump);
      assert.ok(P.NAMN.includes(namn), namn + ' är en av de sex');
      assert.notStrictEqual(namn, forra, 'samma person två gånger i rad');
      forra = namn;
    }
  }
  // Med Math.random som i spelet.
  let forra = null;
  for (let i = 0; i < 20; i++) {
    const namn = P.nastaInomSex(forra, Math.random);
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

