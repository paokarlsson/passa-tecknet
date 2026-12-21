/* Teckenmotorns teckning: en tecknad 3D-figur byggd av rundade former.
 * Figuren, kläderna och färgerna är gjorda för det här projektet.
 * three.js används bara som ritverktyg (WebGL). */
import * as THREE from './vendor/three.module.min.js';

const T = window.Tecken, U = window.TeckenUtseende;
const { V, FIG, HAND } = T;
const KONTURFARG = '#2a2136';
const KONTUR = 0.0042, KONTUR_HAND = 0.0027, VECK_L = 0.03;

// ------------------------------------------------------------------ material
function trappa() {                       // ljussteg för tecknad skuggning
  const tex = new THREE.DataTexture(new Uint8Array([150, 208, 255, 255]), 4, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const steg = trappa();
const toon = (farg) => new THREE.MeshToonMaterial({ color: farg, gradientMap: steg });
const toonVertex = () => new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: steg, vertexColors: true });
const plan = (farg) => new THREE.MeshBasicMaterial({ color: farg });
const konturMat = new THREE.MeshBasicMaterial({ color: KONTURFARG, side: THREE.BackSide });
const klot = new THREE.SphereGeometry(1, 28, 20);

// ------------------------------------------------------------------ geometri
function geo(pos, nor, idx, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (col && col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
/** Kapsel längs +y från 0 till len. ton = [ryggfärg, insidefärg] ger tvåfärgad hud. */
function kapselGeo(r0, r1, len, ton) {
  const seg = 20, ring = 7, rader = [];
  for (let i = 0; i <= ring; i++) { const a = -Math.PI / 2 + (i / ring) * Math.PI / 2; rader.push([Math.sin(a) * r0, Math.cos(a) * r0, Math.sin(a), Math.cos(a)]); }
  for (let i = 0; i <= ring; i++) { const a = (i / ring) * Math.PI / 2; rader.push([len + Math.sin(a) * r1, Math.cos(a) * r1, Math.sin(a), Math.cos(a)]); }
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  rader.forEach(([y, r, ny, nr]) => {
    for (let j = 0; j <= seg; j++) {
      const ph = (j / seg) * 2 * Math.PI, cx = Math.cos(ph), sz = Math.sin(ph);
      pos.push(cx * r, y, sz * r); nor.push(cx * nr, ny, sz * nr);
      if (ton) { c.copy(ton[0]).lerp(ton[1], THREE.MathUtils.smoothstep(sz * nr, -0.15, 0.5)); col.push(c.r, c.g, c.b); }
    }
  });
  for (let i = 0; i < rader.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + 1, c2 = a + seg + 1, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  return geo(pos, nor, idx, col);
}
/** Rundad låda med halvmåtten h och hörnradien r. forma(p) kan dra i punkterna. */
function ladaGeo(h, r, forma, ton) {
  const N = 12, pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  const sidor = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];   // [k, u, v, tecken]
  for (const [k, u, v, s] of sidor) {
    const bas = pos.length / 3;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const p = [0, 0, 0];
      p[k] = s * h[k]; p[u] = -h[u] + 2 * h[u] * i / N; p[v] = -h[v] + 2 * h[v] * j / N;
      const q = p.map((x, a) => Math.max(-(h[a] - r), Math.min(h[a] - r, x)));
      const n = V.norm(V.sub(p, q));
      let ut = V.mad(q, n, r);
      if (forma) ut = forma(ut, n);
      pos.push(ut[0], ut[1], ut[2]); nor.push(n[0], n[1], n[2]);
      if (ton) { c.copy(ton[0]).lerp(ton[1], THREE.MathUtils.smoothstep(n[2], -0.1, 0.55)); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = bas + j * (N + 1) + i, b = a + 1, c2 = a + N + 1, d = c2 + 1;
      idx.push(a, b, c2, b, d, c2);
    }
  }
  const g = geo(pos, nor, idx, col);
  if (forma) g.computeVertexNormals();
  return g;
}
/** En del av ett klot (enhetsradie), med möjlighet att dra i punkterna. */
function klotDel(phi0, phiL, th0, thL, forma, segB, segH) {
  const g = new THREE.SphereGeometry(1, segB || 32, segH || 20, phi0, phiL, th0, thL);
  if (forma) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = forma([p.getX(i), p.getY(i), p.getZ(i)]); p.setXYZ(i, q[0], q[1], q[2]); }
    // klotets egna normaler behålls: formändringen är liten, och ytan får ingen söm
  }
  return g;
}
/** En del med kontur: själva formen och ett något större, mörkt skal bakom. */
function del(g, mat, konturGeo) {
  const grupp = new THREE.Group();
  grupp.add(new THREE.Mesh(g, mat));
  if (konturGeo) grupp.add(new THREE.Mesh(konturGeo, konturMat));
  return grupp;
}
const kapsel = (r0, r1, len, mat, o, ton) => del(kapselGeo(r0, r1, len, ton), mat, o ? kapselGeo(r0 + o, r1 + o, len) : null);
/** Ett klot med kontur, skalat till radierna r (tal eller [x,y,z]). */
function boll(r, mat, o, g) {
  const R = typeof r === 'number' ? [r, r, r] : r, grupp = new THREE.Group();
  const m = new THREE.Mesh(g || klot, mat); m.scale.set(R[0], R[1], R[2]); grupp.add(m);
  if (o) { const k = new THREE.Mesh(g || klot, konturMat); k.scale.set(R[0] + o, R[1] + o, R[2] + o); grupp.add(k); }
  return grupp;
}
const lada = (h, r, mat, o, forma) => del(ladaGeo(h, r, forma), mat, o ? ladaGeo(h.map((x) => x + o), r + o, forma) : null);

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** Ställ en del i punkten a med y-axeln längs dir och z-axeln mot nrm. */
function stall(obj, a, dir, nrm) {
  _y.set(dir[0], dir[1], dir[2]).normalize();
  if (nrm) _z.set(nrm[0], nrm[1], nrm[2]);
  else { _z.set(0, 0, 1); if (Math.abs(_y.z) > 0.92) _z.set(1, 0, 0); }
  _x.crossVectors(_y, _z).normalize();
  _z.crossVectors(_x, _y).normalize();
  _m.makeBasis(_x, _y, _z);
  obj.quaternion.setFromRotationMatrix(_m);
  obj.position.set(a[0], a[1], a[2]);
}
/** En fast kapsel mellan två punkter. */
function mellan(a, b, r0, r1, mat, o) {
  const d = V.sub(b, a), k = kapsel(r0, r1, V.len(d), mat, o);
  stall(k, a, V.norm(d));
  return k;
}

