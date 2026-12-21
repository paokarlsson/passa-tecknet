// H2: val.baraMunnen i render3d.js. Händer och armar döljs och kameran siktar på munnen med en
// närbildszoom. Utan valet är ritningen som förut. Testet bygger TeckenScen headless (som c4-blink-rit).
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
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'h2r-')), 'render3d.mjs');
  fs.writeFileSync(fil, KALLA.replace('./vendor/three.module.min.js', threeUrl));
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = globalThis;
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, addEventListener() {} }) };
  const THREE = await import(threeUrl);
  const { TeckenScen } = await import(pathToFileURL(fil).href);
  const scen = Object.create(TeckenScen.prototype);
  scen.scen = new THREE.Scene();
  scen.utseende(globalThis.TeckenUtseende.FORVAL[0]);
  scen.kamera = new THREE.PerspectiveCamera(21, 1, 0.5, 14);
  scen.renderer = { render() {} };
  scen._hand = () => {};
  return { scen, THREE };
}

const kameraLage = (k) => ({ x: k.position.x, y: k.position.y, z: k.position.z, zoom: k.zoom });
const poser = { H: null, V: null };

test('H2: render3d läser val.baraMunnen', () => {
  assert.match(KALLA, /val\.baraMunnen/);
});

test('H2: med baraMunnen är händerna osynliga och utan valet synliga', async () => {
  const { scen } = await laddaScen();
  scen.visaPoser(poser, {});
  assert.strictEqual(scen.H.grupp.visible, true);
  assert.strictEqual(scen.Vh.grupp.visible, true);
  scen.visaPoser(poser, { baraMunnen: true });
  assert.strictEqual(scen.H.grupp.visible, false);
  assert.strictEqual(scen.Vh.grupp.visible, false);
  scen.visaPoser(poser, { baraMunnen: false });
  assert.strictEqual(scen.H.grupp.visible, true, 'händerna visas igen utan valet');
  assert.strictEqual(scen.Vh.grupp.visible, true);
});

test('H2: kameran siktar på munnen med närbildszoom', async () => {
  const { scen, THREE } = await laddaScen();
  scen.visaPoser(poser, {});
  const vanlig = kameraLage(scen.kamera);
  scen.visaPoser(poser, { baraMunnen: true });
  const bara = kameraLage(scen.kamera);
  const s = scen.L.skala, hv = scen.huvud.grupp;
  const munY = (hv.position.y - 0.056 * hv.scale.x) * s;
  assert.ok(Math.abs(bara.y - munY) < 0.01 * s, `kameran står i munnens höjd: ${bara.y} mot ${munY}`);
  assert.ok(bara.zoom > vanlig.zoom * 3, `närbildszoom ${bara.zoom} mot ${vanlig.zoom}`);
  // blickriktningen går genom munnen: linjen från kameran längs riktningen träffar munnens höjd
  const dir = new THREE.Vector3(); scen.kamera.getWorldDirection(dir);
  const t = (0 - bara.z) / dir.z;
  assert.ok(Math.abs(bara.y + dir.y * t - munY) < 0.05 * s, 'riktad mot munnen');
  assert.ok(vanlig.y < munY, 'den vanliga kameran siktar lägre än munnen');
});

test('H2: utan baraMunnen är kameran oförändrad, och ett eget sikte går före', async () => {
  const { scen } = await laddaScen();
  scen.visaPoser(poser, {});
  const fore = kameraLage(scen.kamera);
  scen.visaPoser(poser, { baraMunnen: true });
  scen.visaPoser(poser, {});
  assert.deepStrictEqual(kameraLage(scen.kamera), fore);
  scen.visaPoser(poser, { baraMunnen: false, zoom: 1 });
  assert.deepStrictEqual(kameraLage(scen.kamera), fore);
  const s = scen.L.skala;
  scen.visaPoser(poser, { baraMunnen: true, sikte: [0, 0.2, 0] });
  assert.ok(Math.abs(scen.kamera.position.y - 0.2 * s) < 1e-9, 'val.sikte vinner');
});

test('H2: ansiktet ritas som vanligt med baraMunnen (mun och bryn spelas)', async () => {
  const { scen } = await laddaScen();
  scen.visaPoser(poser, { baraMunnen: true, blinkLage: 1, bryn: 1 });
  assert.ok(scen.huvud.ansikte.ogon.every(([oga]) => oga.scale.y < 0.1));
  assert.ok(scen.huvud.ansikte.mun.nyckel !== '', 'munnen ritades');
  assert.ok(scen.huvud.ansikte.bryn.every((b) => b.position.y > b.userData.y0));
});
