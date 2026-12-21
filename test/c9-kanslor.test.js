// C9: sex känsloansikten i motorn (Tecken.KANSLA). Egna utkast, ogranskade.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);
const mitt = (tl) => (tl.slagStart + tl.slagSlut) / 2;
const SEX = ['arg', 'förvånad', 'glad', 'ledsen', 'rädd', 'trött'];

test('C9: KANSLA har sex känslor byggda av befintliga bryn, munformer och huvudlägen', () => {
  assert.deepStrictEqual(Object.keys(Tecken.KANSLA).sort(), SEX);
  for (const [namn, k] of Object.entries(Tecken.KANSLA)) {
    assert.ok(Object.prototype.hasOwnProperty.call(Tecken.BRYNLAGE, k.bryn), namn + ': bryn');
    assert.ok(Object.prototype.hasOwnProperty.call(Tecken.MUNFORM, k.mun), namn + ': mun');
    assert.ok(Object.prototype.hasOwnProperty.call(Tecken.HUVUDLAGE, k.huvud), namn + ': huvud');
  }
});

test('C9: varje känsla har en egen kombination av bryn, mun och huvud', () => {
  const kombo = Object.values(Tecken.KANSLA).map((k) => [k.bryn, k.mun, k.huvud].join('|'));
  assert.strictEqual(new Set(kombo).size, 6);
});

test('C9: ett recept med kansla ger känslans brynVid och munVid', () => {
  for (const namn of SEX) {
    const k = Tecken.KANSLA[namn];
    const tl = Tecken.kompilera(bas({ kansla: namn }));
    const t = mitt(tl);
    const b = Tecken.BRYNLAGE[k.bryn];
    assert.deepStrictEqual(Tecken.brynVid(tl.bryn, t), { lyft: b.l, ihop: b.i }, namn + ': bryn');
    assert.deepStrictEqual(Tecken.munVid(tl.mun, t), Tecken.MUNFORM[k.mun], namn + ': mun');
    const h = Tecken.huvudVid(tl.huvud, t), hl = Tecken.HUVUDLAGE[k.huvud];
    assert.ok(Math.abs(h.luta - hl.luta) < 1e-9 && Math.abs(h.fram - hl.fram) < 1e-9, namn + ': huvud');
  }
});

test('C9: trött ger halvstängda ögon via blinkläget, glad inte', () => {
  const trott = Tecken.kompilera(bas({ kansla: 'trött' }));
  assert.ok(Tecken.blinkVid(trott, 0.5) >= 0.5);
  assert.ok(Tecken.blinkVid(trott, 0.5) < 1);
  assert.strictEqual(Tecken.blinkVid(Tecken.kompilera(bas({ kansla: 'glad' })), 0.5), 0);
});

test('C9: egna bryn i receptet går före känslan', () => {
  const tl = Tecken.kompilera(bas({ kansla: 'glad', bryn: ['sank'] }));
  assert.ok(Tecken.brynVid(tl.bryn, mitt(tl)).lyft < -0.5);
});

test('C9: en mening (kedja) kan ange kansla för alla tecken', () => {
  const tl = Tecken.kedja([bas({ ord: 'a' }), bas({ ord: 'b' })], { kansla: 'arg' });
  for (const d of tl.delar) {
    const t = (d.slagStart + d.slagSlut) / 2;
    assert.ok(Tecken.brynVid(tl.bryn, t).lyft < -0.5, 'bryn sänkta i ' + d.ord);
    assert.deepStrictEqual(Tecken.munVid(tl.mun, t), Tecken.MUNFORM.bilabial);
  }
  const trott = Tecken.kedja([bas({ ord: 'a' }), bas({ ord: 'b' })], { kansla: 'trött' });
  assert.strictEqual(trott.ogon, 0.5);
});

test('C9: validering godtar kända känslor och ger fel för okända', () => {
  for (const namn of SEX) assert.deepStrictEqual(valideraRecept('x', bas({ kansla: namn })), [], namn);
  const fel = valideraRecept('x', bas({ kansla: 'uttråkad' }));
  assert.strictEqual(fel.length, 1);
  assert.match(fel[0], /^x: kansla: okänd känsla 'uttråkad'/);
  assert.strictEqual(valideraRecept('x', bas({ kansla: 3 })).length, 1);
  assert.throws(() => Tecken.kompilera(bas({ kansla: 'uttråkad' })), /Okänd känsla/);
});

test('C9: recept utan kansla ger samma tidslinje som förut', () => {
  const tl = Tecken.kompilera(bas({}));
  assert.strictEqual(tl.ogon, undefined);
  assert.strictEqual(Tecken.blinkVid(tl, 0.5), 0);
});