// ------------------------------------------------------------------ händer och armar
function byggHand(L) {
  const S = FIG.handskala, F = L.farg, K = L.kropp;
  const ton = [new THREE.Color(F.hud), new THREE.Color(F.hudLjus)];
  const hud = toonVertex(), nagelMat = toon(F.nagel);
  const h = { grupp: new THREE.Group(), finger: [], tum: [] };
  // handflatan: smalare mot handleden
  const hx = 0.0415 * S, hy = 0.0475 * S, hz = 0.0128 * S, r = 0.0118 * S;
  const forma = (o) => (p) => {
    const k = (p[1] + hy) / (2 * hy);                       // 0 vid handleden, 1 vid knogarna
    return [p[0] * (0.72 + 0.28 * k) * (1 + o / hx), (p[1] + hy * 0.99) * (1 + o / hy) - o * 0.5, p[2] * (1 + o / hz) * (1.1 - 0.12 * k)];
  };
  h.flata = del(ladaGeo([hx, hy, hz], r, forma(0), ton), hud, ladaGeo([hx, hy, hz], r, forma(KONTUR_HAND)));
  h.grupp.add(h.flata);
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
  }
  for (let j = 0; j < 3; j++) {
    const d = kapsel(HAND.tumR[j] * S, HAND.tumR[j + 1] * S, HAND.tumL[j] * S, hud, KONTUR_HAND, ton);
    if (j === 2) nagel(d, HAND.tumL[2] * S, HAND.tumR[3] * S);
    h.tum.push(d); h.grupp.add(d);
  }
  h.veck = kapsel(0.0122 * S, 0.0112 * S, VECK_L, hud, KONTUR_HAND, ton);
  h.handled = kapsel(0.026 * S, 0.027 * S, 0.05, toon(F.hud), KONTUR_HAND);
  h.handled.scale.z = 0.72;                                 // handleden är bredare än den är tjock
  // arm: lång ärm med mansch, eller kort ärm och bar arm
  const a = K.armR, tyg = toon(F.overdel), kort = L.plagg.overdel === 't-shirt';
  h.underLen = FIG.underarm - 0.05;
  h.overarm = kapsel(0.057 * a, 0.047 * a, FIG.overarm, kort ? toon(F.hud) : tyg, KONTUR);
  h.underarm = kapsel((kort ? 0.042 : 0.046) * a, (kort ? 0.031 : 0.036) * a, h.underLen + (kort ? 0.012 : 0), kort ? toon(F.hud) : tyg, KONTUR);
  h.grupp.add(h.overarm, h.underarm, h.handled, h.veck);
  if (kort) { h.arm = kapsel(0.061 * a, 0.055 * a, FIG.overarm * 0.46, tyg, KONTUR); h.grupp.add(h.arm); }
  else { h.mansch = kapsel(0.0385 * a, 0.0385 * a, 0.012, toon(F.overdelDetalj), KONTUR); h.grupp.add(h.mansch); }
  return h;
}

