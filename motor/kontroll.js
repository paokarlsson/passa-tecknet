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
 * kontrolleraTecken(recept, val): kör alla (även kollision och bild) på en och samma tidslinje
 *   och ger {fel:[...], rackvidd, handled, fart, kollision, bild}.
 *
 * Proven klipps strikt till [slagStart, slagSlut]. Vilan före och efter
 * tecknet (TID.paus, fore, hall, efter) kan alltså ligga utom räckhåll eller
 * glida hur fort som helst utan att något larmar.
 *
 * kollision(recept, val) (B20): hur djupt handen går in i kroppen, i mm.
 *   Huvudet är en ellipsoid (FIG.huvud, FIG.huvudR × huvudSkala) och bålen en
 *   låda från bröstets framsida (LAGE.bröst) bakåt. Mätpunkter per hand:
 *   handleden, mitten av handen och fingertoppen. Fel «genom huvudet» eller
 *   «genom bålen» med varde = mm in i kroppsdelen och text med ord och tid.
 *   Undantag: om receptet tar kontakt med en kroppsdel (start eller steg med
 *   kontakt/mot i ett läge ur Tecken.kontaktNycklar) får handen ligga upp till
 *   GRANS.kontaktMm in i just den kroppsdelen. Förenkling i denna andel:
 *   undantaget gäller hela tecknet, inte bara kontaktsteget.
 *
 * bild(recept, val) (B20): att handen syns i bild under slaget. Bilden är en
 *   ruta i figurens koordinater i meter, GRANS.bild = { x: 0.5, upp: 0.45,
 *   ned: -0.45 } räknat från bildens centrum (0, GRANS.bild.mitt). Värdena är
 *   valda mot kamerans faktiska utsnitt i render3d.js: PerspectiveCamera med
 *   fov 21°, avstånd 3,3 m, sikte y = 0,115 och zoom 1,22 × 0,96 (app/index.html,
 *   kvadratisk duk) ger halva bildhöjden 3,3 · tan(10,5°) / 1,171 ≈ 0,52 m i
 *   figurens plan z = 0. Rutan ligger alltså 2 cm innanför kanten åt sidorna
 *   och 7 cm innanför uppåt och nedåt. Perspektivet räknas inte med (djupet z
 *   ignoreras): en hand 0,3 m framför figuren förstoras cirka 10 % i bild,
 *   vilket marginalen bara delvis täcker. Mätpunkter som i kollision (handled, handmitt, fingertopp).
 *   varde = mm som den värsta punkten ligger utanför rutan (positivt =
 *   utanför). Fel «utanför bild» med text med ord och tid.
 *
 * Kräver att engine.js är laddad (root.Tecken). Sätter root.TeckenKontroll.
 */
