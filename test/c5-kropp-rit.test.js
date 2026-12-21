// C5: överkroppen lutar, vrids och rycker på axlarna i ritningen. Scenen läser Tecken.kroppVid(tl, t)
// och val.kroppLage går före spåret (som huvudLage och blinkLage). Testet bygger TeckenScen utan WebGL
// (test/hjalp/scen.js) och kontrollerar bålgruppen, axlarna och händerna.
const test = require('node:test');
const assert = require('node:assert');

const Tecken = require('../motor/engine.js');
const TeckenUtseende = require('../motor/utseende.js');
const Mening = require('./hjalp/mening.js');
const { THREE, nyScen } = require('./hjalp/scen.js');
const T = Tecken;

/** En riktig scen för första förvalet. scen.L.figur är figuren som tidslinjerna kompileras för. */
const laddaScen = () => nyScen(TeckenUtseende.FORVAL[0]);

const VILA = { ord: '', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] };
const vilaFor = (scen) => T.kompilera(VILA, { figur: scen.L.figur });
const poser = (scen) => { const vila = vilaFor(scen); return { H: T.poseVid(vila.H, 0), V: T.poseVid(vila.V, 0) }; };
const vek = (o) => o.position.toArray().map((x) => +x.toFixed(6));
const avst = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const bal = (scen) => ({ rot: scen.kropp.ov.rotation.toArray().slice(0, 3), pos: vek(scen.kropp.ov) });
const hander = (scen) => [scen.H, scen.Vh].map((h) => ({ flata: vek(h.flata), handled: vek(h.handled), over: vek(h.overarm) }));

const mening = () => ({
  id: 'r', svenska: 'Mamma där säger: jag är trött.',
  tecken: ['mamma', { id: 'där', stall: 'mamma', plats: 'vanster' }, 'jag', 'trött'],
  rollbyte: [{ plats: 'vanster', fran: 2, till: 3 }],
});
const mitt = (tl, i) => (tl.delar[i].slagStart + tl.delar[i].slagSlut) / 2;

test('C5: vrid skilt från 0 roterar bålen, utan kropp står den som förut', () => {
  const scen = laddaScen();
  const p = poser(scen);
  scen.visaPoser(p, {});
  const fore = bal(scen), foreHander = hander(scen);
  assert.deepStrictEqual(fore, { rot: [0, 0, 0], pos: [0, 0, 0] });

  scen.visaPoser(p, { kroppLage: { luta: 0, vrid: 0, axlar: 0 } });
  assert.deepStrictEqual(bal(scen), fore, 'neutralt läge ändrar ingenting');
  assert.deepStrictEqual(hander(scen), foreHander);

  scen.visaPoser(p, { kroppLage: { luta: 0, vrid: 0.25, axlar: 0 } });
  assert.ok(Math.abs(scen.kropp.ov.rotation.y - 0.25) < 1e-9, `bålen vrids, rotation.y ${scen.kropp.ov.rotation.y}`);
  assert.strictEqual(scen.kropp.ov.rotation.z, 0);

  scen.visaPoser(p, { kroppLage: { luta: 0.1, vrid: 0, axlar: 0 } });
  assert.ok(Math.abs(scen.kropp.ov.rotation.z - 0.1) < 1e-9, 'bålen lutas');
  assert.ok(Math.abs(scen.kropp.ov.position.y) < 0.01 && Math.abs(scen.kropp.ov.position.x) > 0.01, 'lutningen sker kring höften');

  scen.visaPoser(p, {});
  assert.deepStrictEqual(bal(scen), fore, 'bålen går tillbaka när läget tas bort');
  assert.deepStrictEqual(hander(scen), foreHander);
});