// ------------------------------------------------------------------ bål, ben och skor
function byggKropp(L) {
  const g = new THREE.Group(), K = L.kropp, F = L.farg, P = L.plagg;
  // C5: överkroppen (bål, hals, kragar, knappar) ligger i en egen grupp som lutas och vrids kring höften.
  const ov = new THREE.Group(); g.add(ov);
  const tyg = toon(F.overdel), detalj = toon(F.overdelDetalj), hudMat = toon(F.hud);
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
  const bal = del(ladaGeo(hb, rb, formaB(0)), tyg, ladaGeo(hb, rb, formaB(KONTUR)));
  bal.position.set(mitt[0], mitt[1], mitt[2]);
  ov.add(bal);
  const yta = (x, y) => mitt[2] + formaB(0)([x, y - mitt[1], hb[2]])[2];       // bålens framsida i världen

  const hals = kapsel(K.halsR + 0.001, K.halsR - 0.001, 0.11, toon(F.hudSkugga), KONTUR);
  hals.position.set(0, 0.2, -0.008);
  ov.add(hals);
  const krage = (radie, tjock, y, mat) => {
    const k = del(new THREE.TorusGeometry(radie, tjock, 10, 28), mat, new THREE.TorusGeometry(radie, tjock + KONTUR, 10, 28));
    k.position.set(0, y, -0.006); k.rotation.x = Math.PI / 2 - 0.18; ov.add(k);
  };
  if (P.overdel === 'tröja') krage(K.halsR + 0.01, 0.0135, 0.214, detalj);
  if (P.overdel === 't-shirt') krage(K.halsR + 0.017, 0.008, 0.207, detalj);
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

  // höft och ben
  const under = toon(F.underdel), hoftB = K.balB * K.hoft * 0.98, benX = hoftB * 0.5, bR = K.benR;
  const hoft = lada([hoftB, 0.078, K.balD * 0.94], 0.062, under, KONTUR); hoft.position.set(0, -0.425, -0.035); g.add(hoft);
  // K6: i rullstol sitter tecknaren: låren går framåt från höften och underbenen rakt ned.
  const sitter = !!L.rullstol, lar = 0.36 * K.benL, under2 = 0.345 * K.benL;
  const yHoft = -0.46, yKna = sitter ? yHoft - 0.03 : yHoft - lar, yFot = sitter ? yKna - under2 : yKna - under2;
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

/* K6: en enkel rullstol i samma tecknade stil som kroppen. Den ligger under och bakom
 * händernas arbetsyta: hjulen står utanför händernas viloläge i sidled (vilaX) och bakom
 * bålen, armstöden slutar bakom händernas viloläge, och ryggstödet står bakom ryggen.
 * Rullstolen ändrar inga mått för armarna (los().matt) och rör inte IK. */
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
    fot([0.05 * s, 0.012, 0.124], typ === 'kängor' ? toon('#2a2136') : sula, -0.07, 0.05);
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

// ------------------------------------------------------------------ huvud
// Duken för munnen: 84 x 67 mm, 4 bildpunkter per mm. Munnens mitt ligger 40 % ner.
const MUN = { vinkelB: 1.05, vinkelH: 0.64, mmB: 84, mmH: 67, px: 4, mittY: 0.4 };
// Duken för ansiktets fasta detaljer (rynkor, skägg, ögonfransar).
const DETALJ = { phi: 2.3, th0: 0.42, th1: 2.82, px: 230 };

function byggHuvud(L) {
  const R = FIG.huvudR, A = L.ansikte, F = L.farg, P = L.plagg;
  const hv = new THREE.Group();
  hv.position.set(FIG.huvud[0], FIG.huvud[1], FIG.huvud[2]);
  hv.scale.setScalar(FIG.huvudSkala);
  // ansiktsform: bredd och käke (p är en punkt på enhetsklotet)
  const bredd = (y) => (1 + A.bredd) * (y < 0 ? 1 + A.kake * Math.sin(Math.min(1, -y) * Math.PI * 0.62) : 1);
  const forma = (p) => [p[0] * bredd(p[1]), p[1], p[2]];
  const skalle = new THREE.Mesh(klotDel(0, Math.PI * 2, 0, Math.PI, forma, 44, 30), toon(F.hud)); skalle.scale.set(R[0], R[1], R[2]);
  const skal = new THREE.Mesh(skalle.geometry, konturMat); skal.scale.set(R[0] + KONTUR, R[1] + KONTUR, R[2] + KONTUR);
  hv.add(skalle, skal);
  /** z på ansiktets yta i punkten (x, y), i meter från huvudets mitt. */
  const pa = (x, y) => R[2] * Math.sqrt(Math.max(0, 1 - (x / (R[0] * bredd(y / R[1]))) ** 2 - (y / R[1]) ** 2));
  const ansikte = { ogon: [], bryn: [] };

  const taktHar = ['page', 'långt', 'afro', 'lockigt'].includes(P.har) || P.huvudbonad === 'sjal';
  for (const s of [-1, 1]) {
    if (!taktHar) { const ora = boll([0.013, 0.025, 0.014], toon(F.hudSkugga), KONTUR); ora.position.set(s * R[0] * 0.99 * bredd(0), -0.004, -0.012); hv.add(ora); }
    const ex = s * 0.034, ey = 0.013, og = A.oga;
    const oga = new THREE.Group(); oga.position.set(ex, ey, pa(ex, ey) - 0.001);
    const vita = new THREE.Mesh(klot, plan('#fffdf8')); vita.scale.set(0.0118 * og, 0.0142 * og, 0.004);
    const rand = new THREE.Mesh(klot, plan(KONTURFARG)); rand.scale.set(0.0132 * og, 0.0156 * og, 0.0032);
    const pupill = new THREE.Mesh(klot, plan(KONTURFARG)); pupill.scale.set(0.0078 * og, 0.0102 * og, 0.003); pupill.position.z = 0.0026;
    const blank = new THREE.Mesh(klot, plan('#ffffff')); blank.scale.set(0.0024, 0.0028, 0.0015); blank.position.set(-0.0026, 0.004, 0.0052);
    oga.add(rand, vita, pupill, blank);
    pupill.userData.bas = { x: pupill.position.x, y: pupill.position.y }; blank.userData.bas = { x: blank.position.x, y: blank.position.y };
    hv.add(oga); ansikte.ogon.push([oga, blank, pupill]);
    const bryn = new THREE.Mesh(kapselGeo(A.brynR * 1.06, A.brynR * 0.86, 0.026), plan(F.bryn));
    bryn.position.set(s * 0.022, ey + 0.027 * (0.9 + 0.1 * og), pa(s * 0.034, ey + 0.03) + 0.001);
    bryn.rotation.z = s * -(Math.PI / 2 + 0.03);
    bryn.userData.y0 = bryn.position.y;
    bryn.userData.x0 = bryn.position.x; bryn.userData.rz0 = bryn.rotation.z; bryn.userData.s = s;
    hv.add(bryn); ansikte.bryn.push(bryn);
    const kx = s * 0.057, ky = -0.03, kz = pa(kx, ky);
    const ut = new THREE.Vector3(kx / R[0] ** 2, ky / R[1] ** 2, kz / R[2] ** 2).normalize();
    const kind = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 20), new THREE.MeshBasicMaterial({ color: F.kind, transparent: true, opacity: A.kind, depthWrite: false }));
    kind.position.set(kx, ky, kz).addScaledVector(ut, 0.0016);
    kind.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ut);
    hv.add(kind);
  }
  const nasa = new THREE.Mesh(klot, toon(F.hudSkugga)); nasa.scale.set(0.0105, 0.012, 0.012); nasa.position.set(0, -0.016, pa(0, -0.016) - 0.001);
  hv.add(nasa);

  // fasta ansiktsdetaljer på en duk över ansiktet
  if (A.rynkor || A.fransar || A.skagg !== 'inget') {
    const B = Math.round(DETALJ.phi * DETALJ.px), H = Math.round((DETALJ.th1 - DETALJ.th0) * DETALJ.px);
    const duk = document.createElement('canvas'); duk.width = B; duk.height = H;
    ritaDetaljer(duk.getContext('2d'), B, H, L, bredd);
    const tex = new THREE.CanvasTexture(duk); tex.colorSpace = THREE.SRGBColorSpace;
    const hinna = new THREE.Mesh(klotDel(Math.PI / 2 - DETALJ.phi / 2, DETALJ.phi, DETALJ.th0, DETALJ.th1 - DETALJ.th0, forma, 40, 30),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    hinna.scale.set(R[0] * 1.004, R[1] * 1.004, R[2] * 1.004);
    hv.add(hinna);
  }
  // munnen ritas på en egen liten duk
  const duk = document.createElement('canvas'); duk.width = MUN.mmB * MUN.px; duk.height = MUN.mmH * MUN.px;
  const tex = new THREE.CanvasTexture(duk); tex.colorSpace = THREE.SRGBColorSpace;
  const mitt = Math.acos(-0.056 / R[1]);
  const hinna = new THREE.Mesh(klotDel(Math.PI / 2 - MUN.vinkelB / 2, MUN.vinkelB, mitt - MUN.vinkelH * MUN.mittY, MUN.vinkelH, forma, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  hinna.scale.set(R[0] * 1.007, R[1] * 1.007, R[2] * 1.007);
  hinna.renderOrder = 2;
  hv.add(hinna);
  ansikte.mun = { ctx: duk.getContext('2d'), tex, nyckel: '', farg: { linje: F.mun, lapp: F.lapp } };

  if (A.glasogon) {
    const mat = toon(F.glas), z = pa(0.035, 0.013) + 0.013;
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0235, 0.0024, 8, 28), mat); ring.position.set(s * 0.036, 0.012, z); hv.add(ring);
      const glas = new THREE.Mesh(new THREE.CircleGeometry(0.0225, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.14, depthWrite: false })); glas.position.copy(ring.position); hv.add(glas);
      hv.add(mellan([s * 0.059, 0.014, z], [s * R[0] * 0.98 * bredd(0), 0.01, -0.005], 0.002, 0.002, mat));
    }
    hv.add(mellan([-0.0125, 0.016, z], [0.0125, 0.016, z], 0.0022, 0.0022, mat));
  }
  byggHar(hv, L, forma);
  byggHuvudbonad(hv, L, forma);
  return { grupp: hv, ansikte };
}

/** Rynkor, ögonfransar och skägg. Ritas en gång per utseende. */
function ritaDetaljer(c, B, H, L, bredd) {
  const R = FIG.huvudR, A = L.ansikte, F = L.farg;
  const P = (x, y) => {                                   // meter på ansiktet -> bildpunkt
    const th = Math.acos(Math.max(-1, Math.min(1, y / R[1])));
    const ph = Math.acos(Math.max(-1, Math.min(1, -x / (R[0] * bredd(y / R[1]) * Math.sin(th)))));
    return [(ph - (Math.PI / 2 - DETALJ.phi / 2)) * DETALJ.px, (th - DETALJ.th0) * DETALJ.px];
  };
  const bana = (pts, slut) => { c.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); if (slut) c.closePath(); };
  const mjuk = (a, m, b) => { const p = P(a[0], a[1]), q = P(m[0], m[1]), r = P(b[0], b[1]); c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(q[0], q[1], r[0], r[1]); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (A.skagg !== 'inget') {
    c.fillStyle = F.har; c.strokeStyle = F.har;
    if (A.skagg === 'mustasch') {
      bana([[-0.032, -0.047], [-0.02, -0.036], [0, -0.033], [0.02, -0.036], [0.032, -0.047], [0.016, -0.045], [0, -0.042], [-0.016, -0.045]], true); c.fill(); c.lineWidth = 3; c.stroke();
    } else {
      c.globalAlpha = A.skagg === 'stubb' ? 0.3 : 1;
      const ytter = [[-0.09, 0.012], [-0.093, -0.02], [-0.086, -0.055], [-0.066, -0.088], [-0.036, -0.106], [0, -0.111], [0.036, -0.106], [0.066, -0.088], [0.086, -0.055], [0.093, -0.02], [0.09, 0.012]];
      const inner = [[0.078, 0.008], [0.066, -0.03], [0.046, -0.044], [0.026, -0.036], [0, -0.032], [-0.026, -0.036], [-0.046, -0.044], [-0.066, -0.03], [-0.078, 0.008]];
      bana(ytter.concat(inner), true); c.fill(); c.lineWidth = 2; c.stroke();
      c.globalAlpha = 1;
    }
  }
  if (A.rynkor) {
    c.strokeStyle = F.hudSkugga; c.lineWidth = 2.2; c.globalAlpha = 0.95;
    for (const y of [0.064, 0.077]) { mjuk([-0.04, y - 0.003], [0, y + 0.004], [0.04, y - 0.003]); c.stroke(); }
    for (const s of [-1, 1]) {
      mjuk([s * 0.017, -0.022], [s * 0.034, -0.034], [s * 0.037, -0.06]); c.stroke();             // från näsan mot mungipan
      for (const d of [-0.007, 0, 0.007]) { bana([[s * 0.056, 0.012 + d * 0.4], [s * 0.068, 0.012 + d * 1.6]]); c.stroke(); }   // vid ögonvrån
      mjuk([s * 0.022, -0.006], [s * 0.034, -0.012], [s * 0.046, -0.006]); c.stroke();            // under ögat
    }
    c.globalAlpha = 1;
  }
  if (A.fransar) {
    c.strokeStyle = KONTURFARG; c.lineWidth = 3;
    for (const s of [-1, 1]) {
      mjuk([s * 0.022, 0.02], [s * 0.035, 0.034], [s * 0.048, 0.021]); c.stroke();
      bana([[s * 0.047, 0.022], [s * 0.054, 0.029]]); c.stroke();
    }
  }
}