(function (root) {
  'use strict';

  // Gränsvärden. marg: hur långt (meter) handleden får gå utanför räckvidden.
  // handled (grader) och fart (m/s) är satta från mätning i sprint 27 över
  // 6 recept × 10 förvalda tecknare (dt 1/120): största böjning 35,5° (Samir,
  // dricka) -> 35,5 + 15 = 50,5, avrundat uppåt 51°; största fingertoppsfart
  // 1,46 m/s (Mei, dricka) -> 1,46 × 1,5 = 2,2 m/s, avrundat uppåt.
  const GRANS = { dt: 1 / 120, marg: 0, handled: 51, fart: 2.2, kontaktMm: 10,
    bild: { x: 0.5, upp: 0.45, ned: -0.45, mitt: 0.115 } };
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

  // Kroppsdelar för kollision: vilka kontaktlägen som hör till vilken del.
  const HUVUDLAGEN = ['hjässa', 'panna', 'pannsida', 'tinning', 'öga', 'näsa', 'kind', 'öra', 'mun', 'haka'];
  const BALLAGEN = ['hals', 'axel', 'bröst', 'bröstsida', 'mage'];
  const BAL = { bak: -0.1, topp: 0.15, botten: -0.32 };   // meter; bredd = FIG.balBredd × 0.75 åt varje sida

  /** Kroppsdelar som receptet tar kontakt med (start och steg, även i upprepa). */
  function kontaktDelar(recept) {
    const nycklar = root.Tecken.kontaktNycklar || [];
    const delar = new Set();
    const titta = (s) => {
      if (!s) return;
      const l = s.kontakt || s.mot;
      if (l && nycklar.includes(l)) {
        if (HUVUDLAGEN.includes(l)) delar.add('huvudet');
        if (BALLAGEN.includes(l)) delar.add('bålen');
      }
      if (Array.isArray(s.steg)) s.steg.forEach(titta);
    };
    for (const r of [recept, recept.V].filter(Boolean)) {
      titta(r.start); titta(r.startV);
      (r.steg || []).forEach(titta); (r.stegV || []).forEach(titta);
    }
    return delar;
  }

  /** Djup i meter in i huvudets ellipsoid (negativt = utanför). */
  function djupHuvud(P) {
    const { FIG, V } = root.Tecken;
    const sk = FIG.huvudSkala || 1, c = FIG.huvud, R = FIG.huvudR;
    const v = V.sub(P, c);
    const q = Math.hypot(v[0] / (R[0] * sk), v[1] / (R[1] * sk), v[2] / (R[2] * sk));
    if (q < 1e-9) return Math.min(R[0], R[1], R[2]) * sk;
    return (1 - q) * V.len(v) / q;   // avstånd längs strålen från centrum till ytan
  }

  /** Djup i meter in i bålens låda (negativt = utanför). */
  function djupBal(P) {
    const { FIG, LAGE } = root.Tecken;
    const fram = Math.min(LAGE.bröst[2], LAGE.mage[2]);
    const halv = (FIG.balBredd || 0.2) * 0.75;
    return Math.min(fram - P[2], P[2] - BAL.bak, halv - Math.abs(P[0]), BAL.topp - P[1], P[1] - BAL.botten);
  }

  /** Handen genom huvudet eller bålen: fel med varde i mm in i kroppsdelen. */
  function kollision(recept, val) {
    const { FIG, V } = root.Tecken;
    const tol = (val && val.kontaktMm != null ? val.kontaktMm : GRANS.kontaktMm);
    const L = FIG.handlangd || HANDLANGD;
    const delar = kontaktDelar(recept);
    const v = Object.assign({}, val, { tl: (val && val.tl) || root.Tecken.kompilera(recept) });
    const fel = [];
    let varst = -Infinity, tVarst = v.tl.slagStart;
    for (const [del, djup] of [['huvudet', djupHuvud], ['bålen', djupBal]]) {
      const grans = delar.has(del) ? tol : 0;
      const { tl, ut } = prov(recept, v, (pose) => {
        const d = V.norm(pose.d);
        let m = -Infinity;
        for (const f of [0, 0.5, 1]) m = Math.max(m, djup(V.add(pose.W, V.mul(d, L * f))));
        return m * 1000;
      });
      for (const r of ut) {
        if (r.varde > varst) { varst = r.varde; tVarst = r.t; }
        if (r.varde > grans) {
          const mm = Math.round(r.varde);
          fel.push({ typ: 'genom ' + del, hand: r.hand, t: r.t, varde: r.varde,
            text: `${recept.ord || 'tecken'} vid ${(r.t - tl.slagStart).toFixed(2)} s: handen går ${mm} mm in i ${del}` });
        }
      }
    }
    return { varst, t: tVarst, fel, kontakt: [...delar] };
  }

  /** Hur många meter punkten P ligger utanför bildrutan (negativt = innanför). */
  function utanforBild(P, b) {
    const x = P[0], y = P[1] - b.mitt;
    return Math.max(Math.abs(x) - b.x, y - b.upp, b.ned - y);
  }

  /** Handen utanför bild: fel med varde i mm utanför rutan GRANS.bild. */
  function bild(recept, val) {
    const { FIG, V } = root.Tecken;
    const b = Object.assign({}, GRANS.bild, val && val.bild);
    const L = FIG.handlangd || HANDLANGD;
    const { tl, ut } = prov(recept, val, (pose) => {
      const d = V.norm(pose.d);
      let m = -Infinity;
      for (const f of [0, 0.5, 1]) m = Math.max(m, utanforBild(V.add(pose.W, V.mul(d, L * f)), b));
      return m * 1000;
    });
    const res = samla(ut, 'utanför bild', 0, 1, tl);
    for (const f of res.fel) {
      f.text = `${recept.ord || 'tecken'} vid ${(f.t - tl.slagStart).toFixed(2)} s: handen är ${Math.round(f.varde)} mm utanför bild`;
    }
    return res;
  }

  /** Alla kontrollerna på en gemensam tidslinje (kompileras en gång). */
  function kontrolleraTecken(recept, val) {
    const v = Object.assign({}, val, { tl: (val && val.tl) || root.Tecken.kompilera(recept) });
    const res = { rackvidd: rackvidd(recept, v), handled: handled(recept, v), fart: fart(recept, v), kollision: kollision(recept, v), bild: bild(recept, v) };
    res.fel = [...res.rackvidd.fel, ...res.handled.fel, ...res.fart.fel, ...res.kollision.fel, ...res.bild.fel];
    return res;
  }

  root.TeckenKontroll = { rackvidd, handled, fart, kollision, bild, kontrolleraTecken, GRANS };
})(typeof window !== 'undefined' ? window : globalThis);
