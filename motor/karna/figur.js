/* Figuren: tecknarens mått och de namngivna lägena på kroppen.
 *
 * Koordinater: x åt betraktarens höger, y uppåt, z mot betraktaren. Figuren tittar mot
 * betraktaren, så tecknarens högra hand syns till vänster. Riktningar i recepten anges ur
 * TECKNARENS synvinkel: «vänster» är tecknarens vänster.
 *
 * En figur är ett fryst objekt som skickas med till allt som räknar på kroppen. Motorn har
 * inget eget tillstånd: två figurer kan användas samtidigt utan att störa varandra.
 *
 * Figurens vektorer (axelpunkter, lägen, huvudets mitt) är vanliga listor och inte frysta.
 * V8 lagrar en fryst lista på ett sätt som gör vektorräkningen i armlösaren ungefär fyra
 * gånger långsammare. Ingen funktion i motorn ändrar en vektor den får (se matte.js), och
 * test/figur.test.js kör motorn med helt frysta figurer för att hålla det så.
 */
import { V } from './matte.js';

// ------------------------------------------------------------------ riktningar (tecknarens)
export const HALL = {
  upp: [0, 1, 0], ned: [0, -1, 0],
  fram: [0, 0, 1], in: [0, 0, -1],
  vänster: [1, 0, 0], höger: [-1, 0, 0],
};
/** 'upp' | ['fram','höger'] (summan) | [x,y,z] */
export function hall(h) {
  if (Array.isArray(h) && typeof h[0] === 'number') return V.norm(h);
  if (Array.isArray(h)) return V.norm(h.reduce((s, x) => V.add(s, hall(x)), [0, 0, 0]));
  const v = HALL[h];
  if (!v) throw new Error('Okänt håll: ' + h);
  return v;
}
/** Spegla i kroppens mittplan: höger hand blir vänster. */
export const spegla = (v) => [-v[0], v[1], v[2]];

// ------------------------------------------------------------------ lägen
const HUVUD = [0, 0.385, 0.02];
/** Huvudets halvaxlar i meter vid huvudSkala 1. De är lika för alla figurer; skalan ligger i figuren. */
export const HUVUD_R = Object.freeze([0.094, 0.112, 0.1]);
/** Lägen i ansiktet. De följer huvudets storlek och huvudets rörelser. */
export const ANSIKTSLAGEN = ['hjässa', 'panna', 'pannsida', 'tinning', 'öga', 'näsa', 'kind', 'öra', 'mun', 'haka'];
// Sidobundna lägen gäller höger hand och speglas för vänster.
const GRUNDLAGEN = {
  hjässa: [0, 0.497, 0.03],
  panna: [0, 0.445, 0.108],
  pannsida: [-0.066, 0.446, 0.088],
  tinning: [-0.09, 0.415, 0.055],
  öga: [-0.036, 0.4, 0.118],
  näsa: [0, 0.368, 0.135],
  kind: [-0.068, 0.35, 0.098],
  öra: [-0.1, 0.375, 0.01],
  mun: [0, 0.333, 0.122],
  haka: [0, 0.287, 0.108],
  hals: [0, 0.22, 0.07],
  axel: [-0.16, 0.19, 0.06],
  bröst: [0, 0.06, 0.105],
  bröstsida: [-0.09, 0.07, 0.1],
  mage: [0, -0.16, 0.11],
  höft: [-0.17, -0.3, 0.06],         // höftens framsida, samma sida som handen
  neutral: [-0.1, -0.02, 0.27],
  neutralmitt: [0, -0.02, 0.27],
  neutralhög: [-0.1, 0.12, 0.27],
  vila: [-0.215, -0.37, 0.07],
};
/** Lägen som ett steg kan ta kontakt mot: alla lägen på kroppen plus den andra handen. */
export const kontaktNycklar = Object.freeze(Object.keys(GRUNDLAGEN).concat('andra'));

// ------------------------------------------------------------------ figurer
/** Fryser objektet och objekten i det, men inte vektorerna (se filens huvud). */
function frys(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
  for (const v of Object.values(o)) frys(v);
  return Object.freeze(o);
}
const ny = (axelbredd, armSkala, huvudSkala, handskala, balBredd, lage) => frys({
  axel: { H: [-axelbredd, 0.165, 0], V: [axelbredd, 0.165, 0] },
  overarm: 0.275 * armSkala, underarm: 0.25 * armSkala,
  huvud: HUVUD.slice(), huvudR: HUVUD_R.slice(), huvudSkala,
  handskala, balBredd, lage,
});

/**
 * Figuren utan tecknare: måtten som gäller när ingen figur anges. Bröst och mage ligger
 * längre fram än hos någon tecknare ur utseende.js, så den används bara där det inte spelar
 * någon roll vem som tecknar (tester, verktyg). Spelet ritar alltid med en figur ur skapaFigur.
 */
export const GRUNDFIGUR = ny(0.185, 1, 1, 1.18, 0.2, JSON.parse(JSON.stringify(GRUNDLAGEN)));

