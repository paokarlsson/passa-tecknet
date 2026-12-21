/* Flera tecken i följd: en tidslinje där tecknen glider ihop, och huvudrörelser över en fras. */
import { V, ortho } from './matte.js';
import { GRUNDFIGUR, platsPunkt } from './figur.js';
import { HUVUDLAGE, HUVUD_SVANG } from './spar.js';
import { kompilera, TID } from './kompilera.js';
import { poseVid } from './tidslinje.js';

/**
 * Kompilera flera recept till en tidslinje där tecknen glider ihop. Händerna går direkt
 * från ett teckens sista pose till nästa teckens första under val.overgang sekunder
 * (standard 0,2, begränsat till 0,15–0,25). Vila finns bara i början och slutet.
 * Tidslinjen får delar = [{ ord, start, slagStart, slagSlut }], en per tecken.
 *
 * val.figur: figuren som tecknar (annars GRUNDFIGUR).
 * val.kansla: en känsla för alla tecken som inte har en egen.
 * val.platser[i]: en riktning för tecken i. Högerhandens slag flyttas så att hållet hamnar i
 *   platsens punkt (platsPunkt) och fingrarna pekar ut mot den.
 */
export function kedja(recept, val = {}) {
  const figur = val.figur || GRUNDFIGUR;
  const tl = kedjaUtanPlats(recept, val, figur);
  if (!val.platser) return tl;
  const H = tl.H.map((n) => Object.assign({}, n));
  tl.delar.forEach((del, i) => {
    const r = val.platser[i];
    if (!Array.isArray(r)) return;
    const mal = platsPunkt(r, figur);
    const a = del.slagStart, b = del.slagSlut + TID.hall;
    const flytt = V.sub(mal, poseVid(tl.H, del.slagSlut).W);
    const d = V.norm(V.sub(mal, figur.lage.bröst));
    for (const n of H) {
      if (n.t < a - 1e-6 || n.t > b + 1e-6) continue;
      n.W = V.add(n.W, flytt);
      n.d = d;
      n.n = ortho(d, n.n)[1];
    }
    del.platsPunkt = mal;
  });
  return Object.assign({}, tl, { H });
}

function kedjaUtanPlats(recept, val, figur) {
  let lista = (Array.isArray(recept) ? recept : [recept]).filter(Boolean);
  if (!lista.length) throw new Error('kedja: inga recept');
  if (val.kansla !== undefined) lista = lista.map((r) => (r.kansla === undefined ? Object.assign({}, r, { kansla: val.kansla }) : r));
  const ov = Math.min(0.25, Math.max(0.15, typeof val.overgang === 'number' ? val.overgang : 0.2));
  const tecken = lista.map((r) => kompilera(r, { figur }));
  if (tecken.length === 1) {
    const k = tecken[0];
    return Object.assign({}, k, { delar: [{ ord: k.ord, start: 0, slagStart: k.slagStart, slagSlut: k.slagSlut }] });
  }
  const ut = { H: [], V: [], mun: [], bryn: [], huvud: [], blick: [], kropp: [] }, delar = [];
  const sist = tecken.length - 1;
  let slut = 0;
  tecken.forEach((k, i) => {
    // Av varje tecken tas biten [a, b]: första tecknet från sin vila, sista till sin vila.
    const a = i === 0 ? 0 : k.slagStart;
    const b = i === sist ? k.total : k.slagSlut + TID.hall;
    const forskj = i === 0 ? 0 : slut + ov - a;
    for (const hand of ['H', 'V']) {
      const spar = k[hand];
      const kant = (t, mjuk) => Object.assign({}, poseVid(spar, t), { t: t + forskj, mjuk });
      ut[hand].push(kant(a, 'io'));
      for (const n of spar) if (n.t > a + 1e-6 && n.t < b - 1e-6) ut[hand].push(Object.assign({}, n, { t: n.t + forskj }));
      ut[hand].push(kant(b, 'io'));
    }
    for (const falt of ['mun', 'bryn', 'huvud', 'blick', 'kropp']) {
      const spar = k[falt];
      if (!spar || !spar.length) continue;
      let fore = spar[0];
      for (const n of spar) if (n.t <= a) fore = n;
      ut[falt].push({ t: a + forskj, p: fore.p });
      for (const n of spar) if (n.t > a + 1e-6 && n.t <= b) ut[falt].push(Object.assign({}, n, { t: n.t + forskj }));
    }
    delar.push({ ord: k.ord, start: a + forskj, slagStart: k.slagStart + forskj, slagSlut: k.slagSlut + forskj });
    slut = b + forskj;
  });
  const medKropp = lista.some((r) => r.kropp);
  // Ögonlockens vilonivå gäller hela kedjan bara när alla tecken har samma.
  const ogon = tecken[0].ogon;
  const sammaOgon = ogon !== undefined && tecken.every((k) => k.ogon === ogon);
  return {
    ...(medKropp ? { kropp: ut.kropp } : {}),
    ...(sammaOgon ? { ogon } : {}),
    ord: tecken.map((k) => k.ord).join(' '), total: slut, figur,
    slagStart: delar[0].slagStart, slagSlut: delar[sist].slagSlut, overgang: ov, delar,
    H: ut.H, V: ut.V, mun: ut.mun, bryn: ut.bryn, huvud: ut.huvud, blick: ut.blick,
  };
}

