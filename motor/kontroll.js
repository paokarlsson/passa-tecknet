/* Geometrispärr: kontroller av ett recepts rörelse utan rendering.
 *
 * Alla kontroller tar mellanprov med fast dt över själva tecknet (från
 * slagStart till slagSlut, slutpunkten medräknad). Glidningen från och till
 * vila räknas inte. Varje kontroll ger {varst, t, fel:[{typ, hand, t, varde}]}
 * med högst ett fel per hand (det värsta provet).
 *
 * Varje kontroll tar (recept, val). val.figur är figuren som tecknar (annars GRUNDFIGUR).
 * val.tl är en färdig tidslinje för receptet; utan den kompileras receptet för figuren,
 * och med bara val.tl mäts den mot figuren den kompilerades för.
 *
 * rackvidd: marginalen mellan armens längd (överarm + underarm) och
 *   avståndet axel -> handled, i meter. Negativ marginal = «för långt».
 * handled: vinkeln i grader mellan underarmen (armbåge -> handled) och
 *   handens riktning pose.d. Över GRANS.handled = «bruten handled».
 * fart: fingertoppens fart i m/s, där fingertoppen är W + d · handlängd.
 *   Över GRANS.fart = «för snabbt».
 * kollision: hur djupt handen går in i kroppen, i mm.
 *   Huvudet är en ellipsoid (figurens huvud och huvudR × huvudSkala) och bålen en
 *   låda från bröstets framsida bakåt. Mätpunkter per hand: handleden, mitten av
 *   handen och fingertoppen. Fel «genom huvudet» eller «genom bålen» med
 *   varde = mm in i kroppsdelen och text med ord och tid.
 *   Undantag: om receptet tar kontakt med en kroppsdel (start eller steg med
 *   kontakt/mot i ett läge ur kontaktNycklar) får handen ligga upp till
 *   GRANS.kontaktMm in i just den kroppsdelen. Undantaget gäller hela tecknet,
 *   inte bara kontaktsteget.
 *   Har val.utseende (eller recept.utseende) en huvudbonad som inte är 'ingen'
 *   mäts även tillbehörskapslarna (utseende.js tillbehorKapslar): fel «genom
 *   hatten» (huvudbonaden) och «genom håret» (hårkapslar). Vid kontakt med huvudet
 *   får de samma tolerans som huvudet och brättets kapslar räknas inte.
 * bild: att handen syns i bild under slaget. Bilden är en ruta i figurens
 *   koordinater i meter, GRANS.bild = { x: 0.5, upp: 0.45, ned: -0.45 } räknat
 *   från bildens centrum (0, GRANS.bild.mitt). Värdena är valda mot kamerans
 *   faktiska utsnitt i ritaren: synvinkel 21°, avstånd 3,3 m, sikte y = 0,115 och
 *   zoom 1,22 × 0,96 (app/index.html, kvadratisk duk) ger halva bildhöjden
 *   3,3 · tan(10,5°) / 1,171 ≈ 0,52 m i figurens plan z = 0. Rutan ligger alltså
 *   2 cm innanför kanten åt sidorna och 7 cm innanför uppåt och nedåt.
 *   Perspektivet räknas inte med (djupet z ignoreras): en hand 0,3 m framför
 *   figuren förstoras cirka 10 % i bild, vilket marginalen bara delvis täcker.
 *   varde = mm som den värsta punkten ligger utanför rutan (positivt = utanför).
 * kontaktfel: hur långt handens kontaktdel hamnar från kontaktens mål.
 * kontrolleraTecken: kör alla på en och samma tidslinje och ger
 *   {fel:[...], rackvidd, handled, fart, kollision, bild, kontaktfel}.
 */
