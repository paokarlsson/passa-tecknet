// C6: insugna kinder syns i närbilden. Ritaren (motor/rita/mun.js) har kindMarkering(ki, cx, y0, hw),
// en ren funktion som ritaMun använder för kinderna.
const test = require('node:test');
const assert = require('node:assert');

const T = require('../motor/engine.js');
const { kindMarkering } = require('./hjalp/scen.js');

const ARG = [50, 30, 27 * 0.6];

test('neutral mun (ki 0) ger ingen kindmarkering', () => {
  assert.deepStrictEqual(kindMarkering(0, ...ARG), []);
  assert.deepStrictEqual(kindMarkering(T.MUNFORM.vila.ki, ...ARG), []);
});

test('insugna kinder (ki < 0) ger synliga kindlinjer på båda sidor', () => {
  const d = kindMarkering(T.MUNFORM.insugna.ki, ...ARG);
  assert.ok(T.MUNFORM.insugna.ki < 0);
  assert.strictEqual(d.length, 2);
  assert.deepStrictEqual(d.map((x) => x.s).sort(), [-1, 1]);
  for (const x of d) {
    assert.strictEqual(x.typ, 'kurva');
    assert.ok(x.bredd > 0);
    assert.ok(Math.abs(x.y1 - x.y0) > 1, 'linjen har höjd');
    // Buktar inåt: kontrollpunkten ligger närmare munnens mitt än ändpunkterna.
    assert.ok(Math.abs(x.kx - ARG[0]) < Math.abs(x.x0 - ARG[0]), 'buktar inåt');
  }
});

test('insugna kinder skalar med styrkan', () => {
  const svag = kindMarkering(-0.5, ...ARG), stark = kindMarkering(-1, ...ARG);
  assert.strictEqual(svag.length, 2);
  const djup = (x) => Math.abs(x.x0 - x.kx);
  assert.ok(djup(stark[0]) > djup(svag[0]));
  assert.ok(stark[0].bredd > svag[0].bredd);
  assert.ok(Math.abs(stark[0].y1 - stark[0].y0) > Math.abs(svag[0].y1 - svag[0].y0));
  const viaStyrka = T.munform({ form: 'insugna', styrka: 0.5 }).ki;
  assert.strictEqual(kindMarkering(viaStyrka, ...ARG).length, 2);
});

test('insugna och uppblåsta kinder ritas olika', () => {
  const in_ = kindMarkering(-1, ...ARG), upp = kindMarkering(1, ...ARG);
  assert.strictEqual(upp.length, 2);
  assert.ok(upp.every((x) => x.typ === 'bage'));
  assert.ok(in_.every((x) => x.typ === 'kurva'));
  assert.notDeepStrictEqual(in_, upp);
});
