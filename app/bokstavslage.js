/* Bokstäver (B11): logiken bakom övningsläget app/bokstaver.html, utan DOM.
 *
 * Man tittar på handalfabetets bokstäver, bokstaverar ett eget ord och tränar på att känna igen bokstäverna:
 * tecknaren visar en bokstav och man väljer bland fyra. Bokstäver man missar kommer oftare.
 *
 *   Bokstavslage.ALLA                         -> ['A' … 'Ö']
 *   Bokstavslage.ord(text)                    -> versalerna i texten som går att bokstavera, högst MAX_ORD
 *   Bokstavslage.skapaPass(steg, slump)       -> ANTAL olika bokstäver, viktade efter hur väl man kan dem
 *   Bokstavslage.alternativ(bokstav, slump)   -> fyra bokstäver, den rätta inräknad och minst en som liknar
 *   Bokstavslage.antalKan(steg)               -> antal bokstäver man kan (steg KAN eller mer)
 *   Bokstavslage.las(lagring)                 -> { K: 2 … } bokstavens steg 0–MAX_STEG, bara i webbläsaren
 *   Bokstavslage.spara(lagring, bokstav, ratt) -> stegen efter svaret: ett upp vid rätt, noll vid fel
 *
 * Filen följer appens mönster: globalThis.Bokstavslage i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:bokstaver';
  const ALLA = Object.freeze(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ'));
  const ANTAL = 10, ANTAL_SVAR = 4, MAX_ORD = 12, MAX_STEG = 3, KAN = 2;
  // Hur ofta en bokstav kommer i ett pass, efter steget. Missade (0) oftast, sedan de man inte har prövat.
  const VIKT = [8, 3, 2, 1], VIKT_NY = 4;
  /** Bokstäver som är lika på handen: samma handform åt ett annat håll, eller nästan samma form åt samma håll. */
  const LIKA = Object.freeze(['AÅÄ', 'OÖSE', 'DJ', 'FHP', 'UVN', 'VWK', 'MNRX', 'BQG', 'LI', 'LTZ', 'CSY', 'EGO'].map((g) => Object.freeze(Array.from(g))));

  function blanda(l, slump) {
    const ut = l.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(slump() * (i + 1)));
      [ut[i], ut[j]] = [ut[j], ut[i]];
    }
    return ut;
  }

  /** É blir E och Ü blir U, men Å, Ä och Ö är egna bokstäver. Övriga tecken tas bort. */
  function ord(text) {
    return Array.from(String(text == null ? '' : text).normalize('NFC').toUpperCase())
      .map((c) => (ALLA.includes(c) ? c : c.normalize('NFD').charAt(0)))
      .filter((c) => ALLA.includes(c)).slice(0, MAX_ORD).join('');
  }

  const vikt = (steg, b) => (steg[b] === undefined ? VIKT_NY : VIKT[steg[b]]);

  function skapaPass(steg = {}, slump = Math.random) {
    const kvar = ALLA.slice(), pass = [];
    while (pass.length < ANTAL) {
      let x = slump() * kvar.reduce((s, b) => s + vikt(steg, b), 0), i = 0;
      while (i < kvar.length - 1 && (x -= vikt(steg, kvar[i])) >= 0) i++;
      pass.push(kvar.splice(i, 1)[0]);
    }
    return pass;
  }

  const lika = (b) => [...new Set(LIKA.filter((g) => g.includes(b)).flat())].filter((x) => x !== b);

  function alternativ(b, slump = Math.random) {
    const nara = blanda(lika(b), slump).slice(0, 2);
    const ovriga = blanda(ALLA.filter((x) => x !== b && !nara.includes(x)), slump);
    return blanda([b, ...nara, ...ovriga].slice(0, ANTAL_SVAR), slump);
  }

  const antalKan = (steg) => ALLA.filter((b) => steg[b] >= KAN).length;

  function valjLagring(lagring) {
    if (lagring !== undefined) return lagring;
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function las(lagring) {
    let d = null;
    try { d = JSON.parse(valjLagring(lagring).getItem(NYCKEL)); } catch (e) { d = null; }
    const ut = {};
    if (d && typeof d === 'object') for (const b of ALLA) if (Number.isInteger(d[b]) && d[b] >= 0 && d[b] <= MAX_STEG) ut[b] = d[b];
    return ut;
  }
  function spara(lagring, bokstav, ratt) {
    const steg = las(lagring);
    if (!ALLA.includes(bokstav)) return steg;
    steg[bokstav] = ratt ? Math.min(MAX_STEG, (steg[bokstav] || 0) + 1) : 0;
    try { valjLagring(lagring).setItem(NYCKEL, JSON.stringify(steg)); } catch (e) { /* privat läge: stegen sparas inte */ }
    return steg;
  }

  const Bokstavslage = { NYCKEL, ALLA, ANTAL, MAX_ORD, MAX_STEG, KAN, LIKA, ord, skapaPass, lika, alternativ, antalKan, las, spara };
  root.Bokstavslage = Bokstavslage;
  if (typeof module !== 'undefined' && module.exports) module.exports = Bokstavslage;
})(typeof globalThis !== 'undefined' ? globalThis : this);
