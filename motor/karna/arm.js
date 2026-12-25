/* Armen: omvänd kinematik från axel till handled, en bekväm handled och lägena på armen. */
import { V, rad, clamp, rot, ortho } from './matte.js';
import { GRUNDFIGUR, axelpunkt, spegla } from './figur.js';
import { handform, handGeom } from './hand.js';

/**
 * Det i armbågens läge som inte beror på svängvinkeln: riktningen al axel -> handled, foten på den
 * linjen, avståndet h ut till armbågen och riktningen p dit vid vinkeln noll. W flyttas inom armlängd.
 */
function armRam(Sx, W, sida, figur) {
  const a = figur.overarm, b = figur.underarm;
  let v = V.sub(W, Sx), c = V.len(v);
  const cMax = a + b - 0.004, cMin = Math.abs(a - b) + 0.02;
  if (c > cMax) { W = V.mad(Sx, V.norm(v), cMax); v = V.sub(W, Sx); c = cMax; }
  if (c < cMin) { W = V.mad(Sx, V.norm(v), cMin); v = V.sub(W, Sx); c = cMin; }
  const al = V.mul(v, 1 / c);
  const x = (a * a - b * b + c * c) / (2 * c);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const pol = [-0.6 * sida, -0.76, -0.22];
  let p = V.sub(pol, V.mul(al, V.dot(pol, al)));
  if (V.len(p) < 1e-4) p = [-sida, 0, 0];
  return { W, al, h, p: V.norm(p), fot: V.mad(Sx, al, x) };
}
/** Armbågens läge för svängvinkeln phi runt linjen axel -> handled. */
export function armbage(Sx, W, sida, phi, figur = GRUNDFIGUR) {
  const ram = armRam(Sx, W, sida, figur);
  return { E: V.mad(ram.fot, rot(ram.p, ram.al, phi * sida), ram.h), W: ram.W };
}
/**
 * Den svängvinkel som ger minst bruten handled och en rimlig armbåge.
 * Slingan körs över hundra gånger per nyckelpose. Därför räknar den med tal i stället för
 * vektorlistor: listorna gjorde kompileringen flera gånger långsammare. E är samma som i armbage.
 */
function valjPhi(Sx, W, d, sida, figur) {
  const ram = armRam(Sx, W, sida, figur);
  const { al, p, h, fot } = ram;
  const kx = al[1] * p[2] - al[2] * p[1], ky = al[2] * p[0] - al[0] * p[2], kz = al[0] * p[1] - al[1] * p[0];
  const langs = al[0] * p[0] + al[1] * p[1] + al[2] * p[2];
  let best = 0, bestK = 1e9;
  for (let g = -40; g <= 85; g += 5) {
    const phi = rad(g), c = Math.cos(phi * sida), s = Math.sin(phi * sida), m = langs * (1 - c);
    const Ex = fot[0] + (p[0] * c + kx * s + al[0] * m) * h;
    const Ey = fot[1] + (p[1] * c + ky * s + al[1] * m) * h;
    const Ez = fot[2] + (p[2] * c + kz * s + al[2] * m) * h;
    const ux = ram.W[0] - Ex, uy = ram.W[1] - Ey, uz = ram.W[2] - Ez, l = Math.hypot(ux, uy, uz) || 1;
    const boj = Math.acos(clamp(ux / l * d[0] + uy / l * d[1] + uz / l * d[2], -1, 1));
    let k = Math.pow(Math.max(0, boj - rad(15)), 2) * 0.5 + phi * phi * 0.5;
    if (Ey > Sx[1] + 0.02) k += (Ey - Sx[1] - 0.02) * 7;                     // armbågen högt
    if (Ez < -0.1) k += (-0.1 - Ez) * 8;                                      // bakom ryggen
    const inne = figur.balBredd - Math.abs(Ex);
    if (inne > 0 && Ez < 0.1) k += inne * 10;                                 // inne i bålen
    if (Ex * sida > 0.02) k += Ex * sida * 5;                                 // över mittlinjen
    if (k < bestK) { bestK = k; best = phi; }
  }
  return best;
}
/**
 * Bekväm handled. Formbeskrivningens riktning är ett av sex håll, men en
 * riktig hand följer underarmen en bit på vägen. Vrid handen mot underarmen
 * i förhållande till hur bruten handleden annars blir.
 */
