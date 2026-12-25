/* Huvudet och ansiktet: bygget, och hur ögon, bryn, huvud och mun ställs för en bildruta. */
import * as THREE from './three.js';
import { KONTUR, KONTURFARG, toon, plan, konturMat, klot, klotDel, boll, mellan, skuggad } from './grund.js';
import { byggHar, byggHuvudbonad } from './har.js';
import { MUN, ritaMun } from './mun.js';

// Duken för ansiktets fasta detaljer (rynkor, skägg, ögonfransar).
const DETALJ = { phi: 2.3, th0: 0.42, th1: 2.82, px: 230 };
const nyDuk = (bredd, hojd) => { const duk = document.createElement('canvas'); duk.width = bredd; duk.height = hojd; return duk; };

/**
 * Huvudet för utseendet L: { grupp, ansikte: { ogon, bryn, mun } }. ogon är [öga, blänk, pupill]
 * per öga, bryn de två ögonbrynen och mun { ctx, tex, nyckel, farg } munduken.
 */
export function byggHuvud(L) {
  const figur = L.figur, R = figur.huvudR, A = L.ansikte, F = L.farg, P = L.plagg;
  const hv = new THREE.Group();
  hv.position.set(figur.huvud[0], figur.huvud[1], figur.huvud[2]);
  hv.scale.setScalar(figur.huvudSkala);
  // ansiktsform: bredd och käke (p är en punkt på enhetsklotet)
  const bredd = (y) => (1 + A.bredd) * (y < 0 ? 1 + A.kake * Math.sin(Math.min(1, -y) * Math.PI * 0.62) : 1);
  const forma = (p) => [p[0] * bredd(p[1]), p[1], p[2]];
  const skalle = skuggad(new THREE.Mesh(klotDel(0, Math.PI * 2, 0, Math.PI, forma, 44, 30), toon(F.hud))); skalle.scale.set(R[0], R[1], R[2]);
  const skal = new THREE.Mesh(skalle.geometry, konturMat); skal.scale.set(R[0] + KONTUR, R[1] + KONTUR, R[2] + KONTUR);
  hv.add(skalle, skal);
  /** z på ansiktets yta i punkten (x, y), i meter från huvudets mitt. */
  const pa = (x, y) => R[2] * Math.sqrt(Math.max(0, 1 - (x / (R[0] * bredd(y / R[1]))) ** 2 - (y / R[1]) ** 2));
  const ansikte = { ogon: [], bryn: [] };

  const taktHar = ['page', 'långt', 'afro', 'lockigt'].includes(P.har) || P.huvudbonad === 'sjal';
  for (const s of [-1, 1]) {
    if (!taktHar) { 
      const ora = boll([0.019, 0.029, 0.013], toon(F.hud), KONTUR); ora.position.set(s * R[0] * 1.03 * bredd(0), -0.012, -0.012);
      const inre = new THREE.Mesh(klot, toon(F.hudSkugga)); inre.scale.set(0.0095, 0.018, 0.004); inre.position.set(s * R[0] * 1.07 * bredd(0), -0.012, 0);
      hv.add(ora, inre);
    }
    const ex = s * 0.037, ey = 0.009, og = A.oga * 1.14;
    const oga = new THREE.Group(); oga.position.set(ex, ey, pa(ex, ey) + 0.0006); oga.rotation.y = s * 0.36;
    const vita = new THREE.Mesh(klot, plan('#fffdf8')); vita.scale.set(0.0142 * og, 0.0142 * og, 0.004);
    const rand = new THREE.Mesh(klot, plan(KONTURFARG)); rand.scale.set(0.0148 * og, 0.0147 * og, 0.0032); rand.position.y = 0.0012;   // syns mest upptill, som ett ögonlock
    const pupill = new THREE.Mesh(klot, plan(KONTURFARG)); pupill.scale.set(0.0086 * og, 0.0096 * og, 0.003); pupill.position.z = 0.0026;
    const blank = new THREE.Mesh(klot, plan('#ffffff')); blank.scale.set(0.0024, 0.0028, 0.0015); blank.position.set(-0.0026, 0.004, 0.0052);
    oga.add(rand, vita, pupill, blank);
    pupill.userData.bas = { x: pupill.position.x, y: pupill.position.y }; blank.userData.bas = { x: blank.position.x, y: blank.position.y };
    hv.add(oga); ansikte.ogon.push([oga, blank, pupill]);
    const bryn = new THREE.Mesh(brynGeo(A.brynR * 1.35, 0.032, s), plan(F.bryn));
    bryn.position.set(s * 0.022, ey + 0.0265 * (0.9 + 0.1 * og), 0);
    bryn.rotation.set(0, s * 0.42, s * -(Math.PI / 2 + 0.03));  // följer pannans rundning, så att brynet inte sticker ut från sidan
    // brynet ligger på pannans yta också när det sänks eller lyfts, annars sjunker det in i huvudet
    bryn.userData.z = (y) => pa(s * 0.022, y) + 0.0022;
    bryn.userData.y0 = bryn.position.y; bryn.position.z = bryn.userData.z(bryn.position.y);
    bryn.userData.x0 = bryn.position.x; bryn.userData.rz0 = bryn.rotation.z; bryn.userData.s = s;
    hv.add(bryn); ansikte.bryn.push(bryn);
    const kx = s * 0.057, ky = -0.03, kz = pa(kx, ky);
    const ut = new THREE.Vector3(kx / R[0] ** 2, ky / R[1] ** 2, kz / R[2] ** 2).normalize();
    const kind = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 20), new THREE.MeshBasicMaterial({ color: F.kind, transparent: true, opacity: A.kind * 0.5, depthWrite: false }));
    kind.position.set(kx, ky, kz).addScaledVector(ut, 0.0016);
    kind.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ut);
    hv.add(kind);
  }
  // näsan har hudens färg, med en linje under
  const nasLinje = new THREE.Mesh(klot, plan(KONTURFARG)); nasLinje.scale.set(0.0142, 0.0108, 0.009); nasLinje.position.set(0, -0.0208, pa(0, -0.02) - 0.001); hv.add(nasLinje);
  const nasa = new THREE.Mesh(klot, toon(F.hud)); nasa.scale.set(0.0128, 0.012, 0.012); nasa.position.set(0, -0.016, pa(0, -0.016) - 0.001);
  hv.add(nasa);

  // fasta ansiktsdetaljer på en duk över ansiktet
  if (A.rynkor || A.fransar || A.skagg !== 'inget') {
    const B = Math.round(DETALJ.phi * DETALJ.px), H = Math.round((DETALJ.th1 - DETALJ.th0) * DETALJ.px);
    const duk = nyDuk(B, H);
    ritaDetaljer(duk.getContext('2d'), L, bredd);
    const tex = new THREE.CanvasTexture(duk); tex.colorSpace = THREE.SRGBColorSpace;
    const hinna = new THREE.Mesh(klotDel(Math.PI / 2 - DETALJ.phi / 2, DETALJ.phi, DETALJ.th0, DETALJ.th1 - DETALJ.th0, forma, 40, 30),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    hinna.scale.set(R[0] * 1.004, R[1] * 1.004, R[2] * 1.004);
    hv.add(hinna);
  }
  // munnen ritas på en egen liten duk
  const duk = nyDuk(MUN.mmB * MUN.px, MUN.mmH * MUN.px);
  const tex = new THREE.CanvasTexture(duk); tex.colorSpace = THREE.SRGBColorSpace;
  const mitt = Math.acos(-0.056 / R[1]);
  const hinna = new THREE.Mesh(klotDel(Math.PI / 2 - MUN.vinkelB / 2, MUN.vinkelB, mitt - MUN.vinkelH * MUN.mittY, MUN.vinkelH, forma, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  hinna.scale.set(R[0] * 1.007, R[1] * 1.007, R[2] * 1.007);
  hinna.renderOrder = 2;
  hv.add(hinna);
  ansikte.mun = { ctx: duk.getContext('2d'), tex, nyckel: '', farg: { linje: KONTURFARG, lapp: F.lapp } };

  if (A.glasogon) {
    const mat = toon(F.glas), z = pa(0.035, 0.013) + 0.013;
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0265, 0.0024, 8, 32), mat); ring.position.set(s * 0.0375, 0.009, z); hv.add(ring);
      const glas = new THREE.Mesh(new THREE.CircleGeometry(0.0255, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.08, depthWrite: false })); glas.position.copy(ring.position); hv.add(glas);
      hv.add(mellan([s * 0.0635, 0.012, z], [s * R[0] * 0.98 * bredd(0), 0.01, -0.005], 0.002, 0.002, mat));
    }
    hv.add(mellan([-0.0118, 0.014, z], [0.0118, 0.014, z], 0.0022, 0.0022, mat));
  }
  byggHar(hv, L);
  byggHuvudbonad(hv, L);
  return { grupp: hv, ansikte };
}

