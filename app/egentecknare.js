/* K7: spelarens egen tecknare, utan DOM.
 *
 * Varje spelare kan bygga en egen figur som tecknar när det är spelarens tur (docs/koncept.md).
 * Urvalet är litet: hudton, hår, hårfärg, tröjfärg och kroppsform. Alla värden kommer ur
 * motor/utseende.js (TeckenUtseende.VAL, HARFARG och TROJTYG). Tröj- och hårfärger tas bara med
 * om de når minst 3:1 mot duken i båda lägena (R7, M-001), samma dukar som motor/personer.js.
 *
 *   EgenTecknare.URVAL                         -> { hud, har, harfarg, overdelFarg, kropp } giltiga värden
 *   EgenTecknare.skapa(val)                    -> ett utseende; ogiltiga eller saknade värden ersätts
 *   EgenTecknare.validera(u)                   -> { giltig, fel: [fält], utseende } (utseende är lagat)
 *   EgenTecknare.spara(spelare, u, lagring?)   -> det sparade (lagade) utseendet
 *   EgenTecknare.las(spelare, lagring?)        -> sparat utseende eller null
 *   EgenTecknare.radera(spelare, lagring?)     -> tar bort spelarens figur
 *   EgenTecknare.forTur(spelare, tur, { lagring?, kategori? })
 *       -> utseendet för spelaren som har turen: egen figur om den finns, annars en av de sex
 *          personerna i motor/personer.js (samma spelare får alltid samma person).
 *
 * lagring är något med getItem/setItem/removeItem (standard globalThis.localStorage).
 * Allt sparas under nyckeln EgenTecknare.NYCKEL som ett objekt { spelarnamn: utseende }.
 * Filen kräver motor/utseende.js och motor/personer.js: i Node laddas de med require, i
 * webbläsaren lägger motor/global.js dem på window innan den här filen körs.
 */
(function (root) {
  'use strict';

  const iNode = typeof module !== 'undefined' && module.exports;
  const U = iNode ? require('../motor/utseende.js') : root.TeckenUtseende;
  const P = iNode ? require('../motor/personer.js') : root.TeckenPersoner;
  if (!U || !P) throw new Error('egentecknare.js: motorns tabeller saknas (motor/global.js lägger dem på window)');

  const NYCKEL = 'passa-tecknet-egentecknare';
  const FALT = ['hud', 'har', 'harfarg', 'overdelFarg', 'kropp'];
  const synligPaDuk = (farg) => P.DUKAR.every((d) => U.kontrast(farg, d) >= 3);

  const URVAL = {
    hud: U.VAL.hud.slice(),
    har: U.VAL.har.slice(),
    harfarg: Object.keys(U.HARFARG).filter((n) => synligPaDuk(U.HARFARG[n])),
    overdelFarg: U.TROJTYG.filter((n) => synligPaDuk(U.TYG[n])),
    kropp: U.VAL.kropp.slice(),
  };

  /** Standardvärdet för ett fält, alltid ur URVAL. Tröjfärgen följer hudtonen (autoFarg). */
  function standard(falt, hud) {
    if (falt === 'overdelFarg') {
      const auto = U.autoFarg(hud);
      return URVAL.overdelFarg.includes(auto) ? auto : URVAL.overdelFarg[0];
    }
    const s = U.STANDARD[falt];
    return URVAL[falt].includes(s) ? s : URVAL[falt][0];
  }

  function validera(u) {
    const in_ = u && typeof u === 'object' ? u : {};
    const fel = [];
    const ut = {};
    for (const f of FALT) {
      if (URVAL[f].includes(in_[f])) ut[f] = in_[f];
      else { fel.push(f); ut[f] = undefined; }
    }
    if (ut.hud === undefined) ut.hud = standard('hud');
    for (const f of FALT) if (ut[f] === undefined) ut[f] = standard(f, ut.hud);
    return { giltig: fel.length === 0, fel, utseende: ut };
  }

  function skapa(val) { return validera(val).utseende; }

  function lagringen(lagring) {
    const l = lagring || root.localStorage;
    if (!l || typeof l.getItem !== 'function') throw new Error('egentecknare.js: ingen lagring');
    return l;
  }
  function lasAlla(l) {
    try {
      const d = JSON.parse(l.getItem(NYCKEL) || '{}');
      return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
    } catch (e) { return {}; }
  }

  function spara(spelare, u, lagring) {
    const l = lagringen(lagring), alla = lasAlla(l), ut = skapa(u);
    alla[String(spelare)] = ut;
    l.setItem(NYCKEL, JSON.stringify(alla));
    return ut;
  }

  function las(spelare, lagring) {
    const alla = lasAlla(lagringen(lagring)), namn = String(spelare);
    if (!Object.prototype.hasOwnProperty.call(alla, namn)) return null;
    return skapa(alla[namn]);
  }

  function radera(spelare, lagring) {
    const l = lagringen(lagring), alla = lasAlla(l);
    delete alla[String(spelare)];
    l.setItem(NYCKEL, JSON.stringify(alla));
  }

  /** En av de sex personerna för spelaren, stabil per namn. */
  function personFor(namn) {
    let h = 0;
    for (const c of String(namn)) h = (Math.imul(h, 31) + c.codePointAt(0)) >>> 0;
    return P.NAMN[h % P.NAMN.length];
  }

  function forTur(spelare, tur, val) {
    val = val || {};
    if (!Array.isArray(spelare) || spelare.length < 1) throw new Error('Minst en spelare behövs');
    const i = ((Number(tur) || 0) % spelare.length + spelare.length) % spelare.length;
    const namn = String(spelare[i]);
    let egen = null;
    try { egen = las(namn, val.lagring); } catch (e) { egen = null; }
    if (egen) return Object.assign({}, U.STANDARD, egen, { id: 'egen-' + namn, spelare: namn, egen: true });
    const person = personFor(namn);
    return Object.assign(P.personISituation(person, val.kategori || 'standard'), { spelare: namn, egen: false });
  }

  const EgenTecknare = { NYCKEL, FALT, URVAL, skapa, validera, spara, las, radera, forTur, personFor };
  root.EgenTecknare = EgenTecknare;
  if (typeof module !== 'undefined' && module.exports) module.exports = EgenTecknare;
})(typeof globalThis !== 'undefined' ? globalThis : this);
