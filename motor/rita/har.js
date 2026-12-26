/* Håret och huvudbonaden. Delarna läggs i huvudets grupp hv, i huvudets egna koordinater.
 * Delar som ska kunna flyttas undan när en hand är vid huvudet (långt hår, brätte, skärm)
 * sparas i hv.userData och flyttas av undanVidHuvud i huvud.js. */
import * as THREE from './three.js';
import { HATT } from '../utseende.js';
import { KONTUR, KONTURFARG, toon, plan, konturMat, klotDel, del, boll, lada, mellan } from './grund.js';

/** En kalott över hjässan. skala gånger huvudets radier R, vidd i radianer från toppen, lut bakåt. */
function kalott(hv, R, mat, skala, vidd, lut) {
  const g = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, vidd), grupp = new THREE.Group();
  const a = new THREE.Mesh(g, mat); a.scale.set(R[0] * skala[0], R[1] * skala[1], R[2] * skala[2]);
  const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * skala[0] + KONTUR, R[1] * skala[1] + KONTUR, R[2] * skala[2] + KONTUR);
  grupp.add(a, b); grupp.rotation.x = lut; hv.add(grupp); return grupp;
}
/** Hår eller tyg som faller bakom och vid sidorna av huvudet: från vinkeln th0 och thL radianer ned. opp är öppningen framtill. */
function fall(hv, R, farg, skala, th0, thL, opp, segB, segH) {
  const g = klotDel(Math.PI / 2 + opp, 2 * Math.PI - 2 * opp, th0, thL, null, segB, segH), grupp = new THREE.Group();
  const a = new THREE.Mesh(g, toon(farg, { side: THREE.DoubleSide })); a.scale.set(R[0] * skala[0], R[1] * skala[1], R[2] * skala[2]);
  const b = new THREE.Mesh(g, konturMat); b.scale.set(R[0] * skala[0] + KONTUR, R[1] * skala[1] + KONTUR, R[2] * skala[2] + KONTUR);
  grupp.add(a, b); hv.add(grupp); return grupp;
}

export function byggHar(hv, L) {
  const R = L.figur.huvudR, F = L.farg, typ = L.plagg.har, bonad = L.plagg.huvudbonad;
  if (bonad === 'sjal') return;
  const mat = toon(F.har), under = !['ingen', 'pannband'].includes(bonad);       // under en mössa syns bara håret nedanför
  const harfall = (skala, th0, th1, opp) => fall(hv, R, F.har, [skala, skala, skala], th0, th1 - th0, opp, 36, 16);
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
  const bakat = hv.userData.harBak = [];                    // långt hår och page skjuts bakåt av undanVidHuvud
  if (!under) {
    if (typ === 'kort' || typ === 'hästsvans' || typ === 'knut') kalott(hv, R, mat, [1.055, 1.05, 1.07], 1.22, -0.5);
    if (typ === 'snagg') kalott(hv, R, mat, [1.02, 1.02, 1.025], 1.3, -0.45);
    if (typ === 'page' || typ === 'långt') bakat.push(kalott(hv, R, mat, [1.075, 1.06, 1.085], 1.22, -0.5));
    if (typ === 'lockigt') { kalott(hv, R, mat, [1.05, 1.04, 1.06], 1.2, -0.5); lockar(46, 1.1, 0.03, 1.32, -0.52); }
    if (typ === 'afro') { kalott(hv, R, mat, [1.3, 1.26, 1.3], 1.5, -0.56); lockar(34, 1.3, 0.042, 1.5, -0.56); }
  }
  if (typ === 'flint' || (under && ['kort', 'lockigt', 'afro', 'knut', 'hästsvans'].includes(typ))) harfall(1.045, 1.0, 1.62, 1.15);
  if (typ === 'page') bakat.push(harfall(1.09, 0.35, 1.98, 0.86));
  if (typ === 'långt') {
    bakat.push(harfall(1.09, 0.35, 2.05, 0.9));
    const bak = lada([0.1, 0.15, 0.03], 0.03, mat, KONTUR); bak.position.set(0, -0.17, -0.082); hv.add(bak); bakat.push(bak);
  }
  if (typ === 'knut' && !under) { const k = boll(0.04, mat, KONTUR); k.position.set(0, R[1] * 0.98, -R[2] * 0.52); hv.add(k); }
  if (typ === 'hästsvans') {
    hv.add(mellan([0, 0.045, -R[2] * 1.0], [0, -0.03, -R[2] * 1.42], 0.03, 0.026, mat, KONTUR), mellan([0, -0.03, -R[2] * 1.42], [0, -0.13, -R[2] * 1.3], 0.026, 0.014, mat, KONTUR));
  }
}

/** Kepsens kulle: kalottens mått (se kalott). Kanten går högre fram än bak, så att ögonbrynen syns: de bär frågor i teckenspråk. */
const KEPS = { skala: [1.07, 1.1, 1.085], vidd: 1.2, lut: -0.22 };
/**
 * Kepsens skärm, i kullens koordinater. Den följer kullens kant runt pannan, är längst mitt fram och
 * smalnar av mot tinningarna. upp fäller den mot kullen, så att en hand får plats vid pannan.
 */
