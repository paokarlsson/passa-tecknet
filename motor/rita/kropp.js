/* Bålen, benen, skorna och rullstolen, och hur överkroppen lutas och vrids. */
import * as THREE from './three.js';
import { V, KROPP_HOFT } from '../engine.js';
import { KONTUR, KONTURFARG, toon, tygMaterial, medMonster, del, kapsel, boll, lada, ladaGeo, mellan } from './grund.js';

/**
 * Kroppen för utseendet L: { grupp, ov, golv, rullstol }. ov är överkroppen (bål, hals, kragar,
 * knappar) i en egen grupp som stallOverkropp lutar och vrider. golv är golvets höjd.
 */
export function byggKropp(L) {
  const g = new THREE.Group(), K = L.kropp, F = L.farg, P = L.plagg;
  const ov = new THREE.Group(); g.add(ov);
  const tyg = tygMaterial(F.overdel, P.monster, F.monster), detalj = toon(F.overdelDetalj), hudMat = toon(F.hud);
  // bål: axlar, midja och höft, med byst och mage framtill
  const hb = [K.balB, 0.305, K.balD], rb = Math.min(0.085, K.balD * 0.86), mitt = [0, -0.09, -0.035];
  const steg3 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const formaB = (o) => (p) => {
    const k = (p[1] + hb[1]) / (2 * hb[1]);                // 0 vid höften, 1 vid axlarna
    const b = k < 0.3 ? K.hoft + (K.midja - K.hoft) * steg3(k / 0.3) : K.midja + (1 - K.midja) * steg3((k - 0.3) / 0.52);
    let z = p[2] * (0.92 + 0.08 * k);
    if (p[2] > 0) {
      z += K.byst * Math.exp(-(((k - 0.7) / 0.085) ** 2)) * (0.55 + 0.45 * Math.exp(-(((Math.abs(p[0]) - 0.07) / 0.06) ** 2)));
      z += K.mage * Math.exp(-(((k - 0.3) / 0.22) ** 2)) * Math.exp(-((p[0] / 0.17) ** 2));
    }
    return [p[0] * b * (1 + o / hb[0]), p[1] * (1 + o / hb[1]), z * (1 + o / hb[2])];
  };
  // Bålens kontur tonas ut ovanpå axlarna, där axelpartiets egen kontur tar vid.
  const skal = formaB(KONTUR), skalB = (p) => {
    const k = (p[1] + hb[1]) / (2 * hb[1]), bort = steg3((Math.abs(p[0]) - 0.05) / 0.05) * steg3((k - 0.86) / 0.1), a = formaB(0)(p), b = skal(p);
    return b.map((x, i) => x + (a[i] - x) * 1.6 * bort);
  };
  const bal = del(ladaGeo(hb, rb, formaB(0)), tyg, ladaGeo(hb, rb, skalB));
  bal.position.set(mitt[0], mitt[1], mitt[2]);
  ov.add(medMonster(bal));
  // axelpartiet binder ihop halsen med armarna, så att axlarna sluttar mjukt utan skåra
  for (const s of [-1, 1]) {
    const [ax, ay, az] = L.figur.axel[s > 0 ? 'V' : 'H'];
    ov.add(medMonster(mellan([s * 0.045, ay + 0.02, -0.02], [ax, ay, az], 0.05, 0.0525 * K.armR, tyg, KONTUR)));
  }
  const yta = (x, y) => mitt[2] + formaB(0)([x, y - mitt[1], hb[2]])[2];       // bålens framsida i världen

  const hals = kapsel(K.halsR + 0.001, K.halsR - 0.001, 0.11, toon(F.hudSkugga), KONTUR);
  hals.position.set(0, 0.2, -0.008);
  ov.add(hals);
  const krage = (radie, tjock, y, mat) => {
    const k = del(new THREE.TorusGeometry(radie, tjock, 10, 28), mat, new THREE.TorusGeometry(radie, tjock + KONTUR, 10, 28));
    k.position.set(0, y, 0.004); k.rotation.x = Math.PI / 2 + 0.42; ov.add(k);
  };
  if (P.overdel === 'tröja') krage(K.halsR + 0.019, 0.0165, 0.212, detalj);
  if (P.overdel === 't-shirt') krage(K.halsR + 0.019, 0.0085, 0.208, detalj);
  if (P.overdel === 'huvtröja') {
    krage(K.halsR + 0.014, 0.017, 0.212, tyg);
    const huva = boll([0.105, 0.085, 0.07], tyg, KONTUR); huva.position.set(0, 0.2, -0.085); ov.add(huva);
    for (const s of [-1, 1]) ov.add(mellan([s * 0.028, 0.19, yta(s * 0.028, 0.19) + 0.004], [s * 0.032, 0.095, yta(s * 0.032, 0.095) + 0.005], 0.0045, 0.0045, toon('#f3f1ec'), 0.002));
    const ficka = lada([0.085, 0.048, 0.012], 0.012, detalj, KONTUR * 0.7); ficka.position.set(0, -0.2, yta(0, -0.2) - 0.004); ov.add(ficka);
  }
  if (P.overdel === 'skjorta') {
    for (const s of [-1, 1]) {                             // kragsnibbar
      const snibb = lada([0.034, 0.017, 0.006], 0.006, detalj, KONTUR * 0.7);
      snibb.position.set(s * 0.034, 0.196, yta(s * 0.034, 0.196) + 0.006); snibb.rotation.z = s * -0.5; ov.add(snibb);
    }
    const knappMat = toon(F.overdelDetalj);
    for (let i = 0; i < 5; i++) { const y = 0.13 - i * 0.095, kn = boll(0.007, knappMat, 0.0018); kn.position.set(0, y, yta(0, y) + 0.003); kn.scale.z = 0.5; ov.add(kn); }
  }
  if (P.hangslen) byggHangslen(ov, yta, P.hangslen, toon(F.hangslen));

  // höft och ben
  const under = toon(F.underdel), hoftB = K.balB * K.hoft * 0.98, benX = hoftB * 0.5, bR = K.benR;
  const hoft = lada([hoftB, 0.078, K.balD * 0.94], 0.062, under, KONTUR); hoft.position.set(0, -0.425, -0.035); g.add(hoft);
  // I rullstol sitter tecknaren: låren går framåt från höften och underbenen rakt ned.
  const sitter = !!L.rullstol, lar = 0.36 * K.benL, under2 = 0.345 * K.benL;
  const yHoft = -0.46, yKna = sitter ? yHoft - 0.03 : yHoft - lar, yFot = yKna - under2;
  let golv = yFot - 0.078;
  // en kjol täcker låren när tecknaren sitter (cylinderkjolen ritas bara stående)
  const benTyg = P.underdel === 'byxor' ? under : hudMat, larTyg = sitter && P.underdel === 'kjol' ? under : benTyg;
  for (const s of [-1, 1]) {
    const h0 = [s * benX, yHoft, -0.035];
    const k0 = sitter ? [s * (benX + 0.012), yKna, -0.035 + lar] : [s * (benX + 0.008), yKna, -0.028];
    const f0 = sitter ? [s * (benX + 0.016), yFot, -0.035 + lar + 0.02] : [s * (benX + 0.014), yFot, -0.04];
    g.add(mellan(h0, k0, 0.074 * bR, 0.056 * bR, larTyg, KONTUR), mellan(k0, f0, 0.054 * bR, 0.041 * bR, benTyg, KONTUR));
    if (P.underdel === 'shorts') g.add(mellan(h0, V.lerp(h0, k0, 0.42), 0.08 * bR, 0.071 * bR, under, KONTUR));
    const sko = byggSko(L); sko.position.set(f0[0], f0[1], f0[2]); sko.rotation.y = s * 0.2; g.add(sko);
  }
  let rullstol = null;
  if (sitter) {
    rullstol = byggRullstol(L, { hoftB, yHoft, yFot, framKna: -0.035 + lar, benX });
    g.add(rullstol.grupp);
    golv = Math.min(golv, rullstol.golv);
  }
  if (P.underdel === 'kjol' && !sitter) {
    const hK = 0.39 * K.benL, r0 = hoftB * 1.0, r1 = hoftB * 1.34;
    const kjol = del(new THREE.CylinderGeometry(r0, r1, hK, 30), under, new THREE.CylinderGeometry(r0 + KONTUR, r1 + KONTUR, hK + KONTUR, 30));
    kjol.position.set(0, -0.37 - hK / 2, -0.035); kjol.scale.z = Math.min(1, (K.balD * 1.05) / hoftB); g.add(kjol);
  }
  const skugga = new THREE.Mesh(new THREE.CircleGeometry(0.34, 36), new THREE.MeshBasicMaterial({ color: 0x1c2340, transparent: true, opacity: 0.13, depthWrite: false }));
  skugga.rotation.x = -Math.PI / 2; skugga.scale.y = 0.5; skugga.position.set(0, golv + 0.002, 0.02); g.add(skugga);
  return { grupp: g, ov, golv, rullstol: rullstol && rullstol.grupp };
}

