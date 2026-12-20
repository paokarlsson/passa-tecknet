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
 * kontrolleraTecken(recept, val): kör alla (även kollision, bild och kontaktfel) på en och samma
 *   tidslinje och ger {fel:[...], rackvidd, handled, fart, kollision, bild, kontaktfel}.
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
 *   B14: har val.utseende (eller recept.utseende) en huvudbonad som inte är 'ingen'
 *   mäts även tillbehörskapslarna (TeckenUtseende.tillbehorKapslar): fel «genom
 *   hatten» (huvudbonaden) och «genom håret» (hårkapslar). Vid kontakt med huvudet
 *   får de samma tolerans som huvudet och brättets kapslar räknas inte.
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

  /** B14: djup i meter in i en tillbehörskapsel (r minus avståndet till segmentet,
   *  positivt inuti). Kapseln ligger relativt huvudet och följer huvudPos (standard
   *  FIG.huvud) och huvudSkala, som djupHuvud. */
  function djupKapsel(P, kapsel, huvudPos) {
    const { FIG, V } = root.Tecken;
    const sk = FIG.huvudSkala || 1, c = huvudPos || FIG.huvud;
    const a = V.add(c, V.mul(kapsel.a, sk)), b = V.add(c, V.mul(kapsel.b, sk));
    const ab = V.sub(b, a), l2 = V.dot(ab, ab);
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, V.dot(V.sub(P, a), ab) / l2)) : 0;
    return kapsel.r * sk - V.len(V.sub(P, V.mad(a, ab, t)));
  }

  /** Djup i meter in i bålens låda (negativt = utanför). */
  function djupBal(P) {
    const { FIG, LAGE } = root.Tecken;
    const fram = Math.min(LAGE.bröst[2], LAGE.mage[2]);
    const halv = (FIG.balBredd || 0.2) * 0.75;
    return Math.min(fram - P[2], P[2] - BAL.bak, halv - Math.abs(P[0]), BAL.topp - P[1], P[1] - BAL.botten);
  }

  /** B14: djupfunktioner [[del, P => djup]] för tecknarens tillbehör, en per del
   *  ('hatten' för huvudbonaden, 'håret' för hårkapslarna), max över delens kapslar.
   *  Tom lista utan TeckenUtseende eller utan huvudbonad. Vid avsiktlig kontakt med
   *  huvudet tas brättets kapslar bort, så att pannkontakt med hatt inte larmar. */
  /** K4: vad som flyttas undan när handen arbetar vid huvudet. delar: Set/lista med
   *  kroppsdelar (från kontaktDelar) eller ett recept. Ren funktion, samma svar används av
   *  kontrollens kapslar och av render3d (val.huvudUndan i visaPoser), så att det som
   *  ritas stämmer med det som mäts. bratte: andel av hattbrättet som är kvar (0 = indraget),
   *  skarm: 'fram' eller 'upp' (kepsens skärm uppfälld mot kullen), harBak: meter som långt
   *  hår och page-lugg skjuts bakåt bakom pannlinjen. */
  function huvudUndan(delar) {
    if (delar && !(delar instanceof Set) && !Array.isArray(delar)) delar = kontaktDelar(delar);
    const vid = !!delar && (delar instanceof Set ? delar.has('huvudet') : delar.includes('huvudet'));
    return vid ? { bratte: 0, skarm: 'upp', harBak: 0.02 } : { bratte: 1, skarm: 'fram', harBak: 0 };
  }

  function tillbehorDjup(u, delar) {
    const TU = root.TeckenUtseende;
    if (!u || !TU || !TU.tillbehorKapslar || !u.huvudbonad || u.huvudbonad === 'ingen') return [];
    const alla = TU.tillbehorKapslar(u);
    const antalBonad = TU.tillbehorKapslar(Object.assign({}, u, { har: 'kort' })).length;
    const grupper = { hatten: [], håret: [] }, undan = huvudUndan(delar);
    alla.forEach((k, i) => {
      const namn = String(k.namn || '');
      if (undan.bratte === 0 && namn.startsWith('brätte')) return;
      if (undan.skarm === 'upp' && namn === 'skärm') return;      // uppfälld skärm ligger mot kullen
      if (undan.harBak && i >= antalBonad) k = Object.assign({}, k, { a: [k.a[0], k.a[1], k.a[2] - undan.harBak], b: [k.b[0], k.b[1], k.b[2] - undan.harBak] });
      grupper[i < antalBonad ? 'hatten' : 'håret'].push(k);
    });
    return Object.entries(grupper).filter(([, ks]) => ks.length)
      .map(([del, ks]) => [del, (P) => Math.max(...ks.map((k) => djupKapsel(P, k)))]);
  }

  /** Handen genom huvudet, bålen eller (B14) tecknarens hatt/hår: fel med varde i mm. */
  function kollision(recept, val) {
    const { FIG, V } = root.Tecken;
    const tol = (val && val.kontaktMm != null ? val.kontaktMm : GRANS.kontaktMm);
    const L = FIG.handlangd || HANDLANGD;
    const delar = kontaktDelar(recept);
    const v = Object.assign({}, val, { tl: (val && val.tl) || root.Tecken.kompilera(recept) });
    const fel = [];
    let varst = -Infinity, tVarst = v.tl.slagStart;
    const kroppar = [['huvudet', djupHuvud], ['bålen', djupBal]];
    // B14: tillbehörskapslar (huvudbonad och hår under den) när tecknaren har huvudbonad.
    // Utan utseende eller utan huvudbonad är resultatet exakt som förut.
    for (const [del, djup] of tillbehorDjup(val && val.utseende || recept.utseende, delar)) kroppar.push([del, djup, 'huvudet']);
    for (const [del, djup, som] of kroppar) {
      const grans = delar.has(som || del) ? tol : 0;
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

  /**
   * Målpunkten för en kontakt (start eller steg) vid tiden t, som i engine.js
   * malpunkt: läget (speglat för vänsterhanden) eller andra handens del, plus
   * flytt och lyft. Mål i ansiktet följer huvudspåret.
   */
  // Standarddelar per relation (B33), samma som STANDARDDEL i engine.js.
  const RELATIONSDEL = {
    kors: { del: 'flata', andraDel: 'rygg' },
    hakning: { del: 'toppar', andraDel: 'toppar' },
    flatas: { del: 'flata', andraDel: 'flata' },
  };
  const delFor = (s) => s.del || (RELATIONSDEL[s.relation] || {}).del || 'toppar';
  const andraDelFor = (s) => s.andraDel || (RELATIONSDEL[s.relation] || {}).andraDel || 'rygg';

  function kontaktMal(s, sida, tl, t) {
    const T = root.Tecken, { V, LAGE } = T;
    const sp = (v) => (sida < 0 ? [-v[0], v[1], v[2]] : v);
    const l = s.kontakt || s.mot;
    let m;
    if (l === 'andra') {
      const p = T.poseVid(sida > 0 ? tl.V : tl.H, t);
      m = T.handGeom(p.W, p.d, p.n, -sida, p.form).delar[andraDelFor(s)];
    } else {
      m = sp(LAGE[l]);
      if (HUVUDLAGEN.includes(l) && tl.huvud && T.huvudVid && T.foljHuvud) {
        // flytt och lyft läggs på före huvudet, som i engine.js
        if (s.flytt) m = V.add(m, sp(s.flytt));
        if (s.lyft) m = V.add(m, V.mul(sp(T.hall(s.lyftHall || 'fram')), s.lyft));
        return T.foljHuvud(m, T.huvudVid(tl.huvud, t));
      }
    }
    if (s.flytt) m = V.add(m, sp(s.flytt));
    if (s.lyft) m = V.add(m, V.mul(sp(T.hall(s.lyftHall || 'fram')), s.lyft));
    return m;
  }

  /**
   * Kontaktfel (B20): för start och varje steg på översta nivån med kontakt/mot
   * mäts avståndet i mm mellan handens kontaktdel (Tecken.handGeom(...).delar[del])
   * och målpunkten vid stegets sluttid. Sluttiden tas fram genom att receptet
   * kompileras avkortat efter steget (sista nyckeln före hållet). Steg inuti
   * upprepa mäts inte. Fel «kontaktfel» när avståndet är över GRANS.kontaktMm.
   * Ger {varst, t, fel, matt:[{hand, steg, t, mm}]}.
   */
  function kontaktfel(recept, val) {
    const T = root.Tecken;
    const grans = val && val.kontaktMm != null ? val.kontaktMm : GRANS.kontaktMm;
    const tl = (val && val.tl) || T.kompilera(recept);
    const nycklar = T.kontaktNycklar || [];
    const matt = [];
    const delar = [{ hand: 'H', sida: 1, r: recept, stegNamn: 'steg', startNamn: 'start' }];
    if (recept.V) delar.push({ hand: 'V', sida: -1, r: recept.V, stegNamn: 'steg', startNamn: 'start' });
    else if (recept.hander === 'båda') delar.push({ hand: 'V', sida: -1, r: recept, stegNamn: recept.stegV ? 'stegV' : 'steg', startNamn: recept.startV ? 'startV' : 'start' });
    for (const h of delar) {
      const spar = h.sida > 0 ? tl.H : tl.V;
      if (!spar) continue;
      const lista = [{ s: h.r[h.startNamn], i: -1 }].concat((h.r[h.stegNamn] || []).map((s, i) => ({ s, i })));
      for (const { s, i } of lista) {
        if (!s || !nycklar.includes(s.kontakt || s.mot)) continue;
        if (h.sida < 0 && (s.kontakt || s.mot) === 'andra' && !recept.V && recept.hander !== 'båda') continue;
        let t = tl.slagStart;
        if (i >= 0) {
          // Sluttiden: kompilera receptet avkortat efter steget i.
          let kort;
          if (h.r === recept.V) kort = Object.assign({}, recept, { V: Object.assign({}, recept.V, { steg: recept.V.steg.slice(0, i + 1) }) });
          else kort = Object.assign({}, recept, { [h.stegNamn]: h.r[h.stegNamn].slice(0, i + 1) });
          const ks = T.kompilera(kort)[h.hand];
          t = ks[ks.length - 4].t;   // [vila, vila, ...nycklar, håll, vila, vila]
        }
        const p = T.poseVid(spar, t);
        const P = T.handGeom(p.W, p.d, p.n, h.sida, p.form).delar[delFor(s)];
        if (!P) continue;
        const M = kontaktMal(s, h.sida, tl, t);
        matt.push({ hand: h.hand, steg: i < 0 ? 'start' : i, t, mm: T.V.len(T.V.sub(P, M)) * 1000 });
      }
    }
    let varst = 0, tV = tl.slagStart;
    const fel = [];
    for (const m of matt) {
      if (m.mm > varst) { varst = m.mm; tV = m.t; }
      if (m.mm > grans) {
        fel.push({ typ: 'kontaktfel', hand: m.hand, t: m.t, varde: m.mm,
          text: `${recept.ord || 'tecken'} vid ${(m.t - tl.slagStart).toFixed(2)} s: kontakten (${m.steg === 'start' ? 'start' : 'steg ' + (m.steg + 1)}) missar målet med ${Math.round(m.mm)} mm` });
      }
    }
    return { varst, t: tV, fel, matt };
  }

  /** Alla kontrollerna på en gemensam tidslinje (kompileras en gång). */
  function kontrolleraTecken(recept, val) {
    const v = Object.assign({}, val, { tl: (val && val.tl) || root.Tecken.kompilera(recept) });
    const res = { rackvidd: rackvidd(recept, v), handled: handled(recept, v), fart: fart(recept, v), kollision: kollision(recept, v), bild: bild(recept, v), kontaktfel: kontaktfel(recept, v) };
    res.fel = [...res.rackvidd.fel, ...res.handled.fel, ...res.fart.fel, ...res.kollision.fel, ...res.bild.fel, ...res.kontaktfel.fel];
    return res;
  }

  root.TeckenKontroll = { rackvidd, handled, fart, kollision, bild, kontaktfel, kontrolleraTecken, djupKapsel, huvudUndan, GRANS };
})(typeof window !== 'undefined' ? window : globalThis);