function kepsskarm(R, mat, upp) {
  const VID = 1.12, LANGD = 0.06, TJOCK = 0.0032, N = 36, M = 14;
  const kantX = R[0] * KEPS.skala[0] * Math.sin(KEPS.vidd), kantZ = R[2] * KEPS.skala[2] * Math.sin(KEPS.vidd), kantY = R[1] * KEPS.skala[1] * Math.cos(KEPS.vidd);
  /** Ett platt rör längs kanten. ut är konturens tjocklek. */
  const form = (ut) => {
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * 2 - 1, ph = s * (VID + ut * 4);
      const halv = LANGD * Math.pow(Math.max(0, 1 - s * s), 0.45) / 2 + ut, tj = TJOCK + ut;
      const lut = upp ? 1.42 : -0.18 - 0.7 * Math.sin(ph) ** 2; // vinkeln uppåt från vågrätt, sidorna böjs ned
      const [c, d] = [Math.cos(lut), Math.sin(lut)], bas = upp ? 0.006 : -0.004;
      for (let j = 0; j < M; j++) {
        const a = (j / M) * 2 * Math.PI, l = halv - ut + halv * Math.cos(a), t = tj * Math.sin(a);
        const rad = bas + l * c - t * d, hojd = l * d + t * c;
        pos.push(Math.sin(ph) * (kantX + rad), kantY + hojd, Math.cos(ph) * (kantZ + rad));
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + (j + 1) % M;
      idx.push(a, a + M, b, b, a + M, b + M);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  // En tunn linje i vinkeln mellan kullen och skärmen, som annars flyter ihop framifrån.
  const kant = Array.from({ length: 25 }, (_, i) => { const ph = (i / 12 - 1) * VID * 0.96; return new THREE.Vector3(Math.sin(ph) * (kantX + 0.002), kantY + 0.0035, Math.cos(ph) * (kantZ + 0.002)); });
  const grupp = del(form(0), mat, form(KONTUR * 0.8));
  if (!upp) grupp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kant), 40, 0.0016, 6), plan(KONTURFARG)));
  return grupp;
}

export function byggHuvudbonad(hv, L) {
  const R = L.figur.huvudR, F = L.farg, typ = L.plagg.huvudbonad;
  if (typ === 'ingen') return;
  const mat = toon(F.huvudbonad), detalj = toon(F.huvudbonadDetalj);
  /** Ett band runt huvudet på höjden y (andel av huvudets höjd), lutat bakåt. */
  const band = (y, tjock, lut, m, vidga) => {
    const rr = Math.sqrt(1 - y * y) * (vidga || 1.06), grupp = new THREE.Group();
    const t = del(new THREE.TorusGeometry(R[0] * rr, tjock, 10, 40), m, new THREE.TorusGeometry(R[0] * rr, tjock + KONTUR, 10, 40));
    t.rotation.x = Math.PI / 2; t.scale.y = R[2] / R[0]; t.position.y = R[1] * y;
    grupp.add(t); grupp.rotation.x = lut; hv.add(grupp); return grupp;
  };
  if (typ === 'mössa') {
    kalott(hv, R, mat, [1.09, 1.12, 1.1], 1.12, -0.3);
    band(0.44, 0.014, -0.3, detalj, 1.1);
    const tofs = boll(0.03, detalj, KONTUR); tofs.position.set(0, R[1] * 1.14, -R[2] * 0.32); hv.add(tofs);
  }
  if (typ === 'keps') {
    const kulle = kalott(hv, R, mat, KEPS.skala, KEPS.vidd, KEPS.lut);
    const skarm = kepsskarm(R, mat, false), uppfalld = kepsskarm(R, mat, true);
    uppfalld.visible = false; kulle.add(skarm, uppfalld);   // sitter i kullens kant och lutar med den
    hv.userData.skarm = { fram: skarm, upp: uppfalld };     // väljs av undanVidHuvud
    const topp = R[1] * KEPS.skala[1];
    const knapp = boll(0.011, detalj, 0.002); knapp.position.set(0, topp, 0); kulle.add(knapp);
  }
  if (typ === 'hatt') {
    kalott(hv, R, mat, [1.05, 1.2, 1.08], 1.08, -0.14);
    // samma mått som kontrollens kapslar för hatten (utseende.js)
    const bratte = del(new THREE.CylinderGeometry(HATT.bratteRtopp, HATT.bratteR, HATT.bratteTjock, 40), mat, new THREE.CylinderGeometry(HATT.bratteRtopp + KONTUR, HATT.bratteR + KONTUR, HATT.bratteTjock + KONTUR, 40));
    bratte.position.set(0, R[1] * HATT.bratteY, -0.004); bratte.rotation.x = -0.14; bratte.scale.z = 0.94; hv.add(bratte);
    hv.userData.bratte = bratte;                            // dras in av undanVidHuvud
    band(0.62, 0.011, -0.14, detalj, 1.0);
  }
  if (typ === 'pannband') band(0.56, 0.0115, -0.22, mat, 1.07);
  if (typ === 'turban') {
    kalott(hv, R, mat, [1.13, 1.2, 1.16], 1.2, -0.36);
    for (const [y, lut] of [[0.5, -0.2], [0.62, -0.52], [0.74, -0.1]]) band(y, 0.019, lut, mat, 1.16);
  }
  if (typ === 'sjal') {
    kalott(hv, R, mat, [1.085, 1.075, 1.1], 1.3, -0.5);
    fall(hv, R, F.huvudbonad, [1.1, 1.08, 1.1], 0.3, 2.3, 0.72, 40, 20);
    const hals = del(new THREE.CylinderGeometry(0.07, 0.125, 0.13, 30), mat, new THREE.CylinderGeometry(0.07 + KONTUR, 0.125 + KONTUR, 0.13, 30));
    hals.position.set(0, -R[1] - 0.045, -0.012); hv.add(hals);
  }
}