/**
 * Hängslen framtill på bålen, och bröstlapp för hängselbyxor. yta(x, y) är bålens framsida. Remmarna
 * läggs i korta bitar tätt mot tyget, så att de följer bröst och mage och inte når händerna.
 */
function byggHangslen(ov, yta, typ, mat) {
  const byxor = typ === 'hängselbyxor', metall = toon('#d9b65a'), lappY = 0.02;
  const slut = byxor ? lappY : -0.36, N = byxor ? 5 : 10;
  const x = (y) => 0.072 + 0.012 * (y - slut) / (0.185 - slut);
  for (const s of [-1, 1]) {
    const punkt = (i) => { const y = 0.185 + (slut - 0.185) * i / N; return [s * x(y), y, yta(s * x(y), y) - 0.002]; };
    for (let i = 0; i < N; i++) ov.add(mellan(punkt(i), punkt(i + 1), 0.0115, 0.0115, mat, 0.002));
    const y = byxor ? lappY - 0.012 : -0.3, kn = boll(0.0125, metall, 0.002);
    kn.position.set(s * x(y), y, yta(s * x(y), y) + 0.011); kn.scale.z = 0.5; ov.add(kn);
  }
  if (!byxor) return;
  // Bröstlappen är en lådas framsida som dras till bålens yta, från lappY ned till byxlinningen.
  const h = [0.098, 0.2, 0.01], mittY = lappY - h[1];
  const forma = (p) => [p[0], p[1], p[2] + yta(p[0], p[1] + mittY) - 0.002];
  const lapp = del(ladaGeo(h, 0.009, forma), mat, ladaGeo(h.map((v) => v + 0.0032), 0.011, forma));
  lapp.position.set(0, mittY, 0); ov.add(lapp);
  const ficka = lada([0.048, 0.034, 0.006], 0.006, mat, 0.0026);
  ficka.position.set(0, -0.075, yta(0, -0.075) + 0.009); ov.add(ficka);
}