/** Ett svagt välvt ögonbryn för sidan s, längs +y från näsan och utåt. Det smalnar av utåt. */
function brynGeo(r, len, s) {
  const rader = [], N = 6, M = 12;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 * (1 - i / N); rader.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 1; i < M; i++) rader.push(new THREE.Vector2(r * (1 - 0.25 * i / M), len * i / M));
  for (let i = 0; i <= N; i++) { const a = Math.PI / 2 * i / N; rader.push(new THREE.Vector2(Math.cos(a) * r * 0.75, len + Math.sin(a) * r * 0.75)); }
  const g = new THREE.LatheGeometry(rader, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / len; p.setX(i, p.getX(i) - s * (0.02 * u * (1 - u) - 0.0022 * u)); }
  return g;
}

/** Rynkor, ögonfransar och skägg. Ritas en gång per utseende. */
function ritaDetaljer(c, L, bredd) {
  const R = L.figur.huvudR, A = L.ansikte, F = L.farg;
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
      mjuk([s * 0.025, -0.01], [s * 0.037, -0.016], [s * 0.049, -0.01]); c.stroke();            // under ögat
    }
    c.globalAlpha = 1;
  }
  if (A.fransar) {
    c.strokeStyle = KONTURFARG; c.lineWidth = 3;
    for (const s of [-1, 1]) {
      bana([[s * 0.051, 0.017], [s * 0.06, 0.022]]); c.stroke();
      bana([[s * 0.047, 0.022], [s * 0.0545, 0.03]]); c.stroke();
    }
  }
}