function byggHar(hv, L, forma) {
  const R = FIG.huvudR, F = L.farg, typ = L.plagg.har, bonad = L.plagg.huvudbonad;
  if (bonad === 'sjal') return;
  const mat = toon(F.har), under = !['ingen', 'pannband'].includes(bonad);       // under en mössa syns bara håret nedanför
  /** En kalott över hjässan. skala gånger huvudets radier, vidd i radianer från toppen, lutning bakåt. */
  const kalott = (skala, vidd, lut, m) => {
    const g = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, vidd), grupp = new THREE.Group();
    const a = new THREE.Mesh(g, m || mat); a.scale.set(R[0] * skala[0], R[1] * skala[1], R[2] * skala[2]);
    const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * skala[0] + KONTUR, R[1] * skala[1] + KONTUR, R[2] * skala[2] + KONTUR);
    grupp.add(a, b); grupp.rotation.x = lut; hv.add(grupp); return grupp;
  };
  /** Hår som faller bakom och vid sidorna av huvudet, ner till en viss vinkel. */
  const fall = (skala, th0, th1, opp) => {
    const g = klotDel(Math.PI / 2 + opp, 2 * Math.PI - 2 * opp, th0, th1 - th0, null, 36, 16), grupp = new THREE.Group();
    const a = new THREE.Mesh(g, mat); a.scale.set(R[0] * skala, R[1] * skala, R[2] * skala); a.material = new THREE.MeshToonMaterial({ color: F.har, gradientMap: steg, side: THREE.DoubleSide });
    const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * skala + KONTUR, R[1] * skala + KONTUR, R[2] * skala + KONTUR);
    grupp.add(a, b); hv.add(grupp); return grupp;
  };
  const lockar = (antal, radie, r, vidd, lut) => {         // små klot i en spiral över hjässan
    const grupp = new THREE.Group();
    for (let i = 0; i < antal; i++) {
      const th = Math.acos(1 - (i + 0.5) / antal * (1 - Math.cos(vidd))), ph = i * 2.39996;
      const b = boll(r * (0.9 + 0.2 * ((i * 7) % 5) / 4), mat, KONTUR);
      b.position.set(Math.sin(th) * Math.cos(ph) * R[0] * radie, Math.cos(th) * R[1] * radie, Math.sin(th) * Math.sin(ph) * R[2] * radie);
      grupp.add(b);
    }
    grupp.rotation.x = lut; hv.add(grupp);
  };
  const bakat = hv.userData.harBak = [];
  if (!under) {
    if (typ === 'kort' || typ === 'hästsvans' || typ === 'knut') kalott([1.055, 1.05, 1.07], 1.22, -0.5);
    if (typ === 'snagg') kalott([1.02, 1.02, 1.025], 1.3, -0.45);
    if (typ === 'page' || typ === 'långt') bakat.push(kalott([1.075, 1.06, 1.085], 1.22, -0.5));
    if (typ === 'lockigt') { kalott([1.05, 1.04, 1.06], 1.2, -0.5); lockar(46, 1.1, 0.03, 1.32, -0.52); }
    if (typ === 'afro') { kalott([1.3, 1.26, 1.3], 1.5, -0.56); lockar(34, 1.3, 0.042, 1.5, -0.56); }
  }
  if (typ === 'flint' || (under && ['kort', 'lockigt', 'afro', 'knut', 'hästsvans'].includes(typ))) fall(1.045, 1.0, 1.62, 1.15);
  // K4: långt hår och page-lugg skjuts bakåt med huvudUndan(...).harBak (kontroll.js).
  if (typ === 'page') bakat.push(fall(1.09, 0.35, 1.98, 0.86));
  if (typ === 'långt') {
    bakat.push(fall(1.09, 0.35, 2.05, 0.9));
    const bak = lada([0.1, 0.15, 0.03], 0.03, mat, KONTUR); bak.position.set(0, -0.17, -0.082); hv.add(bak); bakat.push(bak);
  }
  if (typ === 'knut' && !under) { const k = boll(0.04, mat, KONTUR); k.position.set(0, R[1] * 0.98, -R[2] * 0.52); hv.add(k); }
  if (typ === 'hästsvans') {
    hv.add(mellan([0, 0.045, -R[2] * 1.0], [0, -0.03, -R[2] * 1.42], 0.03, 0.026, mat, KONTUR), mellan([0, -0.03, -R[2] * 1.42], [0, -0.13, -R[2] * 1.3], 0.026, 0.014, mat, KONTUR));
  }
}

