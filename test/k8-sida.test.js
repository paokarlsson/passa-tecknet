// K8 (sprint 80, tredje delen): sidan Möt tecknarna (app/personer.html) presenterar de sex
// återkommande personerna ur motor/personer.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const rot = path.join(__dirname, '..');
const las = (f) => fs.readFileSync(path.join(rot, f), 'utf8');

/** Kör utseende.js och personer.js i en egen vm-kontext, som i webbläsaren. */
function personer() {
  const ctx = vm.createContext({ console, Math });
  ctx.globalThis = ctx;
  for (const f of ['utseende.js', 'personer.js']) {
    vm.runInContext(las('motor/' + f), ctx, { filename: f });
  }
  return ctx.TeckenPersoner;
}

test('K8-sida: personer.js exporterar alla sex med namn, ålder, gillar och presentation', () => {
  const P = personer();
  assert.strictEqual(P.NAMN.length, 6);
  for (const namn of P.NAMN) {
    const p = P.person(namn);
    assert.strictEqual(p.namn, namn);
    assert.ok(Number.isInteger(p.alder) && p.alder > 0, namn + ': ålder');
    assert.ok(p.gillar && p.presentation, namn + ': gillar och presentation');
    assert.ok(P.personISituation(namn, 'standard').bakgrund.farg, namn + ': standardsituationens bakgrund');
  }
});