export function bekvam(p, sida, styrka, figur = GRUNDFIGUR) {
  const Sx = axelpunkt(figur, sida);
  let d = p.d, n = p.n, W = p.W, phi = 0;
  for (let varv = 0; varv < 4; varv++) {
    phi = valjPhi(Sx, W, d, sida, figur);
    if (!styrka) break;
    const r = armbage(Sx, W, sida, phi, figur);
    const u = V.norm(V.sub(r.W, r.E));
    const boj = Math.acos(clamp(V.dot(u, p.d), -1, 1));
    const a = clamp((boj - rad(10)) * styrka, 0, rad(50));
    let ax = V.cross(p.d, u);
    if (a < 1e-3 || V.len(ax) < 1e-4) { d = p.d; n = p.n; }
    else { ax = V.norm(ax); d = V.norm(rot(p.d, ax, a)); n = V.norm(rot(p.n, ax, a)); }
    W = p.los ? p.los(d, n, p.form) : p.W;
  }
  phi = valjPhi(Sx, W, d, sida, figur);
  return { W, d, n, phi };
}

const VILA = { form: 'avslappnad', d: [0.08, -1, 0.16], n: [1, 0, 0.25] };

/** Handens pose i vila, hängande vid sidan. */
export function vilaPose(sida, figur = GRUNDFIGUR) {
  const dn = ortho(VILA.d, VILA.n);
  let d = dn[0], n = dn[1], W = figur.lage.vila;
  if (sida < 0) { d = spegla(d); n = spegla(n); W = spegla(W); }
  // Håll viloläget inom armlängd, på samma sätt som armbage gör vid ritning.
  const Sx = axelpunkt(figur, sida), v = V.sub(W, Sx), c = V.len(v), cMax = figur.overarm + figur.underarm - 0.004;
  if (c > cMax) W = V.mad(Sx, V.mul(v, 1 / c), cMax);
  return { W, d, n, form: handform(VILA.form) };
}

/**
 * Lägen på den andra (passiva) armen. De är inga fasta punkter utan räknas ur armens
 * pose { W, d, n, form, phi } (som i spåren) och följer armen när den rör sig.
 * sida är den passiva armens sida (-1 vänster, 1 höger). Ger en punkt i världen.
 */
export const ARMLAGEN = ['överarm', 'armbåge', 'underarm', 'handled', 'handrygg'];
export function armLage(namn, pose, sida, figur = GRUNDFIGUR) {
  if (ARMLAGEN.indexOf(namn) < 0) throw new Error('Okänt armläge: ' + namn);
  const Sx = axelpunkt(figur, sida);
  const { E, W } = armbage(Sx, pose.W, sida, pose.phi || 0, figur);
  // Punkt på armens yta mitt på ett segment, åt det håll som ligger närmast framåt.
  const yta = (A, B, r) => {
    const ax = V.norm(V.sub(B, A));
    let ut = V.sub([0, 0, 1], V.mul(ax, ax[2]));
    if (V.len(ut) < 1e-4) ut = V.sub([0, 1, 0], V.mul(ax, ax[1]));
    return V.mad(V.lerp(A, B, 0.5), V.norm(ut), r);
  };
  if (namn === 'överarm') return yta(Sx, E, 0.04);
  if (namn === 'underarm') return yta(E, W, 0.032);
  if (namn === 'armbåge') {
    const inat = V.add(V.norm(V.sub(Sx, E)), V.norm(V.sub(W, E)));
    return V.len(inat) < 1e-4 ? E : V.mad(E, V.norm(inat), -0.03);   // armbågsspetsen
  }
  const g = handGeom(W, pose.d, pose.n, sida, pose.form || handform('flat'), figur).delar;
  return namn === 'handled' ? g.handled : g.rygg;
}
