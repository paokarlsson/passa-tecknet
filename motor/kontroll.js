/* Geometrispärr (B19): kontroller av ett recepts rörelse utan rendering.
 *
 * Alla kontroller tar mellanprov med fast dt över själva tecknet (från
 * slagStart till slagSlut, slutpunkten medräknad). Glidningen från och till
 * vila räknas inte. Varje kontroll ger {varst, t, fel:[{typ, hand, t, varde}]}
 * med högst ett fel per hand (det värsta provet).
 *
 * rackvidd(recept): marginalen mellan armens längd (överarm + underarm) och
 *   avståndet axel -> handled, i meter. Negativ marginal = «för långt».
 * handled(recept): vinkeln i grader mellan underarmen (armbåge -> handled,
 *   armbågen från Tecken.armbage) och handens riktning pose.d. Över
 *   GRANS.handled = «bruten handled».
 * fart(recept): fingertoppens fart i m/s, där fingertoppen är
 *   W + d · handlängd. Över GRANS.fart = «för snabbt».
 *
 * kontrolleraTecken(recept, val): kör alla tre på en och samma tidslinje
 *   och ger {fel:[...], rackvidd, handled, fart}.
 *
 * Proven klipps strikt till [slagStart, slagSlut]. Vilan före och efter
 * tecknet (TID.paus, fore, hall, efter) kan alltså ligga utom räckhåll eller
 * glida hur fort som helst utan att något larmar.
 *
 * Kräver att engine.js är laddad (root.Tecken). Sätter root.TeckenKontroll.
 * Kontaktfel kommer i en senare sprint.
 */
(function (root) {
  'use strict';

  // Gränsvärden. marg: hur långt (meter) handleden får gå utanför räckvidden.
  // handled (grader) och fart (m/s) är satta från mätning i sprint 27 över
  // 6 recept × 10 förvalda tecknare (dt 1/120): största böjning 35,5° (Samir,
  // dricka) -> 35,5 + 15 = 50,5, avrundat uppåt 51°; största fingertoppsfart
  // 1,46 m/s (Mei, dricka) -> 1,46 × 1,5 = 2,2 m/s, avrundat uppåt.
  const GRANS = { dt: 1 / 120, marg: 0, handled: 51, fart: 2.2 };
  const HANDLANGD = 0.18;   // meter, om figuren saknar handlängd

  function hander(recept, tl) {
    const h = [{ hand: 'H', sida: 1, spar: tl.H }];
    if (recept.hander === 'båda' || recept.V) h.push({ hand: 'V', sida: -1, spar: tl.V });
    return h;
  }

  /**
   * Provslingan. Anropar fn(pose, t, hand) för varje prov och hand och tar
   * det värsta värdet per hand. fn ger ett tal där större = sämre, eller null
   * för att hoppa över provet. Ger [{hand, varde, t}] per hand.
   */
  function prov(recept, val, fn, nyHand) {
    const T = root.Tecken;
    const dt = (val && val.dt) || GRANS.dt;
    const tl = (val && val.tl) || T.kompilera(recept);
    const ut = [];
    for (const h of hander(recept, tl)) {
      const stat = nyHand ? nyHand(h) : null;
      let varst = -Infinity, tVarst = tl.slagStart;
      const n = Math.ceil((tl.slagSlut - tl.slagStart) / dt - 1e-9);
      for (let i = 0; i <= n; i++) {
        const t = Math.min(tl.slagStart + i * dt, tl.slagSlut);   // sista provet = slagSlut
        const v = fn(T.poseVid(h.spar, t), t, h, stat);
        if (v != null && v > varst) { varst = v; tVarst = t; }
      }
      ut.push({ hand: h.hand, varde: varst, t: tVarst });
    }
    return { tl, ut };
  }

  /** Sammanfatta per-hand-resultat. tecken = -1 när mindre värde är sämre. */
  function samla(ut, typ, over, tecken, tl) {
    let varst = tecken > 0 ? -Infinity : Infinity, t = tl.slagStart;
    const fel = [];
    for (const r of ut) {
      const v = r.varde * tecken;
      if (tecken > 0 ? v > varst : v < varst) { varst = v; t = r.t; }
      if (r.varde > over) fel.push({ typ, hand: r.hand, t: r.t, varde: v });
    }
    return { varst, t, fel };
  }

  /**
   * Räckvidd för ett recept.
   * @returns {{varst:number, marginal:number, t:number, fel:Array<{typ:string, hand:string, t:number, varde:number}>}}
   *   varst = marginal = minsta marginalen i meter (negativ = för långt).
   */
  function rackvidd(recept, val) {
    const { FIG, V } = root.Tecken;
    const marg = val && val.marg != null ? val.marg : GRANS.marg;
    const arm = FIG.overarm + FIG.underarm;
    // Värdet i slingan är minus marginalen (större = sämre).
    const { tl, ut } = prov(recept, val, (pose, t, h) =>
      V.len(V.sub(pose.W, FIG.axel[h.sida > 0 ? 'H' : 'V'])) - arm);
    const res = samla(ut, 'för långt', marg, -1, tl);
    res.marginal = res.varst;
    return res;
  }

  /** Handledsböjning i grader (största vinkeln mellan underarm och hand). */
  function handled(recept, val) {
    const T = root.Tecken, { FIG, V } = T;
    const grans = val && val.handled != null ? val.handled : GRANS.handled;
    const { tl, ut } = prov(recept, val, (pose, t, h) => {
      const Sx = FIG.axel[h.sida > 0 ? 'H' : 'V'];
      let u;
      if (typeof T.armbage === 'function') {
        const { E, W } = T.armbage(Sx, pose.W, h.sida, pose.phi || 0);
        u = V.norm(V.sub(W, E));
      } else {
        u = V.norm(V.sub(pose.W, Sx));
      }
      const c = Math.max(-1, Math.min(1, V.dot(u, V.norm(pose.d))));
      return Math.acos(c) * 180 / Math.PI;
    });
    return samla(ut, 'bruten handled', grans, 1, tl);
  }

  /** Fingertoppens största fart i m/s. */
  function fart(recept, val) {
    const { FIG, V } = root.Tecken;
    const grans = val && val.fart != null ? val.fart : GRANS.fart;
    const L = FIG.handlangd || HANDLANGD;
    const { tl, ut } = prov(recept, val, (pose, t, h, s) => {
      const P = V.add(pose.W, V.mul(pose.d, L));
      const forra = s.P, tf = s.t;
      s.P = P; s.t = t;
      if (!forra || t - tf < 1e-9) return null;
      return V.len(V.sub(P, forra)) / (t - tf);
    }, () => ({ P: null, t: 0 }));
    const res = samla(ut, 'för snabbt', grans, 1, tl);
    if (!Number.isFinite(res.varst)) res.varst = 0;
    return res;
  }

  /** Alla tre kontrollerna på en gemensam tidslinje (kompileras en gång). */
  function kontrolleraTecken(recept, val) {
    const v = Object.assign({}, val, { tl: (val && val.tl) || root.Tecken.kompilera(recept) });
    const res = { rackvidd: rackvidd(recept, v), handled: handled(recept, v), fart: fart(recept, v) };
    res.fel = [...res.rackvidd.fel, ...res.handled.fel, ...res.fart.fel];
    return res;
  }

  root.TeckenKontroll = { rackvidd, handled, fart, kontrolleraTecken, GRANS };
})(typeof window !== 'undefined' ? window : globalThis);
