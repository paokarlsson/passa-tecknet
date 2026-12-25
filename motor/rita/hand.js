/* Armen och handen: bygget av delarna och hur de ställs efter en pose. */
import * as THREE from './three.js';
import { V, HAND, handGeom, armbage, kroppAxel } from '../engine.js';
import { plan, KONTUR, KONTUR_HAND, toon, tygMaterial, medMonster, toonVertex, klot, ladaGeo, del, kapsel, stall, skuggad } from './grund.js';

/** Så böjt (grundled + mellanled, i radianer) ett finger ska vara för att räknas som knutet. */
const KNUTET = 2.4;
/** Mudden: radien vid handen och vid armen, och längden, i meter. */
const MUDD = { r0: 0.0425, r1: 0.0435, l: 0.04 };
const VECK_L = 0.03;   // längden på vecket mellan tumme och pekfinger, i meter

/** En arm med hand för utseendet L: { grupp, flata, finger, tum, veck, handled, overarm, underarm, … }. */
export function byggArm(L) {
  const figur = L.figur, S = figur.handskala, F = L.farg, K = L.kropp;
  const ton = [new THREE.Color(F.hud), new THREE.Color(F.hudLjus)];
  const hud = toonVertex(), nagelMat = toon(F.nagel);
  const h = { grupp: new THREE.Group(), finger: [], fyll: [], tum: [] };
  // handflatan: smalare mot handleden
  const hx = 0.0415 * S, hy = 0.0475 * S, hz = 0.0128 * S, r = 0.0118 * S;
  const forma = (o) => (p) => {
    const k = (p[1] + hy) / (2 * hy);                       // 0 vid handleden, 1 vid knogarna
    return [p[0] * (0.72 + 0.28 * k) * (1 + o / hx), (p[1] + hy * 0.99) * (1 + o / hy) - o * 0.5, p[2] * (1 + o / hz) * (1.1 - 0.12 * k)];
  };
  h.flata = del(ladaGeo([hx, hy, hz], r, forma(0), ton), hud, ladaGeo([hx, hy, hz], r, forma(KONTUR_HAND)));
  h.grupp.add(h.flata);
  // livslinjen i handflatan: den, den ljusare huden och naglarna visar vart handen är vänd
  const liv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(hx * 0.62, hy * 1.2, 0), new THREE.Vector3(hx * 0.02, hy * 1.15, 0), new THREE.Vector3(-hx * 0.02, hy * 0.45, 0));
  const linje = new THREE.Mesh(new THREE.TubeGeometry(liv, 14, 0.0013, 6), plan(F.hudSkugga));
  linje.position.z = hz * 1.06; h.flata.add(linje);
  const nagel = (d, L3, r1) => {                            // nagel på ryggsidan
    const n = new THREE.Mesh(klot, nagelMat);
    n.scale.set(r1 * 0.78, L3 * 0.36, r1 * 0.32); n.position.set(0, L3 * 0.66, -r1 * 0.76); d.add(n);
  };
  for (let i = 0; i < 4; i++) {
    const led = [];
    for (let j = 0; j < 3; j++) {
      const r0 = HAND.fingerR[i] * HAND.avsmalning[j] * S, r1 = HAND.fingerR[i] * HAND.avsmalning[j + 1] * S;
      const d = kapsel(r0, r1, HAND.fingerL[i][j] * S, hud, KONTUR_HAND, ton);
      if (j === 2) nagel(d, HAND.fingerL[i][2] * S, r1);
      led.push(d); h.grupp.add(d);
    }
    h.finger.push(led);
    // Hålrummet innanför ett knutet finger fylls, så att knytnäven ser sluten ut från sidan.
    const fyll = skuggad(new THREE.Mesh(klot, toon(F.hudSkugga)));
    fyll.scale.set(0.0098 * S, 0.0135 * S, 0.0145 * S); h.fyll.push(fyll); h.grupp.add(fyll);
  }
  for (let j = 0; j < 3; j++) {
    const d = kapsel(HAND.tumR[j] * S, HAND.tumR[j + 1] * S, HAND.tumL[j] * S, hud, KONTUR_HAND, ton);
    if (j === 2) nagel(d, HAND.tumL[2] * S, HAND.tumR[3] * S);
    h.tum.push(d); h.grupp.add(d);
  }
  h.veck = kapsel(0.0122 * S, 0.0112 * S, VECK_L, hud, KONTUR_HAND, ton);
  h.handled = kapsel(0.026 * S, 0.027 * S, 0.05, hud, KONTUR_HAND, ton);
  h.handled.scale.z = 0.72;                                 // handleden är bredare än den är tjock
  // arm: lång ärm med mansch, eller kort ärm och bar arm
  const a = K.armR, tyg = tygMaterial(F.overdel, L.plagg.monster, F.monster), kort = L.plagg.overdel === 't-shirt';
  h.underLen = figur.underarm - 0.05;
  h.overarm = kapsel(0.053 * a, 0.047 * a, figur.overarm, kort ? toon(F.hud) : tyg, KONTUR);
  h.underarm = kapsel((kort ? 0.042 : 0.046) * a, (kort ? 0.031 : 0.036) * a, h.underLen + (kort ? 0.012 : 0), kort ? toon(F.hud) : tyg, KONTUR);
  for (const d of [h.overarm, h.underarm]) medMonster(d);
  h.grupp.add(h.overarm, h.underarm, h.handled, h.veck);
  if (kort) { h.arm = medMonster(kapsel(0.061 * a, 0.055 * a, figur.overarm * 0.46, tyg, KONTUR)); h.grupp.add(h.arm); }
  else { h.mansch = del(new THREE.CylinderGeometry(MUDD.r0 * a, MUDD.r1 * a, MUDD.l, 28), toon(F.overdelDetalj), new THREE.CylinderGeometry(MUDD.r0 * a + KONTUR, MUDD.r1 * a + KONTUR, MUDD.l + 2 * KONTUR, 28)); h.grupp.add(h.mansch); }
  return h;
}