// ------------------------------------------------------------------ ställ ansiktet och huvudet
const inom = (x, grans) => Math.max(-grans, Math.min(grans, x || 0));

/**
 * Ögonen. blick { x, y } (-1 till 1) flyttar pupill och blänk inom ögonvitan, högst cirka 4 mm
 * för ett öga av normal storlek (ogonSkala 1). tick och lock är två mått på hur stängda ögonen
 * är (0 öppna, 1 stängda): scenens korta tickblinkning och tidslinjens ögonlock.
 */
export function stallOgon(ansikte, blick, tick, lock, ogonSkala) {
  const steg = 0.004 * (ogonSkala || 1);
  const bx = inom(blick.x, 1), by = inom(blick.y, 1), st = Math.max(0, Math.min(1, lock || 0));
  for (const [oga, blank, pupill] of ansikte.ogon) {
    oga.scale.y = (1 - 0.88 * tick) * (1 - 0.95 * st); blank.visible = tick < 0.5 && st < 0.5;
    if (pupill) pupill.visible = st < 0.9;
    for (const m of [pupill, blank]) {
      if (!m || !m.userData.bas) continue;
      m.position.x = m.userData.bas.x + bx * steg;
      m.position.y = m.userData.bas.y + by * steg;
    }
  }
}

/** Ögonbrynen: lyft (1 = 11 mm upp) och ihop (1 = 4 mm inåt och snedställda). */
export function stallBryn(ansikte, lyft, ihop) {
  for (const b of ansikte.bryn) {
    const u = b.userData;
    b.position.y = u.y0 + lyft * 0.011; b.position.z = u.z(b.position.y);
    b.position.x = u.x0 - u.s * ihop * 0.004;
    b.rotation.z = u.rz0 + u.s * ihop * 0.25;
  }
}

const HUVUD_MAX = 25 * Math.PI / 180, HUVUD_FRAM_MAX = 0.04;
/**
 * Huvudets läge hl { nick, vrid, luta, fram }, begränsat till 25 grader och 4 cm framåt.
 * Huvudet vrids kring nacken, som foljHuvud i motorn, så att händer i ansiktet följer med.
 */
export function stallHuvud(hv, hl, figur) {
  hv.rotation.set(inom(hl.nick, HUVUD_MAX), inom(hl.vrid, HUVUD_MAX), inom(hl.luta, HUVUD_MAX));
  const nacke = new THREE.Vector3(0, -figur.huvudR[1] * (figur.huvudSkala || 1), 0);
  const forskj = nacke.clone().sub(nacke.clone().applyEuler(hv.rotation));
  hv.position.set(figur.huvud[0] + forskj.x, figur.huvud[1] + forskj.y, figur.huvud[2] + forskj.z + inom(hl.fram, HUVUD_FRAM_MAX));
}

/**
 * Flytta undan det som är i vägen när en hand är vid huvudet. undan { bratte, skarm, harBak }
 * kommer från huvudUndan i kontroll.js (samma värden som kontrollens kapslar): brättet dras in,
 * kepsens skärm fälls upp mot kullen och långt hår skjuts bakåt. Utan undan står allt som byggt.
 */
export function undanVidHuvud(hv, undan, figur) {
  const u = hv.userData, d = undan || { bratte: 1, skarm: 'fram', harBak: 0 };
  if (u.bratte) { u.bratte.visible = d.bratte > 0; u.bratte.scale.x = u.bratte.scale.y = Math.max(0.01, d.bratte); }
  if (u.skarm) {
    if (!u.skarmBas) u.skarmBas = { y: u.skarm.position.y, z: u.skarm.position.z, rx: u.skarm.rotation.x };
    const upp = d.skarm === 'upp', b = u.skarmBas, R = figur.huvudR;
    u.skarm.position.set(0, upp ? R[1] * 0.92 : b.y, upp ? R[2] * 0.95 : b.z);
    u.skarm.rotation.x = upp ? -1.1 : b.rx;
  }
  for (const g of u.harBak || []) {
    if (g.userData.z0 == null) g.userData.z0 = g.position.z;
    g.position.z = g.userData.z0 - (d.harBak || 0);
  }
}

/** Munformen mp ritas om på munduken bara när den har ändrats. */
export function stallMun(ansikte, mp) {
  const mun = ansikte.mun, nyckel = Object.values(mp).map((x) => x.toFixed(2)).join();
  if (nyckel === mun.nyckel) return;
  ritaMun(mun.ctx, mp, mun.farg);
  mun.tex.needsUpdate = true;
  mun.nyckel = nyckel;
}