function byggHuvudbonad(hv, L, forma) {
  const R = FIG.huvudR, F = L.farg, typ = L.plagg.huvudbonad;
  if (typ === 'ingen') return;
  const mat = toon(F.huvudbonad), detalj = toon(F.huvudbonadDetalj);
  const kalott = (skala, vidd, lut, m) => {
    const g = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, vidd), grupp = new THREE.Group();
    const a = new THREE.Mesh(g, m || mat); a.scale.set(R[0] * skala[0], R[1] * skala[1], R[2] * skala[2]);
    const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * skala[0] + KONTUR, R[1] * skala[1] + KONTUR, R[2] * skala[2] + KONTUR);
    grupp.add(a, b); grupp.rotation.x = lut; hv.add(grupp); return grupp;
  };
  /** Ett band runt huvudet på höjden y (andel av huvudets höjd), lutat bakåt. */
  const band = (y, tjock, lut, m, vidga) => {
    const rr = Math.sqrt(1 - y * y) * (vidga || 1.06), grupp = new THREE.Group();
    const t = del(new THREE.TorusGeometry(R[0] * rr, tjock, 10, 40), m, new THREE.TorusGeometry(R[0] * rr, tjock + KONTUR, 10, 40));
    t.rotation.x = Math.PI / 2; t.scale.y = R[2] / R[0]; t.position.y = R[1] * y;
    grupp.add(t); grupp.rotation.x = lut; hv.add(grupp); return grupp;
  };
  if (typ === 'mössa') {
    kalott([1.09, 1.12, 1.1], 1.12, -0.3);
    band(0.44, 0.014, -0.3, detalj, 1.1);
    const boll1 = boll(0.03, detalj, KONTUR); boll1.position.set(0, R[1] * 1.14, -R[2] * 0.32); hv.add(boll1);
  }
  if (typ === 'keps') {
    kalott([1.07, 1.08, 1.085], 1.1, -0.3);
    const skarm = boll([0.074, 0.007, 0.062], mat, KONTUR); skarm.position.set(0, R[1] * 0.5, R[2] * 1.38); skarm.rotation.x = 0.16; hv.add(skarm);
    hv.userData.skarm = skarm;   // K4: fälls upp mot kullen med huvudUndan(...).skarm
    const knapp = boll(0.011, detalj, 0.002); knapp.position.set(0, R[1] * 1.07, -R[2] * 0.3); hv.add(knapp);
  }
  if (typ === 'hatt') {
    kalott([1.05, 1.2, 1.08], 1.08, -0.14);
    const H = U.HATT;   // samma mått som kollisionskapslarna (utseende.js)
    const bratte = del(new THREE.CylinderGeometry(H.bratteRtopp, H.bratteR, H.bratteTjock, 40), mat, new THREE.CylinderGeometry(H.bratteRtopp + KONTUR, H.bratteR + KONTUR, H.bratteTjock + KONTUR, 40));
    bratte.position.set(0, R[1] * H.bratteY, -0.004); bratte.rotation.x = -0.14; bratte.scale.z = 0.94; hv.add(bratte);
    hv.userData.bratte = bratte;   // K4: dras in med huvudUndan(...).bratte
    band(0.62, 0.011, -0.14, detalj, 1.0);
  }
  if (typ === 'pannband') band(0.56, 0.0115, -0.22, mat, 1.07);
  if (typ === 'turban') {
    kalott([1.13, 1.2, 1.16], 1.2, -0.36);
    for (const [y, lut] of [[0.5, -0.2], [0.62, -0.52], [0.74, -0.1]]) band(y, 0.019, lut, mat, 1.16);
  }
  if (typ === 'sjal') {
    kalott([1.085, 1.075, 1.1], 1.3, -0.5);
    const g = klotDel(Math.PI / 2 + 0.72, 2 * Math.PI - 1.44, 0.3, 2.3, null, 40, 20), fall = new THREE.Group();
    const a = new THREE.Mesh(g, new THREE.MeshToonMaterial({ color: F.huvudbonad, gradientMap: steg, side: THREE.DoubleSide })); a.scale.set(R[0] * 1.1, R[1] * 1.08, R[2] * 1.1);
    const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * 1.1 + KONTUR, R[1] * 1.08 + KONTUR, R[2] * 1.1 + KONTUR);
    fall.add(a, b); hv.add(fall);
    const hals = del(new THREE.CylinderGeometry(0.07, 0.125, 0.13, 30), mat, new THREE.CylinderGeometry(0.07 + KONTUR, 0.125 + KONTUR, 0.13, 30));
    hals.position.set(0, -R[1] - 0.045, -0.012); hv.add(hals);
  }
}

// ------------------------------------------------------------------ munnen
/** Rita munformen p (se MUNFORM i engine.js) på duken. Mått i millimeter. */
function ritaMun(c, p, farg) {
  const B = MUN.mmB, H = MUN.mmH;
  c.setTransform(MUN.px, 0, 0, MUN.px, 0, 0);
  c.clearRect(0, 0, B, H);
  const cx = B / 2, y0 = H * MUN.mittY;
  const hw = 27 * p.b, oppen = 34 * p.o, lyft = 3 * p.le, lapp = 1.9 * p.lt;
  const yh = y0 - lyft;                                  // mungipornas höjd
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (oppen < 1) {                                       // sluten mun: en linje
    c.beginPath(); c.moveTo(cx - hw, yh);
    c.bezierCurveTo(cx - hw * 0.5, y0 + lyft * 0.9, cx + hw * 0.5, y0 + lyft * 0.9, cx + hw, yh);
    c.strokeStyle = farg.linje; c.lineWidth = lapp; c.stroke();
  } else {
    const topp = y0 - oppen * p.up, botten = y0 + oppen * (1 - p.up);
    const cu = (topp - 0.25 * yh) / 0.75, cl = (botten - 0.25 * yh) / 0.75, kx = hw * p.k;
    const bana = () => {
      c.beginPath(); c.moveTo(cx - hw, yh);
      c.bezierCurveTo(cx - kx, cu, cx + kx, cu, cx + hw, yh);
      c.bezierCurveTo(cx + kx, cl, cx - kx, cl, cx - hw, yh);
      c.closePath();
    };
    bana(); c.fillStyle = '#4a1722'; c.fill();
    c.save(); bana(); c.clip();
    if (p.tu > 0.05) { c.beginPath(); c.ellipse(cx, botten - oppen * 0.08, hw * 0.62, oppen * 0.4 * Math.min(1, p.tu), 0, 0, 7); c.fillStyle = '#e8727a'; c.fill(); }
    if (p.ta > 0.05) { c.fillStyle = '#fffaf2'; c.fillRect(cx - hw, topp - 2, 2 * hw, 2 + oppen * Math.min(0.9, 0.2 + 0.65 * p.ta)); }
    c.restore();
    if (p.tu > 1) {                                      // tungan sticker ut över underläppen
      c.beginPath(); c.ellipse(cx, botten + 1, hw * 0.46, 3 + 5 * (p.tu - 1), 0, 0, 7);
      c.fillStyle = '#e8727a'; c.fill(); c.strokeStyle = farg.linje; c.lineWidth = 0.8; c.stroke();
    }
    bana(); c.strokeStyle = p.lt > 1.35 ? farg.lapp : farg.linje; c.lineWidth = lapp; c.stroke();
  }
  if (p.fv > 0.15) {                                     // övertänderna mot underläppen
    const b = hw * 0.6, h = 3.6 * p.fv, y = y0 + oppen * (1 - p.up) * 0.3 + 0.3;
    c.beginPath(); c.roundRect(cx - b, y, 2 * b, h, 1.2); c.fillStyle = '#fffaf2'; c.fill();
    c.strokeStyle = farg.linje; c.lineWidth = 0.8; c.stroke();
    c.beginPath(); c.moveTo(cx - hw * 0.82, y + h + 1); c.quadraticCurveTo(cx, y + h + 3.2, cx + hw * 0.82, y + h + 1);
    c.lineWidth = lapp * 0.85; c.stroke();
  }
  const kinder = kindMarkering(p.ki, cx, y0, hw);
  if (kinder.length) {
    c.strokeStyle = farg.linje;
    for (const d of kinder) {
      c.lineWidth = d.bredd; c.beginPath();
      if (d.typ === 'bage') c.arc(d.x, d.y, d.r, d.fran, d.till);
      else { c.moveTo(d.x0, d.y0); c.quadraticCurveTo(d.kx, d.ky, d.x1, d.y1); }
      c.stroke();
    }
  }
}