/**
 * Ställ armen h efter posen { W, d, n, form, phi } för sidan sida (1 höger, -1 vänster).
 * Med ett kroppsläge kl flyttas axelpunkten (luta, vrid, ryck). Handen står kvar där posen
 * lägger den.
 */
export function stallArm(h, pose, sida, kl, figur) {
  const Sx = kl ? kroppAxel(sida, kl, figur) : figur.axel[sida > 0 ? 'H' : 'V'];
  const { E, W } = armbage(Sx, pose.W, sida, pose.phi, figur);
  const g = handGeom(W, pose.d, pose.n, sida, pose.form, figur);
  const ua = V.norm(V.sub(E, Sx)), fa = V.norm(V.sub(W, E));
  stall(h.overarm, Sx, ua); stall(h.underarm, E, fa);
  if (h.arm) stall(h.arm, Sx, ua);
  if (h.mansch) stall(h.mansch, V.mad(E, fa, h.underLen - 0.004), fa);
  stall(h.handled, V.mad(W, fa, -0.052), fa, g.n);
  const vv = V.sub(g.tumme.pts[1], g.veck), vl = V.len(vv);
  stall(h.veck, g.veck, V.mul(vv, 1 / (vl || 1)), g.n);
  h.veck.scale.y = Math.max(0.05, vl / VECK_L);
  stall(h.flata, W, g.d, g.n);
  g.fingrar.forEach((f, i) => f.rikt.forEach((r, j) => stall(h.finger[i][j], f.pts[j], r, f.nrm[j])));
  g.fingrar.forEach((f, i) => {
    const m = h.fyll[i], [a, b] = pose.form.f[i];
    m.visible = (a + b) * Math.PI / 180 > KNUTET;
    if (m.visible) stall(m, V.lerp(V.lerp(f.pts[0], f.pts[1], 0.5), V.lerp(f.pts[2], f.pts[3], 0.5), 0.5), g.d, g.n);
  });
  g.tumme.rikt.forEach((r, j) => stall(h.tum[j], g.tumme.pts[j], r, g.tumme.nrm[j]));
}
