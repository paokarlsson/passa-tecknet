// C4: ögonlocken stängs i ritningen. Scenen läser Tecken.blinkVid(tl, t) och val.blinkLage går
// före spåret. Testet bygger TeckenScen utan WebGL (test/hjalp/scen.js) och kontrollerar ögat vid 0 och 1.
const test = require('node:test');
const assert = require('node:assert');

const Tecken = require('../motor/engine.js');
const TeckenUtseende = require('../motor/utseende.js');
const { nyScen } = require('./hjalp/scen.js');

const VILA = { ord: 'x', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] };
/** En riktig scen för första förvalet och en tidslinje i vila för dess figur. */
function laddaScen() {
  const scen = nyScen(TeckenUtseende.FORVAL[0]);
  return { scen, vila: Tecken.kompilera(VILA, { figur: scen.L.figur }) };
}

const ogonLage = (scen) => scen.huvud.ansikte.ogon.map(([oga, blank, pupill]) => ({
  sy: oga.scale.y, blank: blank.visible, pupill: pupill.visible,
}));

test('C4: ögat är oförändrat vid blinkLage 0 och stängt vid 1', () => {
  const { scen, vila } = laddaScen();
  const poser = { H: Tecken.poseVid(vila.H, 0), V: Tecken.poseVid(vila.V, 0) };
  scen.visaPoser(poser, {});
  const fore = ogonLage(scen);
  scen.visaPoser(poser, { blinkLage: 0 });
  assert.deepStrictEqual(ogonLage(scen), fore, 'blinkLage 0 ändrar ingenting');
  assert.ok(fore.every((o) => o.sy === 1 && o.blank && o.pupill));

  scen.visaPoser(poser, { blinkLage: 1 });
  const stangt = ogonLage(scen);
  assert.strictEqual(stangt.length, 2);
  for (const o of stangt) {
    assert.ok(o.sy < 0.1, `ögat skalas ihop, scale.y ${o.sy}`);
    assert.strictEqual(o.blank, false);
    assert.strictEqual(o.pupill, false);
  }
  scen.visaPoser(poser, { blinkLage: 0 });
  assert.deepStrictEqual(ogonLage(scen), fore, 'ögat öppnas igen');
});

test('C4: visa använder spåret och val.blinkLage går före', () => {
  const { scen, vila } = laddaScen();
  let sist = null;
  scen.visaPoser = (p, val) => { sist = val; };
  const T = Tecken;
  const tl = Object.assign({}, vila, { total: 3 });
  // vid frasslutet blinkar spåret
  const t = 3 - T.BLINK.tid - 0.05 + T.BLINK.tid / 2;
  scen.visa(tl, t);
  assert.ok(sist.blinkLage > 0.9, `spårets blinkLage ${sist.blinkLage}`);
  assert.strictEqual(sist.blinkLage, T.blinkVid(tl, t));
  scen.visa(tl, t, { blinkLage: 0 });
  assert.strictEqual(sist.blinkLage, 0);
  scen.visa(tl, 0.5, { blinkLage: 1 });
  assert.strictEqual(sist.blinkLage, 1);
});
