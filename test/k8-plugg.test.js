// K8 (sprint 79, andra delen): Pluggkort visar de sex återkommande personerna.
// Tecknaren väljs bland de sex (aldrig samma två gånger i rad), och kläder och bakgrund följer
// kortets kategori.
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

test('K8: sex val i följd växlar inom de sex och aldrig samma två gånger i rad', () => {
  const P = personer();
  for (let fro = 0; fro < 50; fro++) {
    let s = fro * 7919 + 1;
    const slump = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    let forra = null;
    for (let i = 0; i < 6; i++) {
      const namn = P.nastaInomSex(forra, slump);
      assert.ok(P.NAMN.includes(namn), namn + ' är en av de sex');
      assert.notStrictEqual(namn, forra, 'samma person två gånger i rad');
      forra = namn;
    }
  }
  // Även slump nära 1 ger en giltig person.
  assert.ok(P.NAMN.includes(P.nastaInomSex('Alma', () => 0.9999999)));
});

test('K8: situationen följer kategorin (mat-fika ger kök, okänd ger standard)', () => {
  const P = personer();
  const s = P.personISituation('Alma', 'mat-fika');
  assert.strictEqual(s.situation, 'mat-fika');
  assert.strictEqual(s.id, 'Alma');
  assert.match(s.bakgrund.farg, /^#[0-9a-f]{6}$/i);
  assert.strictEqual(s.bakgrund.farg, P.SITUATIONER['mat-fika'].bakgrund.farg);
  assert.strictEqual(P.personISituation('Kofi', 'djur').situation, 'djur');
  assert.strictEqual(P.personISituation('Tage', undefined).situation, 'standard');
});