/*
 * En enkel rullstol i samma tecknade stil som kroppen. Den ligger under och bakom händernas
 * arbetsyta: hjulen står utanför händernas viloläge i sidled (vilaX) och bakom bålen,
 * armstöden slutar bakom händernas viloläge, och ryggstödet står bakom ryggen. Rullstolen
 * ändrar inga mått för armarna.
 */
const RULLSTOL = { ram: '#4a4f5c', dack: '#26242b', sits: '#2f3440', hjulR: 0.25 };
function byggRullstol(L, m) {
  const g = new THREE.Group(), K = L.kropp, vilaX = (L.matt && L.matt.vilaX) || 0.215;
  g.name = 'rullstol';
  const ram = toon(RULLSTOL.ram), dack = toon(RULLSTOL.dack), sits = toon(RULLSTOL.sits);
  const R = RULLSTOL.hjulR, hjulX = Math.max(m.hoftB + 0.06, vilaX + 0.075), bak = -0.035 - K.balD - 0.02;
  const hjulY = m.yHoft - 0.2, hjulZ = -0.16, sitsY = m.yHoft - 0.085;
  for (const s of [-1, 1]) {
    // drivhjul: däck och drivring, stående i y–z-planet vid höftens sida
    const hjul = del(new THREE.TorusGeometry(R, 0.016, 10, 40), dack, new THREE.TorusGeometry(R, 0.016 + KONTUR, 10, 40));
    hjul.position.set(s * hjulX, hjulY, hjulZ); hjul.rotation.y = Math.PI / 2; g.add(hjul);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, 0.006, 8, 36), ram);
    ring.position.set(s * (hjulX + 0.022), hjulY, hjulZ); ring.rotation.y = Math.PI / 2; g.add(ring);
    const nav = boll(0.022, ram, KONTUR); nav.position.set(s * hjulX, hjulY, hjulZ); g.add(nav);
    for (let i = 0; i < 3; i++) {                           // ekrar
      const a = (i / 3) * Math.PI;
      g.add(mellan([s * hjulX, hjulY - Math.sin(a) * R * 0.95, hjulZ - Math.cos(a) * R * 0.95],
        [s * hjulX, hjulY + Math.sin(a) * R * 0.95, hjulZ + Math.cos(a) * R * 0.95], 0.003, 0.003, ram));
    }
    // ram: sidorör från ryggstödet fram till fotstödet
    const sx = s * (m.hoftB + 0.02);
    g.add(mellan([sx, sitsY - 0.02, bak], [sx, sitsY - 0.02, m.framKna - 0.04], 0.011, 0.011, ram, KONTUR));
    g.add(mellan([sx, sitsY - 0.02, m.framKna - 0.04], [s * (m.benX + 0.03), m.yFot - 0.05, m.framKna + 0.02], 0.01, 0.01, ram, KONTUR));
    // ryggstödets rör med handtag
    g.add(mellan([sx, sitsY - 0.02, bak], [sx, m.yHoft + 0.33, bak - 0.03], 0.011, 0.011, ram, KONTUR));
    const handtag = mellan([sx, m.yHoft + 0.33, bak - 0.03], [sx, m.yHoft + 0.33, bak - 0.1], 0.013, 0.013, dack, KONTUR); g.add(handtag);
    // armstöd i höfthöjd, bakom händernas viloläge
    const armY = m.yHoft + 0.1, armX = s * (hjulX - 0.035);
    const arm = lada([0.018, 0.012, 0.09], 0.01, sits, KONTUR); arm.position.set(armX, armY, bak + 0.08); g.add(arm);
    g.add(mellan([armX, sitsY - 0.02, bak + 0.03], [armX, armY, bak + 0.03], 0.008, 0.008, ram));
    // fotstöd och små framhjul
    const fot = lada([0.05, 0.006, 0.05], 0.005, ram, KONTUR); fot.position.set(s * (m.benX + 0.03), m.yFot - 0.085, m.framKna + 0.04); g.add(fot);
    const litet = del(new THREE.TorusGeometry(0.045, 0.012, 8, 20), dack, new THREE.TorusGeometry(0.045, 0.012 + KONTUR, 8, 20));
    litet.position.set(sx, hjulY - R + 0.045, m.framKna - 0.02); litet.rotation.y = Math.PI / 2; g.add(litet);
  }
  // sits under låren och ryggstöd bakom bålen
  const sitsDyna = lada([m.hoftB + 0.01, 0.014, (m.framKna - bak) / 2], 0.012, sits, KONTUR);
  sitsDyna.position.set(0, sitsY, (m.framKna + bak) / 2 - 0.02); g.add(sitsDyna);
  const rygg = lada([m.hoftB + 0.01, 0.13, 0.012], 0.012, sits, KONTUR);
  rygg.position.set(0, m.yHoft + 0.15, bak - 0.012); rygg.rotation.x = -0.08; g.add(rygg);
  return { grupp: g, golv: hjulY - R - 0.016 };
}

