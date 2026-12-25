/* Kompilera ett recept till en tidslinje för hela figuren.
 *
 * Ett recept beskriver ett tecken: handform, riktning, startläge och steg (se rorelse.js),
 * och vid behov vänsterhand, mun, bryn, huvud, blick, kropp, känsla och tempo.
 * Tidslinjen börjar och slutar i vila. Däremellan ligger slaget, där tecknet utförs:
 *
 *   vila | vägen fram | slaget | hållning | vägen tillbaka | vila
 *        t0 = slagStart        slagSlut
 */
import { V } from './matte.js';
import { GRUNDFIGUR, foljHuvud } from './figur.js';
import { handGeom } from './hand.js';
import { bekvam, vilaPose, armLage } from './arm.js';
import { byggHand, kopia } from './rorelse.js';
import { expanderaTvahand } from './tvahand.js';
import { byggMun, byggBryn, byggHuvud, huvudVid, byggKropp, byggBlick, medAnsikte, medKansla, KANSLA } from './spar.js';
import { poseVid } from './tidslinje.js';

/** Tiderna runt slaget i sekunder. */
export const TID = Object.freeze({ paus: 0.22, fore: 0.44, hall: 0.34, efter: 0.5 });

// Receptets tempo. faktor skalar slagets tider, paus (s) läggs först i slaget, stopp är
// mjukningen in i sista nyckeln ('in' = full fart in i stoppet) och hall skalar hållningen.
const TEMPON = {
  lugn: { faktor: 1.3, paus: 0, stopp: null, hall: 1 },
  snabb: { faktor: 0.75, paus: 0, stopp: null, hall: 1 },
  betonad: { faktor: 1, paus: 0.08, stopp: 'in', hall: 1.5 },
};
/** Namnen på de tempon ett recept kan ha. */
export const TEMPO = Object.freeze(Object.keys(TEMPON));

/** Hur mycket handleden får ge efter för en bekvämare arm när receptet inte säger annat (0–1). */
const BEKVAM = 0.62;

/** Receptet som vänsterhanden följer, eller null när bara högerhanden tecknar. */
function vansterRecept(r) {
  if (r.hander === 'båda') return Object.assign({}, r, { steg: r.stegV || r.steg, start: r.startV || r.start });
  return r.V || null;
}

/** Slagets nyckelposer för båda händerna: { hoger, vanster }. vanster är null utan vänsterhand. */
function byggHander(r, vanR, styrka, figur) {
  // Armlägen (underarm, armbåge ...) räknas på den andra armen. Vänsterhanden siktar på
  // högerarmen i vila; högerhanden på vänsterarmens pose vid nyckelns tid.
  const armIVila = (sida) => {
    const v = vilaPose(sida, figur), pose = Object.assign({}, v, bekvam(v, sida, 0, figur));
    return (namn) => armLage(namn, pose, sida, figur);
  };
  if (!vanR) return { hoger: byggHand(r, 1, { hand: null, arm: armIVila(-1) }, figur), vanster: null };

  // Vänsterhanden byggs först, så att högerhanden kan ta kontakt med den.
  let vanster = byggHand(vanR, -1, { hand: null, arm: armIVila(1) }, figur);
  const vStyrka = vanR.bekvam == null ? styrka : vanR.bekvam;
  const del = (p, namn) => handGeom(p.W, p.d, p.n, -1, p.form, figur).delar[namn];
  let motpart;
  const egnaSteg = r.hander === 'båda' ? r.stegV : r.V && r.V.steg;
  if (Array.isArray(egnaSteg) && egnaSteg.length && !r.vaxelvis) {
    // Vänsterhanden har egna steg och rör sig. Kontakten räknas mot dess pose vid högernyckelns tid.
    const spar = vanster.map((k, i) => {
      const b = bekvam(k, -1, vStyrka, figur);
      return { t: k.t, W: b.W, d: b.d, n: b.n, form: k.form, phi: b.phi, mjuk: i === 0 ? 'io' : k.mjuk || 'io' };
    });
    const pose = (tid) => poseVid(spar, tid || 0);
    motpart = { hand: { pose, del: (namn, tid) => del(pose(tid), namn) }, arm: (namn, tid) => armLage(namn, pose(tid), -1, figur) };
  } else {
    const v0 = Object.assign({}, vanster[0], bekvam(vanster[0], -1, vStyrka, figur));
    motpart = { hand: { pose: () => v0, del: (namn) => del(v0, namn) }, arm: (namn) => armLage(namn, v0, -1, figur) };
  }
  const hoger = byggHand(r, 1, motpart, figur);

  if (r.hander === 'båda' && r.vaxelvis) {          // vänsterhanden i motfas
    const h0 = hoger[0], v0 = vanster[0];
    vanster = hoger.map((k) => {
      const f = V.sub(k.W, h0.W);
      return Object.assign(kopia(v0), { t: k.t, mjuk: k.mjuk, W: V.add(v0.W, [f[0], -f[1], -f[2]]) });
    });
  }
  return { hoger, vanster };
}

