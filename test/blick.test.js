// C3 (sprint 22, del 1): ögonens blickspår. Blick mot händerna kommer i nästa del.
const { test } = require('node:test');
const assert = require('node:assert');
require('../motor/engine.js');
const { valideraRecept } = require('../motor/validera.js');
const recept = require('../data/tecken.json');
const { Tecken } = globalThis;

const bas = (extra) => Object.assign({ form: 'flat', rikt: 'upp', vrid: 'fram', start: { lage: 'neutral' }, steg: [{ typ: 'för', hall: 'höger', tid: 0.8 }] }, extra);

test('C3: BLICKLAGE och blickVid exporteras, lägena ligger i −1..1', () => {
  for (const k of ['betraktare', 'upp', 'ner', 'vanster', 'hoger', 'fram-vanster', 'fram-hoger']) {
    const p = Tecken.BLICKLAGE[k];
    assert.ok(p, k);
    assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, k);
  }
  assert.deepStrictEqual(Tecken.BLICKLAGE.betraktare, { x: 0, y: 0 });
});

test('C3: utan spår är blicken mot betraktaren', () => {
  assert.deepStrictEqual(Tecken.blickVid(undefined, 1), { x: 0, y: 0 });
  const tl = Tecken.kompilera(bas({}));
  assert.ok(tl.blick);
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, (tl.slagStart + tl.slagSlut) / 2), { x: 0, y: 0 });
});

test('C3: [hoger] ger x > 0 mitt i slaget och 0 i början och slutet', () => {
  const tl = Tecken.kompilera(bas({ blick: ['hoger'] }));
  assert.ok(Tecken.blickVid(tl.blick, (tl.slagStart + tl.slagSlut) / 2).x > 0);
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, 0), { x: 0, y: 0 });
  assert.deepStrictEqual(Tecken.blickVid(tl.blick, tl.total), { x: 0, y: 0 });
});

test('C3: forlopp går från upp till vänster', () => {
  const tl = Tecken.kompilera(bas({ blick: { forlopp: ['upp', 'vanster'] } }));
  const d = (tl.slagSlut - tl.slagStart) / 2;
  assert.ok(Tecken.blickVid(tl.blick, tl.slagStart + d * 0.5).y > 0.5);
  assert.ok(Tecken.blickVid(tl.blick, tl.slagStart + d * 1.6).x < -0.5);
});

test('C3: okänt blickläge kastar fel och underkänns av valideringen', () => {
  assert.throws(() => Tecken.kompilera(bas({ blick: ['snett'] })), /blickläge/);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: ['hoger', 'upp'] })), []);
  assert.deepStrictEqual(valideraRecept('x', bas({ blick: { forlopp: ['fram-vanster'] } })), []);
  assert.ok(valideraRecept('x', bas({ blick: ['snett'] })).length > 0);
  assert.ok(valideraRecept('x', bas({ blick: 'hoger' })).length > 0);
  assert.ok(valideraRecept('x', bas({ blick: [] })).length > 0);
});

test('C3: kompilera ger inga NaN i blicken för alla recept', () => {
  for (const [id, r] of Object.entries(recept)) {
    const tl = Tecken.kompilera(r);
    for (let t = 0; t <= tl.total; t += 0.05) {
      const b = Tecken.blickVid(tl.blick, t);
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), id);
    }
  }
});