/** C6: kindmarkeringen i närbilden som en ren lista med drag (mm på munduken).
 *  ki > 0.15: uppblåsta kinder, bågar som buktar utåt. ki < -0.1: insugna kinder, kindlinjer
 *  som buktar inåt mot munnen och blir längre, djupare och tjockare ju starkare ki är. Annars inget. */
export function kindMarkering(ki, cx, y0, hw) {
  const ut = [];
  if (!(Math.abs(ki) > 0)) return ut;
  if (ki > 0.15) {
    for (const s of [-1, 1]) ut.push({ typ: 'bage', s, x: cx + s * (hw + 2), y: y0, r: 7 * ki, fran: s > 0 ? -1 : Math.PI - 1, till: s > 0 ? 1 : Math.PI + 1, bredd: 1.1 });
  } else if (ki < -0.1) {
    const k = Math.min(1.5, -ki), x = hw + 5, h = 9 * k, djup = 5 * k;
    for (const s of [-1, 1]) ut.push({ typ: 'kurva', s, x0: cx + s * x, y0: y0 - h, kx: cx + s * (x - djup), ky: y0, x1: cx + s * x, y1: y0 + h, bredd: 0.6 + 0.7 * k });
  }
  return ut;
}

// ------------------------------------------------------------------ scenen
/** K4: tillämpa huvudUndan (från TeckenKontroll.huvudUndan, samma som kontrollens kapslar):
 *  brättet dras in, kepsens skärm fälls upp mot kullen och långt hår/page skjuts bakåt.
 *  Utan undan (eller bratte 1, skarm 'fram', harBak 0) ritas allt som förut. */
function undanVidHuvud(hv, undan) {
  const u = hv.userData, d = undan || { bratte: 1, skarm: 'fram', harBak: 0 };
  if (u.bratte) { u.bratte.visible = d.bratte > 0; u.bratte.scale.x = u.bratte.scale.y = Math.max(0.01, d.bratte); }
  if (u.skarm) {
    if (!u.skarmBas) u.skarmBas = { y: u.skarm.position.y, z: u.skarm.position.z, rx: u.skarm.rotation.x };
    const upp = d.skarm === 'upp', b = u.skarmBas, R = FIG.huvudR;
    u.skarm.position.set(0, upp ? R[1] * 0.92 : b.y, upp ? R[2] * 0.95 : b.z);
    u.skarm.rotation.x = upp ? -1.1 : b.rx;
  }
  for (const g of u.harBak || []) {
    if (g.userData.z0 == null) g.userData.z0 = g.position.z;
    g.position.z = g.userData.z0 - (d.harBak || 0);
  }
}

// K5: så många byggda tecknare sparas för snabbt byte (förvalen är tio, plus några slumpade).
const FIGURCACHE = 14;

