/* Tvåhandssteg: ett för-steg hos högerhanden som vänsterhanden gör spegelvänt.
 *
 * Ett för-steg i steg kan ha tvahand: 'konvergera' | 'divergera' | 'studs'. Vänsterhanden
 * får då ett för-steg med samma tid och varaktighet. Vänsterhandens steg byggs speglade
 * (rorelse.js), så en kopia av steget med samma hall rör vänsterhanden spegelvänt kring
 * kroppens mittlinje.
 * Saknas hall: konvergera går mot mittlinjen ('vänster' för högerhanden), divergera bort
 * ('höger'). studs delas i två halva för-steg, in (hall) och ut (motsatt hall), med samma
 * totala tid.
 */
import { V } from './matte.js';
import { hall } from './figur.js';
import { STEGTID } from './rorelse.js';

export const TVAHAND = ['divergera', 'konvergera', 'studs'];

/** Ett stegs varaktighet i sekunder. */
export function stegTid(s) {
  if (!s || typeof s !== 'object') return 0;
  if (s.typ === 'upprepa') return (s.n || 2) * (Array.isArray(s.steg) ? s.steg.reduce((a, x) => a + stegTid(x), 0) : 0);
  return typeof s.tid === 'number' ? s.tid : (STEGTID[s.typ] || 0.3);
}

/** Högerhandens för-steg med tvahand som en lista av vanliga för-steg (studs blir två). */
function tvahandDelar(s) {
  const y = Object.assign({}, s); delete y.tvahand;
  const tid = stegTid(s);
  if (s.tvahand === 'studs') {
    const h = s.hall == null ? 'vänster' : s.hall, mot = V.mul(hall(h), -1);
    return [Object.assign({}, y, { hall: h, tid: tid / 2 }), Object.assign({}, y, { hall: mot, tid: tid / 2 })];
  }
  if (y.hall == null) y.hall = s.tvahand === 'konvergera' ? 'vänster' : 'höger';
  y.tid = tid;
  return [y];
}

/**
 * Lägg in steget ny i listan lista vid tiden a (sekunder). Bara håll-steg får överlappa
 * [a, a + tid]; de delas vid a och slutet. Ger null vid krock med ett eget steg.
 */
function laggInVid(lista, a, ny) {
  const b = a + stegTid(ny), eps = 1e-9, ut = [];
  let t = 0, lagd = false;
  for (const s of lista) {
    const d = stegTid(s), s0 = t, s1 = t + d;
    t = s1;
    if (s1 <= a + eps || s0 >= b - eps) {
      if (!lagd && s0 >= b - eps) { ut.push(ny); lagd = true; }
      ut.push(s); continue;
    }
    if (s.typ !== 'håll') return null;           // krock med ett eget steg i vänsterhanden
    if (s0 < a - eps) ut.push(Object.assign({}, s, { tid: a - s0 }));
    if (!lagd) { ut.push(ny); lagd = true; }
    if (s1 > b + eps) ut.push(Object.assign({}, s, { tid: s1 - b }));
  }
  if (!lagd) {
    if (a > t + eps) ut.push({ typ: 'håll', tid: a - t });
    ut.push(ny);
  }
  return ut;
}

/**
 * Bygg ut tvåhandsstegen. Ger { recept, krockar } där krockar är index i steg vars speglade
 * steg inte kunde läggas in (vänsterhanden har ett eget steg samtidigt).
 * Utan tvåhandssteg lämnas receptet orört (samma objekt).
 */
export function tvahandAnalys(r) {
  const steg = r && Array.isArray(r.steg) ? r.steg : null;
  if (!steg || !steg.some((s) => s && s.tvahand != null)) return { recept: r, krockar: [] };
  const nyaSteg = [], speglade = [], krockar = [];
  let t = 0;
  steg.forEach((s, i) => {
    if (s && s.typ === 'för' && TVAHAND.includes(s.tvahand)) {
      let tt = t;
      for (const d of tvahandDelar(s)) { nyaSteg.push(d); speglade.push({ i, t: tt, steg: Object.assign({}, d) }); tt += d.tid; }
    } else nyaSteg.push(s);
    t += stegTid(s);
  });
  const ut = Object.assign({}, r, { steg: nyaSteg });
  // Vilken lista vänsterhanden läser: stegV (hander 'båda') eller V.steg (V).
  // hander 'båda' utan stegV speglar redan hela steg, så där behövs ingen egen lista.
  let lista = null, satt = null;
  if (r.hander === 'båda' && Array.isArray(r.stegV)) { lista = r.stegV; satt = (l) => { ut.stegV = l; }; }
  else if (r.hander !== 'båda' && r.V && typeof r.V === 'object') {
    lista = Array.isArray(r.V.steg) ? r.V.steg : [];
    satt = (l) => { ut.V = Object.assign({}, r.V, { steg: l }); };
  }
  if (lista) {
    for (const sp of speglade) {
      const ny = laggInVid(lista, sp.t, sp.steg);
      if (ny) lista = ny; else if (!krockar.includes(sp.i)) krockar.push(sp.i);
    }
    satt(lista);
  }
  return { recept: ut, krockar };
}

/** Receptet med tvåhandsstegen utbyggda (se tvahandAnalys). */
export function expanderaTvahand(r) { return tvahandAnalys(r).recept; }