import { V } from './karna/matte.js';
import { GRUNDFIGUR, ANSIKTSLAGEN, axelpunkt, hall, lage, kontaktNycklar, foljHuvud } from './karna/figur.js';
import { handGeom } from './karna/hand.js';
import { armbage } from './karna/arm.js';
import { kontaktdelar } from './karna/rorelse.js';
import { huvudVid } from './karna/spar.js';
import { kompilera } from './karna/kompilera.js';
import { poseVid } from './karna/tidslinje.js';
import { tillbehorKapslar } from './utseende.js';

// Gränsvärden. marg: hur långt (meter) handleden får gå utanför räckvidden.
// handled (grader) och fart (m/s) är satta från mätning över 6 recept × 10 förvalda
// tecknare (dt 1/120): största böjning 35,5° (Samir, dricka) -> 35,5 + 15 = 50,5,
// avrundat uppåt 51°; största fingertoppsfart 1,46 m/s (Mei, dricka) -> 1,46 × 1,5 = 2,2 m/s.
export const GRANS = { dt: 1 / 120, marg: 0, handled: 51, fart: 2.2, kontaktMm: 10,
  bild: { x: 0.5, upp: 0.45, ned: -0.45, mitt: 0.115 } };
const HANDLANGD = 0.18;   // meter från handled till fingertopp

/** Tidslinjen och figuren som en kontroll mäter på. */
function underlag(recept, val) {
  const figur = (val && val.figur) || (val && val.tl && val.tl.figur) || GRUNDFIGUR;
  return { figur, tl: (val && val.tl) || kompilera(recept, { figur }) };
}

function hander(recept, tl) {
  const h = [{ hand: 'H', sida: 1, spar: tl.H }];
  if (recept.hander === 'båda' || recept.V) h.push({ hand: 'V', sida: -1, spar: tl.V });
  return h;
}

/** Mätpunkterna på en hand: handleden, mitten av handen och fingertoppen. */
function matpunkter(pose) {
  const d = V.norm(pose.d);
  return [0, 0.5, 1].map((f) => V.add(pose.W, V.mul(d, HANDLANGD * f)));
}

/**
 * Provslingan. Anropar fn(pose, t, hand, stat) för varje prov och hand och tar
 * det värsta värdet per hand. fn ger ett tal där större = sämre, eller null
 * för att hoppa över provet. Ger [{hand, varde, t}] per hand.
 */