/**
 * Huvudspår över en hel fras. recepter spelas i följd, vart och ett under sin kompilerade
 * total (tecken i startar vid summan av de föregåendes total). lage är ett rörelseläge ur
 * HUVUDLAGE ('skaka' eller 'nick') som läggs från första tecknets slagstart till sista
 * tecknets slagslut. Tecknens egna huvudlägen (luta, fram ...) behålls förskjutna i tid;
 * deras egna svängningar behålls där frasrörelsen inte gäller.
 * Returnerar spåret (för huvudVid) med spar.total och spar.delar = [{ start, slut }].
 */
export function frasHuvud(recepter, lage, { figur = GRUNDFIGUR } = {}) {
  const p = HUVUDLAGE[lage];
  if (!p || !p.rorelse) throw new Error('Okänt huvudläge för fras: ' + lage);
  const neutral = HUVUDLAGE.neutral, spar = [{ t: 0, p: neutral }], egna = [];
  spar.svang = []; spar.delar = [];
  let off = 0, a = null, b = 0;
  (recepter || []).forEach((r) => {
    const tl = kompilera(r, { figur });
    spar.delar.push({ start: off, slut: off + tl.total });
    if (a === null) a = off + tl.slagStart;
    b = off + tl.slagSlut;
    (tl.huvud || []).slice(1).forEach((k) => spar.push({ t: off + k.t, p: k.p }));
    (tl.huvud.svang || []).forEach((s) => egna.push({ rorelse: s.rorelse, a: off + s.a, b: off + s.b }));
    off += tl.total;
  });
  spar.total = off;
  if (a === null || b <= a) return spar;
  const sv = HUVUD_SVANG[p.rorelse];
  const fart = sv.perioder / 0.8;                                  // ungefär som i ett tecken
  spar.svang.push({ rorelse: p.rorelse, a, b, perioder: Math.max(sv.perioder, Math.round((b - a) * fart) + 0.5), ton: 0.15 });
  // Egna svängningar: bara delarna utanför frasrörelsen.
  egna.forEach((s) => {
    if (s.a < a) spar.svang.push({ rorelse: s.rorelse, a: s.a, b: Math.min(s.b, a) });
    if (s.b > b) spar.svang.push({ rorelse: s.rorelse, a: Math.max(s.a, b), b: s.b });
  });
  spar.svang = spar.svang.filter((s) => s.b - s.a > 1e-6);
  return spar;
}
