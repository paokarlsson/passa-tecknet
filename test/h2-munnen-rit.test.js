// H2: val.baraMunnen i ritaren. Händer och armar döljs och kameran siktar på munnen med en
// närbildszoom. Utan valet är ritningen som förut. Testet bygger TeckenScen utan WebGL (test/hjalp/scen.js).
const test = require('node:test');
const assert = require('node:assert');

const Tecken = require('../motor/engine.js');
const TeckenUtseende = require('../motor/utseende.js');
const { THREE, nyScen } = require('./hjalp/scen.js');

/** En riktig scen för första förvalet och figurens händer i vila. */
function laddaScen() {
  const scen = nyScen(TeckenUtseende.FORVAL[0]);
  const vila = Tecken.kompilera({ ord: 'x', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] }, { figur: scen.L.figur });
  return { scen, THREE, poser: { H: Tecken.poseVid(vila.H, 0), V: Tecken.poseVid(vila.V, 0) } };
}

const kameraLage = (k) => ({ x: k.position.x, y: k.position.y, z: k.position.z, zoom: k.zoom });

test('H2: med baraMunnen är händerna osynliga och utan valet synliga', () => {
  const { scen, poser } = laddaScen();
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

test('H2: kameran siktar på munnen med närbildszoom', () => {
  const { scen, poser } = laddaScen();
  scen.visaPoser(poser, {});
  const vanlig = kameraLage(scen.kamera);
  const dirV = new THREE.Vector3(); scen.kamera.getWorldDirection(dirV);
  const vanligSikte = vanlig.y + dirV.y * (0 - vanlig.z) / dirV.z;   // kameran står högt men ser nedåt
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
  assert.ok(vanligSikte < munY, 'den vanliga kameran siktar lägre än munnen');
});

test('H2: utan baraMunnen är kameran oförändrad, och ett eget sikte går före', () => {
  const { scen, poser } = laddaScen();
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

test('H2: ansiktet ritas som vanligt med baraMunnen (mun och bryn spelas)', () => {
  const { scen, poser } = laddaScen();
  scen.visaPoser(poser, { baraMunnen: true, blinkLage: 1, bryn: 1 });
  assert.ok(scen.huvud.ansikte.ogon.every(([oga]) => oga.scale.y < 0.1));
  assert.ok(scen.huvud.ansikte.mun.nyckel !== '', 'munnen ritades');
  assert.ok(scen.huvud.ansikte.bryn.every((b) => b.position.y > b.userData.y0));
});