/** En sko med fotleden i origo och tårna mot +z. */
function byggSko(L) {
  const g = new THREE.Group(), F = L.farg, typ = L.plagg.skor, s = (L.kropp.benR + 1) / 2;
  const hudMat = toon(F.hud), skoMat = toon(F.skor), sula = toon(F.sula);
  const fot = (h, mat, y, z) => { const d = lada(h, Math.min(h[1] * 0.95, 0.03), mat, KONTUR); d.position.set(0, y, z); g.add(d); return d; };
  if (typ === 'sneakers' || typ === 'kängor') {
    fot([0.046 * s, 0.034, 0.118], skoMat, -0.036, 0.05);
    fot([0.05 * s, 0.012, 0.124], typ === 'kängor' ? toon(KONTURFARG) : sula, -0.07, 0.05);
    const ta = boll([0.04 * s, 0.02, 0.035], typ === 'kängor' ? skoMat : sula, 0); ta.position.set(0, -0.04, 0.14); g.add(ta);
    if (typ === 'kängor') g.add(mellan([0, -0.03, 0], [0, 0.1, 0.002], 0.052 * s, 0.05 * s, skoMat, KONTUR));
  } else {
    fot([0.042 * s, 0.024, 0.11], hudMat, -0.042, 0.05);
    for (let i = 0; i < 5; i++) { const t = boll(0.0105 - i * 0.0008, hudMat, KONTUR * 0.6); t.position.set((0.03 - i * 0.015) * s, -0.05, 0.158 - Math.abs(i - 1) * 0.006); g.add(t); }
    if (typ === 'sandaler') {
      fot([0.047 * s, 0.008, 0.12], skoMat, -0.072, 0.05);
      for (const z of [0.1, 0.02]) fot([0.049 * s, 0.012, 0.014], skoMat, -0.026, z);
    }
  }
  return g;
}

/**
 * Luta och vrid överkroppen kring höften efter kroppsläget kl { luta, vrid } (samma vridpunkt
 * som motorns kroppAxel, så att axlarna och armarna möts). delar är grupperna som ska följa
 * med: överkroppen och huvudets fäste. Utan kl står de rakt.
 */
export function stallOverkropp(delar, kl, figur) {
  const luta = kl ? kl.luta || 0 : 0, vrid = kl ? kl.vrid || 0 : 0;
  for (const o of delar) {
    if (luta || vrid) {
      const P = new THREE.Vector3(0, figur.axel.H[1] - KROPP_HOFT, 0);
      o.rotation.set(0, vrid, luta, 'YXZ');
      o.position.copy(P).sub(P.clone().applyEuler(o.rotation));
    } else { o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); }
  }
}