test('C5: bålen vrids kring höften och benen står kvar', () => {
  const scen = laddaScen();
  scen.visaPoser(poser(scen), { kroppLage: { luta: 0, vrid: 0.5, axlar: 0 } });
  const ov = scen.kropp.ov, hoftY = scen.L.figur.axel.H[1] - 0.45;
  assert.ok(Math.abs(ov.position.y) < 1e-9, 'rotation kring y flyttar inte vridpunkten i höjd');
  // en punkt i höjd med höften rör sig inte
  const pkt = new THREE.Vector3(0, hoftY, 0).applyMatrix4(ov.matrix.clone().compose(ov.position, ov.quaternion, ov.scale));
  assert.ok(pkt.distanceTo(new THREE.Vector3(0, hoftY, 0)) < 1e-9, 'höften ligger still');
  assert.strictEqual(ov.parent, scen.kropp.grupp);
  assert.ok(!ov.children.includes(scen.kropp.grupp));
  assert.ok(scen.kropp.grupp.children.length > 1, 'benen ligger utanför bålgruppen');
});

test('C5: händerna ligger kvar vid vridning och axelryck, axlarna följer kroppen', () => {
  const scen = laddaScen();
  const p = poser(scen);
  scen.visaPoser(p, {});
  const fore = hander(scen);
  scen.visaPoser(p, { kroppLage: { luta: 0, vrid: 0.25, axlar: 0 } });
  const vriden = hander(scen);
  for (let i = 0; i < 2; i++) {
    // vilan har armen nästan sträckt, så armbage drar handen någon centimeter när axeln flyttas
    assert.ok(avst(vriden[i].flata, fore[i].flata) < 0.015, `handen står kvar (hand ${i}, avstånd ${avst(vriden[i].flata, fore[i].flata)})`);
    assert.ok(avst(vriden[i].handled, fore[i].handled) < 0.02, 'handleden följer underarmen men handen sitter kvar');
    assert.notDeepStrictEqual(vriden[i].over, fore[i].over, 'överarmen börjar i den flyttade axeln');
  }
  const S = T.kroppAxel(1, { luta: 0, vrid: 0.25, axlar: 0 }, scen.L.figur);
  assert.deepStrictEqual(vriden[0].over, S.map((x) => +x.toFixed(6)), 'överarmen utgår från kroppAxel');

  scen.visaPoser(p, { kroppLage: { luta: 0, vrid: 0, axlar: 1 } });
  const ryck = hander(scen);
  for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(ryck[i].over[1] - fore[i].over[1] - 0.035) < 1e-5, `axeln lyfts, ${ryck[i].over[1] - fore[i].over[1]}`);
    assert.ok(avst(ryck[i].flata, fore[i].flata) < 0.035, 'handen flyttas högst lika mycket som axeln');
  }
  assert.deepStrictEqual(bal(scen), { rot: [0, 0, 0], pos: [0, 0, 0] }, 'axelryck vrider inte bålen');
});

// D7: huvudet följer bålens lutning och vridning. Halsen sitter i bålgruppen, huvudet i ett fäste med samma transform.
function halsOchNacke(scen) {
  scen.figur.updateMatrixWorld(true);
  const hals = scen.kropp.ov.children.find((c) => Math.abs(c.position.y - 0.2) < 1e-9 && Math.abs(c.position.z + 0.008) < 1e-9);
  assert.ok(hals, 'halsen hittad i bålgruppen');
  const hv = scen.huvud.grupp, F = scen.L.figur;
  const halsV = new THREE.Vector3().setFromMatrixPosition(hals.matrixWorld);
  const nackeV = new THREE.Vector3(0, -F.huvudR[1] * (F.huvudSkala || 1), 0).applyMatrix4(hv.matrixWorld);
  return { halsV, nackeV, avstand: halsV.distanceTo(nackeV) };
}

test('D7: med bålen lutad 15° ligger huvudets fäste kvar på halsens topp', () => {
  const scen = laddaScen();
  const p = poser(scen);
  scen.visaPoser(p, {});
  const vila0 = halsOchNacke(scen);
  const grader = 15 * Math.PI / 180;
  for (const kl of [{ luta: grader, vrid: 0, axlar: 0 }, { luta: -grader, vrid: 0, axlar: 0 }, { luta: grader, vrid: 0.4, axlar: 1 }]) {
    scen.visaPoser(p, { kroppLage: kl });
    const l = halsOchNacke(scen);
    assert.ok(l.halsV.distanceTo(vila0.halsV) > 0.02, 'halsen har flyttat sig när bålen lutar');
    assert.ok(Math.abs(l.avstand - vila0.avstand) < 0.002, `fästet ligger kvar på halsen, avstånd ${l.avstand} mot ${vila0.avstand}`);
  }
  assert.strictEqual(scen.huvud.grupp.parent, scen.huvud.fast);
  scen.visaPoser(p, {});
  assert.deepStrictEqual([scen.huvud.fast.rotation.toArray().slice(0, 3), vek(scen.huvud.fast)], [[0, 0, 0], [0, 0, 0]], 'fästet nollas när lutningen tas bort');
});