/** Måtten som skapaFigur utgår från. Ett utseende (utseende.js, los().matt) ändrar några av dem. */
export const STANDARDMATT = Object.freeze({ axelbredd: 0.185, huvudSkala: 1, handSkala: 1.18, armSkala: 1, balBredd: 0.2, brostZ: 0.069, mageZ: 0.064, vilaX: 0.215 });

/**
 * En figur med måtten matt. Olika kroppar har olika axelbredd, huvudstorlek, handstorlek
 * och bröstdjup, och lägena följer med så att händerna hamnar rätt. En tidslinje gäller
 * för den figur den kompilerades med.
 */
export function skapaFigur(matt) {
  const m = Object.assign({}, STANDARDMATT, matt || {});
  const lage = JSON.parse(JSON.stringify(GRUNDLAGEN));
  for (const k of ANSIKTSLAGEN) lage[k] = V.add(HUVUD, V.mul(V.sub(GRUNDLAGEN[k], HUVUD), m.huvudSkala));
  lage.bröst = [0, 0.06, m.brostZ];
  lage.bröstsida = [-0.09, 0.07, m.brostZ - 0.004];
  lage.mage = [0, -0.16, m.mageZ];
  lage.axel = [-(m.axelbredd - 0.025), 0.19, 0.06];
  lage.höft = [-(m.balBredd - 0.03), -0.3, m.mageZ - 0.004];
  lage.vila = [-m.vilaX, -0.37 * (0.4 + 0.6 * m.armSkala), 0.07];
  return ny(m.axelbredd, m.armSkala, m.huvudSkala, m.handSkala, m.balBredd, lage);
}

/** Axelpunkten för sidan (1 höger, -1 vänster) när kroppen står rakt. */
export const axelpunkt = (figur, sida) => figur.axel[sida > 0 ? 'H' : 'V'];

/** Läget namn för handen på sidan sida (speglat för vänster hand). */
export function lage(namn, sida, figur = GRUNDFIGUR) {
  const p = figur.lage[namn];
  if (!p) throw new Error('Okänt läge: ' + namn);
  return sida < 0 ? spegla(p) : p;
}

/**
 * En plats i rummet. En riktning (enhetsvektor ur tecknarens synvinkel, vänster = +x,
 * fram = +z) blir en punkt på armlängds avstånd runt bröstet, i neutralrummets höjd.
 */
export const PLATS_RADIE = 0.34;
export function platsPunkt(riktning, figur = GRUNDFIGUR) {
  const r = V.norm(riktning), L = figur.lage;
  return [L.bröst[0] + r[0] * PLATS_RADIE, L.neutralmitt[1] + r[1] * PLATS_RADIE, L.bröst[2] + r[2] * PLATS_RADIE];
}

// ------------------------------------------------------------------ kroppen och huvudet i rörelse
/** Höftens avstånd under axellinjen: punkten som överkroppen lutas och vrids kring. */
export const KROPP_HOFT = 0.45;
const KROPP_RYCK = 0.035;  // hur högt axlarna dras upp vid axlar = 1

/** Axelpunkten (sida 1 = höger, -1 = vänster) flyttad efter kroppsläget kl { luta, vrid, axlar }. */
export function kroppAxel(sida, kl, figur = GRUNDFIGUR) {
  const S = axelpunkt(figur, sida);
  if (!kl) return S.slice();
  const P = [0, S[1] - KROPP_HOFT, 0];
  let [x, y, z] = V.sub(S, P);
  y += KROPP_RYCK * (kl.axlar || 0);
  const cz = Math.cos(kl.luta || 0), sz = Math.sin(kl.luta || 0);
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  const cy = Math.cos(kl.vrid || 0), sy = Math.sin(kl.vrid || 0);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  return V.add(P, [x, y, z]);
}

/** Nacken: punkten som huvudet vrids kring. */
export function nacke(figur = GRUNDFIGUR) {
  return [figur.huvud[0], figur.huvud[1] - figur.huvudR[1] * (figur.huvudSkala || 1), figur.huvud[2]];
}
/**
 * En punkt i ansiktet följer huvudet. Punkten roteras kring nacken i samma ordning som
 * ritaren vrider huvudet (luta kring z först, sedan vrid kring y, sist nick kring x)
 * och flyttas sedan fram i z. hl = { nick, vrid, luta, fram }.
 */
export function foljHuvud(punkt, hl, figur = GRUNDFIGUR) {
  if (!hl) return punkt.slice();
  const N = nacke(figur);
  let [x, y, z] = V.sub(punkt, N);
  const cz = Math.cos(hl.luta || 0), sz = Math.sin(hl.luta || 0);
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  const cy = Math.cos(hl.vrid || 0), sy = Math.sin(hl.vrid || 0);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  const cx = Math.cos(hl.nick || 0), sx = Math.sin(hl.nick || 0);
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  return [x + N[0], y + N[1], z + N[2] + (hl.fram || 0)];
}