function stada(obj) {                                     // frigör minnet när figuren byts
  obj.traverse((o) => {
    if (o.geometry && o.geometry !== klot) o.geometry.dispose();
    const m = o.material;
    if (m && m !== konturMat) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}

/** C4: blinkar spåret inom ±0,5 s från t? En blinkning varar 0,15 s, så steg om 0,05 s träffar den. */
function spaarBlinkNara(tl, t) {
  const fonster = 0.5, steg = 0.05, langd = (T.BLINK && T.BLINK.tid) || 0.15;
  for (let d = -fonster - langd; d <= fonster + 1e-9; d += steg) {
    if (T.blinkVid(tl, t + d) > 0) return true;
  }
  return false;
}

/** H2: zoomen för närbilden på munnen. Vid D = 3,3 och synvinkel 21° rymmer zoom 1 cirka 1,2 m i höjd,
 *  så 5,5 ger cirka 0,22 m: mun, kinder och haka. */
const BARA_MUNNEN_ZOOM = 5.5;

export class TeckenScen {
  /** val.renderer (I11): en delad renderare. Då skapas ingen egen WebGL-kontext, duken storleksätts
   *  inte och stang() frigör inte renderaren. Används av TeckenRutnat. Utan val.renderer som förut. */
  constructor(canvas, val = {}) {
    this.delad = !!val.renderer;
    this.renderer = val.renderer || new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.scen = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(21, 1, 0.5, 14);
    this.scen.add(new THREE.HemisphereLight(0xffffff, 0xcdbfae, 1.55));
    const sol = new THREE.DirectionalLight(0xffffff, 2.3); sol.position.set(-1.4, 2.2, 3.2);
    this.scen.add(sol);
    this.utseende(val.utseende || {});
    this.storlek(val.bredd || canvas.clientWidth || 360, val.hojd || canvas.clientHeight || 360, val.dpr);
  }
  /** Byt tecknarens utseende. Efter ett byte måste tidslinjerna kompileras om, eftersom måtten ändras.
   *  K5: byggda figurer sparas per utseende (högst FIGURCACHE, äldst används kastas). Ett byte till
   *  en tecknare som redan visats bygger inte om scenen: material, geometri och tillbehör återanvänds
   *  och bara figurgruppen byts. Signaturen är densamma som förut. */
  utseende(u) {
    if (!this._figurer) this._figurer = new Map();
    const nyckel = JSON.stringify(u || {});
    if (this.figur) this.scen.remove(this.figur);
    let f = this._figurer.get(nyckel);
    if (f) {
      this._figurer.delete(nyckel);                       // flyttas sist i LRU-ordningen nedan
      T.sattFigur(f.L.matt);
    } else {
      const L = U.los(u);
      T.sattFigur(L.matt);
      const figur = new THREE.Group();
      const kropp = byggKropp(L), huvud = byggHuvud(L), H = byggHand(L), Vh = byggHand(L);
      // C5: huvudet sitter under ett fäste som får bålens lutning och vridning, så att det följer med halsen.
      // Huvudets egna rörelser ligger kvar på huvud.grupp, i fästets koordinater.
      huvud.fast = new THREE.Group(); huvud.fast.add(huvud.grupp);
      figur.add(kropp.grupp, huvud.fast, H.grupp, Vh.grupp);
      figur.scale.setScalar(L.skala);
      f = { L, figur, kropp, huvud, H, Vh };
      this.byggda = (this.byggda || 0) + 1;               // K5: antal hela byggen, för test och mätning
    }
    this._figurer.set(nyckel, f);
    for (const [k, g] of this._figurer) {                 // kasta de äldsta när cachen är full
      if (this._figurer.size <= FIGURCACHE) break;
      if (g !== f) { stada(g.figur); this._figurer.delete(k); }
    }
    this.L = f.L; this.figur = f.figur; this.kropp = f.kropp; this.huvud = f.huvud; this.H = f.H; this.Vh = f.Vh;
    this.scen.add(this.figur);
    return f.L;
  }
  storlek(b, h, dpr) {
    if (this.delad) { this.kamera.aspect = b / h; this.kamera.updateProjectionMatrix(); return; }
    this.renderer.setPixelRatio(dpr || Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(b, h, false);
    this.kamera.aspect = b / h;
    this.kamera.updateProjectionMatrix();
  }
  _hand(h, pose, sida, kl) {
    // C5: med ett kroppsläge flyttas axelpunkten (luta, vrid, ryck); händerna står kvar där posen lägger dem.
    const Sx = kl ? T.kroppAxel(sida, kl) : FIG.axel[sida > 0 ? 'H' : 'V'];
    const { E, W } = T.armbage(Sx, pose.W, sida, pose.phi);
    const g = T.handGeom(W, pose.d, pose.n, sida, pose.form);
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
    g.tumme.rikt.forEach((r, j) => stall(h.tum[j], g.tumme.pts[j], r, g.tumme.nrm[j]));
  }
  /**
   * Rita poserna {H, V}. val: vy (grader), zoom, sikte [x,y,z], helfigur,
   * bryn (lyft som tal), brynLage ({lyft, ihop} från Tecken.brynVid), brynIhop, mun (munform), blink,
   * huvudLage ({nick, vrid, luta, fram} från Tecken.huvudVid), blickLage ({x, y} från Tecken.blickVid),
   * blinkLage (0–1 från Tecken.blinkVid), kroppLage ({luta, vrid, axlar} från Tecken.kroppVid),
   * baraMunnen (H2: närbild på munnen, händer och armar dolda).
   */
  visaPoser(poser, val = {}) {
    // C5: kroppLage lutar och vrider bålgruppen kring höften och lyfter axlarna. Utan kroppLage (eller
    // med bara nollor) står bålen som förut.
    const kl = val.kroppLage || null;
    const ov = this.kropp.ov;
    if (ov) {
      const luta = kl ? kl.luta || 0 : 0, vrid = kl ? kl.vrid || 0 : 0;
      const fast = this.huvud.fast;   // huvudets fäste får samma transform som överkroppen
      for (const o of fast ? [ov, fast] : [ov]) {
        if (luta || vrid) {
          const P = new THREE.Vector3(0, FIG.axel.H[1] - 0.45, 0);   // höften, samma vridpunkt som kroppAxel
          o.rotation.set(0, vrid, luta, 'YXZ');
          o.position.copy(P).sub(P.clone().applyEuler(o.rotation));
        } else { o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); }
      }
    }
    this._hand(this.H, poser.H, 1, kl);
    this._hand(this.Vh, poser.V, -1, kl);
    const a = this.huvud.ansikte, blink = val.blink || 0;
    // C3: blicken flyttar pupill och blänk inom ögonvitan, högst cirka 0,004 m.
    const bk = val.blickLage || { x: 0, y: 0 }, steg = 0.004 * (this.L.ansikte.oga || 1);
    const bx = Math.max(-1, Math.min(1, bk.x || 0)) * (val.spegel ? -1 : 1), by = Math.max(-1, Math.min(1, bk.y || 0));
    // C4: blinkLage (0 öppet, 1 stängt) från Tecken.blinkVid eller val. Vid 0 ändras ingenting.
    const st = Math.max(0, Math.min(1, val.blinkLage || 0));
    a.ogon.forEach(([oga, blank, pupill]) => {
      oga.scale.y = (1 - 0.88 * blink) * (1 - 0.95 * st); blank.visible = blink < 0.5 && st < 0.5;
      if (pupill) pupill.visible = st < 0.9;
      for (const m of [pupill, blank]) {
        if (!m || !m.userData.bas) continue;
        m.position.x = m.userData.bas.x + bx * steg;
        m.position.y = m.userData.bas.y + by * steg;
      }
    });
    // C1: val.bryn (tal) vinner över tidslinjens brynspår, så att äldre anrop fungerar som förut.
    const bl = val.brynLage || { lyft: 0, ihop: 0 };
    const lyft = val.bryn != null ? val.bryn : bl.lyft, ihop = val.brynIhop != null ? val.brynIhop : bl.ihop;
    a.bryn.forEach((b) => {
      const u = b.userData;
      b.position.y = u.y0 + lyft * 0.011;
      b.position.x = u.x0 - u.s * ihop * 0.004;
      b.rotation.z = u.rz0 + u.s * ihop * 0.25;
    });
    // C2: huvudets nick, vridning, lutning och framskjutning. Ursprunget sparas så att det läggs till.
    const hv = this.huvud.grupp;
    if (hv) {
      const u = hv.userData;
      if (!u.urspr) u.urspr = { x: hv.rotation.x, y: hv.rotation.y, z: hv.rotation.z, pz: hv.position.z };
      const hl = val.huvudLage || { nick: 0, vrid: 0, luta: 0, fram: 0 };
      const max = 25 * Math.PI / 180, klamp = (x, g) => Math.max(-g, Math.min(g, x || 0));
      hv.rotation.set(u.urspr.x + klamp(hl.nick, max), u.urspr.y + klamp(hl.vrid, max), u.urspr.z + klamp(hl.luta, max));
      // Huvudet vrids kring nacken, som foljHuvud i motorn, så att händer i ansiktet följer med.
      const nacke = new THREE.Vector3(0, -FIG.huvudR[1] * (FIG.huvudSkala || 1), 0);
      const forskj = nacke.clone().sub(nacke.clone().applyEuler(new THREE.Euler(hv.rotation.x - u.urspr.x, hv.rotation.y - u.urspr.y, hv.rotation.z - u.urspr.z)));
      hv.position.set(FIG.huvud[0] + forskj.x, FIG.huvud[1] + forskj.y, u.urspr.pz + forskj.z + klamp(hl.fram, 0.04));
    }
    if (hv) undanVidHuvud(hv, val.huvudUndan);
    const mp = val.mun || T.MUNFORM.vila, nyckel = Object.values(mp).map((x) => x.toFixed(2)).join();
    if (nyckel !== a.mun.nyckel) { ritaMun(a.mun.ctx, mp, a.mun.farg); a.mun.tex.needsUpdate = true; a.mun.nyckel = nyckel; }
    const s = this.L.skala, golv = this.kropp.golv * s;
    // H2: val.baraMunnen döljer händer och armar och riktar kameran mot munnen (mun, kinder och haka i bild).
    // Munnen och ansiktet ritas som vanligt, så att deras rörelser spelas. Utan valet som förut.
    const bara = !!val.baraMunnen;
    this.H.grupp.visible = !bara; this.Vh.grupp.visible = !bara;
    const hel = val.helfigur && !bara, vy = (val.vy || 0) * Math.PI / 180, D = 3.3;
    let sikte = val.sikte ? val.sikte.map((x) => x * s) : hel ? [0, (golv + 0.5 * s) / 2 + 0.03, 0] : [0, 0.115, 0];
    if (bara && !val.sikte) {
      // munnens mitt ligger 0,056 m under huvudets mitt (se byggHuvud), i huvudets egen skala
      const hs = hv ? hv.scale.x : 1, hp = hv ? hv.position : { x: FIG.huvud[0], y: FIG.huvud[1], z: FIG.huvud[2] };
      sikte = [hp.x * s, (hp.y - 0.056 * hs) * s, (hp.z + FIG.huvudR[2] * 0.9 * hs) * s];
    }
    this.kamera.position.set(sikte[0] + Math.sin(vy) * D, sikte[1] + (bara ? 0 : 0.03), sikte[2] + Math.cos(vy) * D);
    this.kamera.zoom = (val.zoom || 1) * (bara ? BARA_MUNNEN_ZOOM : hel ? 0.6 : 1.22);
    this.kamera.lookAt(sikte[0], sikte[1], sikte[2]);
    this.kamera.updateProjectionMatrix();
    this.renderer.render(this.scen, this.kamera);
  }
  /** Rita tecknet vid tiden t. val: vy, spegel (vänsterhänt), zoom, helfigur. */
  visa(tl, t, val = {}) {
    let H = T.poseVid(tl.H, t), Vp = T.poseVid(tl.V, t);
    const blickPose = { H, V: Vp };   // C3: före speglingen, blicken vänds i visaPoser
    if (val.spegel) { const h2 = T.speglaPose(Vp); Vp = T.speglaPose(H); H = h2; }
    // C4: den tidsstyrda blinkningen står över inom ±0,5 s från en blinkning i spåret (ingen dubbelblink)
    const spaarBlink = T.blinkVid && val.blinkLage == null ? spaarBlinkNara(tl, t) : false;
    const blink = spaarBlink ? 0 : Math.max(0, 1 - Math.abs(((t + 0.6) % 2.7) - 1.3) / 0.07);
    const mun = val.munAv || !tl.mun ? null : T.munVid(tl.mun, t);
    const brynLage = tl.bryn ? T.brynVid(tl.bryn, t) : null;
    let huvudLage = tl.huvud ? T.huvudVid(tl.huvud, t) : null;
    if (huvudLage && val.spegel) huvudLage = Object.assign({}, huvudLage, { vrid: -huvudLage.vrid, luta: -huvudLage.luta });
    // C3: val.blickLage går före spåret, som brynLage. Speglingen vänds i visaPoser.
    if (huvudLage) blickPose.huvud = tl.huvud ? T.huvudVid(tl.huvud, t) : null;
    const blickLage = tl.blick && T.blickVid ? T.blickVid(tl.blick, t, blickPose) : null;
    // C4: val.blinkLage går före spåret, som blickLage.
    const blinkLage = T.blinkVid ? T.blinkVid(tl, t) : 0;
    // C5: kroppsspåret (tl.kropp, ur T.kroppVid(tl, t)) vrider bålen. val.kroppLage går före. Utan spår null.
    let kroppLage = tl.kropp && T.kroppVid ? T.kroppVid(tl, t) : null;
    if (kroppLage && val.spegel) kroppLage = Object.assign({}, kroppLage, { vrid: -kroppLage.vrid, luta: -kroppLage.luta });
    this.visaPoser({ H, V: Vp }, Object.assign({ blink, mun, brynLage, huvudLage, blickLage, blinkLage, kroppLage }, val));
  }
  /** Figuren i vila, för porträtt och provning av kläder. */
  visaVila(val = {}) {
    const vila = T.kompilera({ ord: '', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] });
    this.visaPoser({ H: T.poseVid(vila.H, 0), V: T.poseVid(vila.V, 0) }, val);
  }
  stang() {
    if (this._figurer) for (const g of this._figurer.values()) stada(g.figur);
    else if (this.figur) stada(this.figur);
    this._figurer = new Map();
    if (!this.delad) this.renderer.dispose();
  }
}

// ------------------------------------------------------------------ I11: rutnät
/** I11: indelningen av en duk på b x h CSS-pixlar i ett 2x2-rutnät. Ruta 0 är uppe till vänster,
 *  1 uppe till höger, 2 nere till vänster, 3 nere till höger. x och y räknas som i gl.viewport,
 *  alltså y nedifrån. Udda mått ger vänster kolumn och övre rad den mindre halvan. Rutorna täcker
 *  duken exakt och överlappar inte. Varje ruta har sitt eget aspektförhållande (aspekt = b / h). */
export function rutnatsRutor(b, h) {
  const b0 = Math.floor(b / 2), h0 = Math.floor(h / 2);
  const bredd = [b0, b - b0], hojd = [h0, h - h0];       // [vänster, höger], [övre, nedre]
  const rutor = [];
  for (let i = 0; i < 4; i++) {
    const kol = i % 2, rad = Math.floor(i / 2);
    const rb = bredd[kol], rh = hojd[rad];
    rutor.push({ x: kol ? b0 : 0, y: rad ? 0 : h - h0, b: rb, h: rh, aspekt: rh > 0 ? rb / rh : 1 });
  }
  return rutor;
}

/**
 * I11: upp till fyra tecknare i en enda WebGL-duk. En renderare (en WebGL-kontext) delas av fyra
 * TeckenScen, var och en med egen scen, figur och kamera. Varje figur ritas i sin ruta av
 * rutnatsRutor med setViewport och setScissor, och kamerans aspekt följer rutan.
 *
 *   const r = new TeckenRutnat(canvas, { bredd, hojd, dpr, utseenden: [u0, u1, u2, u3] });
 *   r.visa([{ tl, t, val }, { tl, t, val }, ...]);   // högst fyra, null eller saknad ruta lämnas tom
 *   r.storlek(b, h, dpr); r.utseende(i, u); r.stang();
 *
 * tl måste vara kompilerad för rutans tecknare (efter r.utseende(i, u) eller r.rutor[i].L).
 * Innan ruta i ritas sätts motorns figurmått till rutans tecknare. val är som i TeckenScen.visa.
 * val.skapaRenderer(canvas) kan ersätta WebGLRenderer, till exempel i tester.
 */
export class TeckenRutnat {
  constructor(canvas, val = {}) {
    const skapa = val.skapaRenderer || ((c) => new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }));
    this.canvas = canvas;
    this.renderer = skapa(canvas);
    this.renderer.autoClear = false;
    const u = val.utseenden || [];
    this.rutor = [0, 1, 2, 3].map((i) => new TeckenScen(canvas, { renderer: this.renderer, utseende: u[i] || u[0] || {}, bredd: 1, hojd: 1 }));
    this.storlek(val.bredd || canvas.clientWidth || 360, val.hojd || canvas.clientHeight || 360, val.dpr);
  }
  /** Byt tecknare i ruta i. Returnerar L som TeckenScen.utseende. */
  utseende(i, u) { return this.rutor[i].utseende(u); }
  storlek(b, h, dpr) {
    this.renderer.setPixelRatio(dpr || Math.min(2, (globalThis.devicePixelRatio) || 1));
    this.renderer.setSize(b, h, false);
    this.bredd = b; this.hojd = h;
    this.indelning = rutnatsRutor(b, h);
    this.indelning.forEach((r, i) => this.rutor[i].storlek(Math.max(1, r.b), Math.max(1, r.h)));
  }
  /** Rita upp till fyra figurer. lista[i] = { tl, t, val } eller null för tom ruta. */
  visa(lista = []) {
    if (lista.length > 4) throw new Error('TeckenRutnat: högst fyra figurer');
    const R = this.renderer;
    R.setScissorTest(true);
    R.setViewport(0, 0, this.bredd, this.hojd); R.setScissor(0, 0, this.bredd, this.hojd);
    R.clear();
    this.indelning.forEach((r, i) => {
      const p = lista[i];
      if (!p || !p.tl) return;
      R.setViewport(r.x, r.y, r.b, r.h);
      R.setScissor(r.x, r.y, r.b, r.h);
      const s = this.rutor[i];
      T.sattFigur(s.L.matt);
      s.visa(p.tl, p.t || 0, p.val || {});
    });
    R.setScissorTest(false);
    R.setViewport(0, 0, this.bredd, this.hojd);
  }
  stang() {
    for (const s of this.rutor) s.stang();
    this.renderer.dispose();
  }
}