function prov(recept, tl, val, fn, nyHand) {
  const dt = (val && val.dt) || GRANS.dt;
  const ut = [];
  for (const h of hander(recept, tl)) {
    const stat = nyHand ? nyHand(h) : null;
    let varst = -Infinity, tVarst = tl.slagStart;
    const n = Math.ceil((tl.slagSlut - tl.slagStart) / dt - 1e-9);
    for (let i = 0; i <= n; i++) {
      const t = Math.min(tl.slagStart + i * dt, tl.slagSlut);   // sista provet = slagSlut
      const v = fn(poseVid(h.spar, t), t, h, stat);
      if (v != null && v > varst) { varst = v; tVarst = t; }
    }
    ut.push({ hand: h.hand, varde: varst, t: tVarst });
  }
  return ut;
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
export function rackvidd(recept, val) {
  const { tl, figur } = underlag(recept, val);
  const marg = val && val.marg != null ? val.marg : GRANS.marg;
  const arm = figur.overarm + figur.underarm;
  // Värdet i slingan är minus marginalen (större = sämre).
  const ut = prov(recept, tl, val, (pose, t, h) => V.len(V.sub(pose.W, axelpunkt(figur, h.sida))) - arm);
  const res = samla(ut, 'för långt', marg, -1, tl);
  res.marginal = res.varst;
  return res;
}

/** Handledsböjning i grader (största vinkeln mellan underarm och hand). */
export function handled(recept, val) {
  const { tl, figur } = underlag(recept, val);
  const grans = val && val.handled != null ? val.handled : GRANS.handled;
  const ut = prov(recept, tl, val, (pose, t, h) => {
    const { E, W } = armbage(axelpunkt(figur, h.sida), pose.W, h.sida, pose.phi || 0, figur);
    const c = Math.max(-1, Math.min(1, V.dot(V.norm(V.sub(W, E)), V.norm(pose.d))));
    return Math.acos(c) * 180 / Math.PI;
  });
  return samla(ut, 'bruten handled', grans, 1, tl);
}

/** Fingertoppens största fart i m/s. */
export function fart(recept, val) {
  const { tl } = underlag(recept, val);
  const grans = val && val.fart != null ? val.fart : GRANS.fart;
  const ut = prov(recept, tl, val, (pose, t, h, s) => {
    const P = V.add(pose.W, V.mul(pose.d, HANDLANGD));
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
const BALLAGEN = ['hals', 'axel', 'bröst', 'bröstsida', 'mage'];
const BAL = { bak: -0.1, topp: 0.15, botten: -0.32 };   // meter; bredd = figurens balBredd × 0.75 åt varje sida

/** Kroppsdelar som receptet tar kontakt med (start och steg, även i upprepa). */
function kontaktDelar(recept) {
  const delar = new Set();
  const titta = (s) => {
    if (!s) return;
    const l = s.kontakt || s.mot;
    if (l && kontaktNycklar.includes(l)) {
      if (ANSIKTSLAGEN.includes(l)) delar.add('huvudet');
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
function djupHuvud(P, figur) {
  const sk = figur.huvudSkala || 1, R = figur.huvudR;
  const v = V.sub(P, figur.huvud);
  const q = Math.hypot(v[0] / (R[0] * sk), v[1] / (R[1] * sk), v[2] / (R[2] * sk));
  if (q < 1e-9) return Math.min(R[0], R[1], R[2]) * sk;
  return (1 - q) * V.len(v) / q;   // avstånd längs strålen från centrum till ytan
}

/**
 * Djup i meter in i en tillbehörskapsel (r minus avståndet till segmentet, positivt inuti).
 * Kapseln ligger relativt huvudet och följer huvudPos (annars figurens huvud) och huvudSkala.
 */
export function djupKapsel(P, kapsel, huvudPos, figur = GRUNDFIGUR) {
  const sk = figur.huvudSkala || 1, c = huvudPos || figur.huvud;
  const a = V.add(c, V.mul(kapsel.a, sk)), b = V.add(c, V.mul(kapsel.b, sk));
  const ab = V.sub(b, a), l2 = V.dot(ab, ab);
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, V.dot(V.sub(P, a), ab) / l2)) : 0;
  return kapsel.r * sk - V.len(V.sub(P, V.mad(a, ab, t)));
}

/** Djup i meter in i bålens låda (negativt = utanför). */
function djupBal(P, figur) {
  const fram = Math.min(figur.lage.bröst[2], figur.lage.mage[2]);
  const halv = (figur.balBredd || 0.2) * 0.75;
  return Math.min(fram - P[2], P[2] - BAL.bak, halv - Math.abs(P[0]), BAL.topp - P[1], P[1] - BAL.botten);
}

/**
 * Vad som flyttas undan när handen arbetar vid huvudet. delar: Set/lista med kroppsdelar
 * eller ett recept. Samma svar används av kollisionskontrollen och av ritaren
 * (val.huvudUndan i visaPoser), så att det som ritas stämmer med det som mäts.
 * bratte: andel av hattbrättet som är kvar (0 = indraget), skarm: 'fram' eller 'upp'
 * (kepsens skärm uppfälld mot kullen), harBak: meter som långt hår och page-lugg skjuts
 * bakåt bakom pannlinjen.
 */
export function huvudUndan(delar) {
  if (delar && !(delar instanceof Set) && !Array.isArray(delar)) delar = kontaktDelar(delar);
  const vid = !!delar && (delar instanceof Set ? delar.has('huvudet') : delar.includes('huvudet'));
  return vid ? { bratte: 0, skarm: 'upp', harBak: 0.02 } : { bratte: 1, skarm: 'fram', harBak: 0 };
}

/**
 * Djupfunktioner [[del, P => djup]] för tecknarens tillbehör, en per del ('hatten' för
 * huvudbonaden, 'håret' för hårkapslarna), max över delens kapslar. Tom lista utan
 * huvudbonad. Vid avsiktlig kontakt med huvudet tas brättets kapslar bort, så att
 * pannkontakt med hatt inte larmar.
 */
function tillbehorDjup(u, delar, figur) {
  if (!u || !u.huvudbonad || u.huvudbonad === 'ingen') return [];
  const alla = tillbehorKapslar(u);
  const antalBonad = tillbehorKapslar(Object.assign({}, u, { har: 'kort' })).length;
  const grupper = { hatten: [], håret: [] }, undan = huvudUndan(delar);
  alla.forEach((k, i) => {
    const namn = String(k.namn || '');
    if (undan.bratte === 0 && namn.startsWith('brätte')) return;
    if (undan.skarm === 'upp' && namn === 'skärm') return;      // uppfälld skärm ligger mot kullen
    if (undan.harBak && i >= antalBonad) k = Object.assign({}, k, { a: [k.a[0], k.a[1], k.a[2] - undan.harBak], b: [k.b[0], k.b[1], k.b[2] - undan.harBak] });
    grupper[i < antalBonad ? 'hatten' : 'håret'].push(k);
  });
  return Object.entries(grupper).filter(([, ks]) => ks.length)
    .map(([del, ks]) => [del, (P) => Math.max(...ks.map((k) => djupKapsel(P, k, null, figur)))]);
}

/** Handen genom huvudet, bålen eller tecknarens hatt och hår: fel med varde i mm. */
export function kollision(recept, val) {
  const { tl, figur } = underlag(recept, val);
  const tol = (val && val.kontaktMm != null ? val.kontaktMm : GRANS.kontaktMm);
  const delar = kontaktDelar(recept);
  const fel = [];
  let varst = -Infinity, tVarst = tl.slagStart;
  // [del, djupfunktion, kroppsdelen vars kontakttolerans gäller]
  const kroppar = [['huvudet', (P) => djupHuvud(P, figur), 'huvudet'], ['bålen', (P) => djupBal(P, figur), 'bålen']];
  for (const [del, djup] of tillbehorDjup((val && val.utseende) || recept.utseende, delar, figur)) kroppar.push([del, djup, 'huvudet']);
  for (const [del, djup, som] of kroppar) {
    const grans = delar.has(som) ? tol : 0;
    const ut = prov(recept, tl, val, (pose) => Math.max(...matpunkter(pose).map(djup)) * 1000);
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
export function bild(recept, val) {
  const { tl } = underlag(recept, val);
  const b = Object.assign({}, GRANS.bild, val && val.bild);
  const ut = prov(recept, tl, val, (pose) => Math.max(...matpunkter(pose).map((P) => utanforBild(P, b))) * 1000);
  const res = samla(ut, 'utanför bild', 0, 1, tl);
  for (const f of res.fel) {
    f.text = `${recept.ord || 'tecken'} vid ${(f.t - tl.slagStart).toFixed(2)} s: handen är ${Math.round(f.varde)} mm utanför bild`;
  }
  return res;
}

/**
 * Målpunkten för en kontakt (start eller steg) vid tiden t, som rörelsen räknar den:
 * läget (speglat för vänsterhanden) eller andra handens del, plus flytt och lyft.
 * Mål i ansiktet följer huvudspåret.
 */
function kontaktMal(s, sida, tl, t, figur) {
  const sp = (v) => (sida < 0 ? [-v[0], v[1], v[2]] : v);
  const l = s.kontakt || s.mot;
  let m;
  if (l === 'andra') {
    const p = poseVid(sida > 0 ? tl.V : tl.H, t);
    m = handGeom(p.W, p.d, p.n, -sida, p.form, figur).delar[kontaktdelar(s).andraDel];
  } else m = lage(l, sida, figur);
  if (s.flytt) m = V.add(m, sp(s.flytt));
  if (s.lyft) m = V.add(m, V.mul(sp(hall(s.lyftHall || 'fram')), s.lyft));
  return l !== 'andra' && ANSIKTSLAGEN.includes(l) && tl.huvud ? foljHuvud(m, huvudVid(tl.huvud, t), figur) : m;
}

/**
 * Kontaktfel: för start och varje steg på översta nivån med kontakt/mot mäts avståndet
 * i mm mellan handens kontaktdel (handGeom(...).delar[del]) och målpunkten vid stegets
 * sluttid. Steg inuti upprepa mäts inte. Fel «kontaktfel» när avståndet är över
 * GRANS.kontaktMm. Ger {varst, t, fel, matt:[{hand, steg, t, mm}]}.
 */
export function kontaktfel(recept, val) {
  const { tl, figur } = underlag(recept, val);
  const grans = val && val.kontaktMm != null ? val.kontaktMm : GRANS.kontaktMm;
  const matt = [];
  const delar = [{ hand: 'H', sida: 1, r: recept, stegNamn: 'steg', startNamn: 'start' }];
  if (recept.V) delar.push({ hand: 'V', sida: -1, r: recept.V, stegNamn: 'steg', startNamn: 'start' });
  else if (recept.hander === 'båda') delar.push({ hand: 'V', sida: -1, r: recept, stegNamn: recept.stegV ? 'stegV' : 'steg', startNamn: recept.startV ? 'startV' : 'start' });
  for (const h of delar) {
    const spar = h.sida > 0 ? tl.H : tl.V;
    if (!spar) continue;
    const lista = [{ s: h.r[h.startNamn], i: -1 }].concat((h.r[h.stegNamn] || []).map((s, i) => ({ s, i })));
    for (const { s, i } of lista) {
      if (!s || !kontaktNycklar.includes(s.kontakt || s.mot)) continue;
      if (h.sida < 0 && (s.kontakt || s.mot) === 'andra' && !recept.V && recept.hander !== 'båda') continue;
      let t = tl.slagStart;
      if (i >= 0) {
        // Stegets sluttid: kompilera receptet avkortat efter steget och ta handens sista
        // nyckel i slaget. Handspåret är [vila, vila, ...slagets nycklar, håll, vila, vila].
        let kort;
        if (h.r === recept.V) kort = Object.assign({}, recept, { V: Object.assign({}, recept.V, { steg: recept.V.steg.slice(0, i + 1) }) });
        else kort = Object.assign({}, recept, { [h.stegNamn]: h.r[h.stegNamn].slice(0, i + 1) });
        const ks = kompilera(kort, { figur })[h.hand];
        t = ks[ks.length - 4].t;
      }
      const p = poseVid(spar, t);
      const P = handGeom(p.W, p.d, p.n, h.sida, p.form, figur).delar[kontaktdelar(s).del];
      if (!P) continue;
      const M = kontaktMal(s, h.sida, tl, t, figur);
      matt.push({ hand: h.hand, steg: i < 0 ? 'start' : i, t, mm: V.len(V.sub(P, M)) * 1000 });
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
export function kontrolleraTecken(recept, val) {
  const v = Object.assign({}, val, underlag(recept, val));
  const res = { rackvidd: rackvidd(recept, v), handled: handled(recept, v), fart: fart(recept, v), kollision: kollision(recept, v), bild: bild(recept, v), kontaktfel: kontaktfel(recept, v) };
  res.fel = [...res.rackvidd.fel, ...res.handled.fel, ...res.fart.fel, ...res.kollision.fel, ...res.bild.fel, ...res.kontaktfel.fel];
  return res;
}