/** Nycklarna med tempot tp: skalade tider, en paus först och ett hårdare stopp. */
function medTempo(nycklar, tp) {
  if (!nycklar) return nycklar;
  let ut = nycklar.map((k) => Object.assign({}, k, { t: k.t * tp.faktor }));
  if (tp.paus) ut = [ut[0], Object.assign({}, ut[0], { t: tp.paus, mjuk: 'io' })].concat(ut.slice(1).map((k) => Object.assign(k, { t: k.t + tp.paus })));
  if (tp.stopp && ut.length > 2) ut[ut.length - 1].mjuk = tp.stopp;
  return ut;
}

/**
 * Kompilera ett recept till en tidslinje (se tidslinje.js) för figuren val.figur.
 * Utan figur används GRUNDFIGUR.
 */
export function kompilera(recept, { figur = GRUNDFIGUR } = {}) {
  const kansla = recept && recept.kansla;
  const r = expanderaTvahand(medKansla(medAnsikte(recept)));
  const styrka = r.bekvam == null ? BEKVAM : r.bekvam;
  const vanR = vansterRecept(r);
  let { hoger, vanster } = byggHander(r, vanR, styrka, figur);

  let hallTid = TID.hall;
  if (r.tempo != null) {
    if (!Object.prototype.hasOwnProperty.call(TEMPON, r.tempo)) throw new Error('Okänt tempo: ' + r.tempo);
    const tp = TEMPON[r.tempo];
    hoger = medTempo(hoger, tp);
    vanster = medTempo(vanster, tp);
    hallTid = TID.hall * tp.hall;
  }
  const sistaT = (n) => (n && n.length ? n[n.length - 1].t : 0);
  const slag = Math.max(sistaT(hoger), sistaT(vanster));
  const t0 = TID.paus + TID.fore;
  const total = t0 + slag + hallTid + TID.efter + TID.paus;

  // Handmål i ansiktet följer huvudspåret. Utan huvudspår rörs ingenting.
  const huvud = byggHuvud(r, t0, slag), foljer = !!r.huvud;
  const kropp = byggKropp(r, t0, slag);
  const handspar = (nycklar, sida, st) => {
    const ut = [];
    const med = (p, t, mjuk, k) => {
      const b = bekvam(p, sida, k, figur);
      const W = foljer && p.ans ? foljHuvud(b.W, huvudVid(huvud, t), figur) : b.W;
      ut.push({ t, W, d: b.d, n: b.n, form: p.form, phi: b.phi, mjuk: mjuk || 'io' });
    };
    const vila = vilaPose(sida, figur);
    med(vila, 0, 'io', 0); med(vila, TID.paus, 'io', 0);
    if (nycklar) {
      nycklar.forEach((k, i) => med(k, t0 + k.t, i === 0 ? 'io' : k.mjuk, st));
      med(nycklar[nycklar.length - 1], t0 + slag + hallTid, 'io', st);
      med(vila, t0 + slag + hallTid + TID.efter, 'io', 0);
    }
    med(vila, total, 'io', 0);
    return ut;
  };
  const tl = {
    ord: r.ord, total, slagStart: t0, slagSlut: t0 + slag, figur,
    H: handspar(hoger, 1, styrka),
    V: handspar(vanster, -1, vanR && vanR.bekvam != null ? vanR.bekvam : styrka),
    mun: byggMun(r, t0, slag),
    bryn: byggBryn(r, t0, slag),
    huvud,
    blick: byggBlick(r, t0, slag),
  };
  // Kroppsspåret och ögonlockens vilonivå finns bara när receptet ger dem.
  if (r.kropp) tl.kropp = kropp;
  if (kansla !== undefined && KANSLA[kansla].ogon) tl.ogon = KANSLA[kansla].ogon;
  return tl;
}