test('D7: huvudets nick och skakning fungerar när bålen är lutad', () => {
  const scen = laddaScen();
  const p = poser(scen);
  const kl = { luta: 15 * Math.PI / 180, vrid: 0, axlar: 0 };
  scen.visaPoser(p, { kroppLage: kl });
  const still = halsOchNacke(scen);
  const hv = scen.huvud.grupp, u = { x: hv.rotation.x, y: hv.rotation.y };   // huvudets vridning utan huvudläge
  scen.visaPoser(p, { kroppLage: kl, huvudLage: { nick: 0.2, vrid: 0.3, luta: 0, fram: 0 } });
  assert.ok(Math.abs(hv.rotation.x - u.x - 0.2) < 1e-9, 'nick ligger ovanpå');
  assert.ok(Math.abs(hv.rotation.y - u.y - 0.3) < 1e-9, 'skakning ligger ovanpå');
  assert.ok(Math.abs(scen.kropp.ov.rotation.z - kl.luta) < 1e-9, 'bålen står kvar lutad');
  const rort = halsOchNacke(scen);
  assert.ok(Math.abs(rort.avstand - still.avstand) < 0.002, 'huvudet vrids kring nacken och glipar inte');
});

test('C5: visa använder tidslinjens kroppsspår, utan spår är kroppLage null, och val går före', () => {
  const scen = laddaScen();
  let sist = null;
  scen.visaPoser = (p, val) => { sist = val; };
  scen.visa(vilaFor(scen), 0.1);
  assert.strictEqual(sist.kroppLage, null, 'utan kroppsspår');

  const tl = Mening.tidslinje(mening(), { figur: scen.L.figur });
  const t = mitt(tl, 2);
  scen.visa(tl, t);
  assert.deepStrictEqual(sist.kroppLage, T.kroppVid(tl, t));
  assert.ok(sist.kroppLage.vrid > 0);
  scen.visa(tl, t, { spegel: true });
  assert.strictEqual(sist.kroppLage.vrid, -T.kroppVid(tl, t).vrid, 'speglad figur vrids åt andra hållet');
  scen.visa(tl, t, { kroppLage: { luta: 0, vrid: 0, axlar: 0 } });
  assert.strictEqual(sist.kroppLage.vrid, 0);
});

test('C5: en mening med rollbyte ger vriden bål mitt i spannet och neutral bål efteråt', () => {
  const scen = laddaScen();
  const tl = Mening.tidslinje(mening(), { figur: scen.L.figur });
  const rita = (t) => { scen.visa(tl, t); return bal(scen); };
  const fore = rita(mitt(tl, 0));
  assert.deepStrictEqual(fore, { rot: [0, 0, 0], pos: [0, 0, 0] }, 'före spannet');

  const lage = Mening.rollLage('vanster');
  for (const i of [2, 3]) {
    const b = rita(mitt(tl, i));
    assert.ok(Math.abs(b.rot[1] - lage.kropp.vrid) < 1e-9, `bålen vriden i tecken ${i}: ${b.rot[1]}`);
    assert.ok(Math.abs(b.rot[1]) > 0.05);
  }
  const efter = tl.rollbyte[0].b + Mening.RAMP + 0.01;
  assert.deepStrictEqual(rita(efter), { rot: [0, 0, 0], pos: [0, 0, 0] }, 'efter spannet');
  assert.deepStrictEqual(rita(tl.total), { rot: [0, 0, 0], pos: [0, 0, 0] }, 'vid slutet');
});
