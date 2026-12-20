/* Geometrispärr (B19): kontroller av ett recepts rörelse utan rendering.
 *
 * rackvidd(recept) tar mellanprov med fast dt över själva tecknet (från
 * slagStart till slagSlut, slutpunkten medräknad). Glidningen från och till
 * vila räknas inte. För varje prov mäts marginalen mellan armens längd
 * (överarm + underarm) och avståndet axel -> handled. En negativ marginal
 * betyder att handen ligger utanför armens räckvidd: felet «för långt».
 *
 * Kräver att engine.js är laddad (root.Tecken). Sätter root.TeckenKontroll.
 * Bruten handled, för snabbt och kontaktfel kommer i en senare sprint.
 */
(function (root) {
  'use strict';

  // Gränsvärden. marg: hur långt (meter) handleden får gå utanför räckvidden.
  const GRANS = { dt: 1 / 120, marg: 0 };

  /**
   * Räckvidd för ett recept.
   * @returns {{marginal:number, t:number, fel:Array<{typ:string, hand:string, t:number, varde:number}>}}
   *   marginal = minsta marginalen i meter (negativ = för långt), t = tiden där
   *   den inträffar, fel = högst ett fel per hand (det värsta provet).
   */
  function rackvidd(recept, val) {
    const T = root.Tecken;
    const { FIG, V } = T;
    const dt = (val && val.dt) || GRANS.dt;
    const marg = val && val.marg != null ? val.marg : GRANS.marg;
    const tl = T.kompilera(recept);
    const arm = FIG.overarm + FIG.underarm;
    const hander = [{ hand: 'H', sida: 1, spar: tl.H }];
    if (recept.hander === 'båda' || recept.V) hander.push({ hand: 'V', sida: -1, spar: tl.V });

    let marginal = Infinity, tMin = tl.slagStart;
    const fel = [];
    for (const { hand, sida, spar } of hander) {
      const Sx = FIG.axel[sida > 0 ? 'H' : 'V'];
      let varst = Infinity, tVarst = tl.slagStart;
      const n = Math.ceil((tl.slagSlut - tl.slagStart) / dt - 1e-9);
      for (let i = 0; i <= n; i++) {
        const t = Math.min(tl.slagStart + i * dt, tl.slagSlut);   // sista provet = slagSlut
        const pose = T.poseVid(spar, t);
        const m = arm - V.len(V.sub(pose.W, Sx));
        if (m < varst) { varst = m; tVarst = t; }
      }
      if (varst < marginal) { marginal = varst; tMin = tVarst; }
      if (varst < -marg) fel.push({ typ: 'för långt', hand, t: tVarst, varde: varst });
    }
    return { marginal, t: tMin, fel };
  }

  root.TeckenKontroll = { rackvidd, GRANS };
})(typeof window !== 'undefined' ? window : globalThis);
