// C4: ögonlocken stängs i ritningen. render3d läser Tecken.blinkVid(tl, t) och val.blinkLage går
// före spåret. Testet bygger TeckenScen headless (som k5-byte) och kontrollerar ögat vid 0 och 1.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const MOTOR = path.join(__dirname, '..', 'motor');
require(path.join(MOTOR, 'engine.js'));
require(path.join(MOTOR, 'signs.js'));
require(path.join(MOTOR, 'utseende.js'));
const KALLA = fs.readFileSync(path.join(MOTOR, 'render3d.js'), 'utf8');

async function laddaScen() {
  const threeUrl = pathToFileURL(path.join(__dirname, '..', 'node_modules', 'three', 'build', 'three.module.js')).href;
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'c4r-')), 'render3d.mjs');
  fs.writeFileSync(fil, KALLA.replace('./vendor/three.module.min.js', threeUrl));
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, addEventListener() {} }) };
  const THREE = await import(threeUrl);
  const { TeckenScen } = await import(pathToFileURL(fil).href);
  const scen = Object.create(TeckenScen.prototype);
  scen.scen = new THREE.Scene();
  scen.utseende(globalThis.TeckenUtseende.FORVAL[0]);
  scen.kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  scen.renderer = { render() {} };
  scen._hand = () => {};            // händerna rör inte ögonen
  return scen;
}

const ogonLage = (scen) => scen.huvud.ansikte.ogon.map(([oga, blank, pupill]) => ({
  sy: oga.scale.y, blank: blank.visible, pupill: pupill.visible,
}));

test('C4: render3d läser blinkVid och val.blinkLage', () => {
  assert.match(KALLA, /T\.blinkVid\(tl, t\)/);
  assert.match(KALLA, /val\.blinkLage/);
  // val läggs sist i Object.assign, så val.blinkLage går före spåret
  assert.match(KALLA, /Object\.assign\(\{[^}]*blinkLage[^}]*\}, val\)/);
});

test('C4: ögat är oförändrat vid blinkLage 0 och stängt vid 1', async () => {
  const scen = await laddaScen();
  const poser = { H: null, V: null };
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

test('C4: visa använder spåret och val.blinkLage går före', async () => {
  const scen = await laddaScen();
  let sist = null;
  scen.visaPoser = (p, val) => { sist = val; };
  const T = globalThis.Tecken;
  const orig = T.poseVid;
  T.poseVid = () => null;
  try {
    const tl = { total: 3 };
    // vid frasslutet blinkar spåret
    const t = 3 - T.BLINK.tid - 0.05 + T.BLINK.tid / 2;
    scen.visa(tl, t);
    assert.ok(sist.blinkLage > 0.9, `spårets blinkLage ${sist.blinkLage}`);
    assert.strictEqual(sist.blinkLage, T.blinkVid(tl, t));
    scen.visa(tl, t, { blinkLage: 0 });
    assert.strictEqual(sist.blinkLage, 0);
    scen.visa(tl, 0.5, { blinkLage: 1 });
    assert.strictEqual(sist.blinkLage, 1);
  } finally { T.poseVid = orig; }
});
