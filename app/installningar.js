/* Inställningar som sparas på mobilen (L8).
 *
 *   Installningar.las(lagring)            -> { fart, vansterhant, tecknare, vibration, ljud }
 *   Installningar.spara(lagring, andring) -> de nya inställningarna
 *
 * fart (0,5–1,5, standard 1), vansterhant (bool, standard false), tecknare (id eller null) och
 * vibration (bool, standard true) sparas som JSON i localStorage under nyckeln 'passa-tecknet:installningar'. Ljudet har
 * redan en egen nyckel i app/ljud.js ('passa-tecknet:ljud', 'pa' eller 'av'); den läses och
 * skrivs här i samma format, men nyckeln byts inte.
 *
 * Felaktiga eller saknade värden ger standard. Fel från lagringen (t.ex. privat läge)
 * ignoreras: då gäller valet bara nu. Utelämnas lagring används localStorage om den finns.
 * Filen följer appens mönster: globalThis.Installningar i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:installningar';
  const LJUDNYCKEL = 'passa-tecknet:ljud';
  const FART_MIN = 0.5;
  const FART_MAX = 1.5;
  const STANDARD = Object.freeze({ fart: 1, vansterhant: false, tecknare: null, vibration: true, ljud: false });

  function standardLagring() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function valjLagring(lagring) {
    return lagring === undefined ? standardLagring() : lagring;
  }
  function hamta(lagring, nyckel) {
    try { return lagring ? lagring.getItem(nyckel) : null; } catch (e) { return null; }
  }
  function skriv(lagring, nyckel, varde) {
    try { if (lagring) lagring.setItem(nyckel, varde); } catch (e) { /* ingen lagring */ }
  }

  function giltigFart(v) {
    return typeof v === 'number' && Number.isFinite(v) && v >= FART_MIN && v <= FART_MAX;
  }
  function giltigTecknare(v) {
    return v === null || (typeof v === 'string' && v.trim() !== '');
  }

  /** Tvättar ett objekt: varje fält som är fel blir standard. */
  function tvatta(o) {
    const k = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    return {
      fart: giltigFart(k.fart) ? k.fart : STANDARD.fart,
      vansterhant: typeof k.vansterhant === 'boolean' ? k.vansterhant : STANDARD.vansterhant,
      tecknare: giltigTecknare(k.tecknare) ? k.tecknare : STANDARD.tecknare,
      vibration: typeof k.vibration === 'boolean' ? k.vibration : STANDARD.vibration,
    };
  }

  function las(lagring) {
    const l = valjLagring(lagring);
    let data = null;
    const text = hamta(l, NYCKEL);
    if (typeof text === 'string') {
      try { data = JSON.parse(text); } catch (e) { data = null; }
    }
    const resultat = tvatta(data);
    resultat.ljud = hamta(l, LJUDNYCKEL) === 'pa';
    return resultat;
  }

  function spara(lagring, andring) {
    const l = valjLagring(lagring);
    const nu = las(l);
    const a = andring && typeof andring === 'object' ? andring : {};
    const ny = {
      fart: 'fart' in a && giltigFart(a.fart) ? a.fart : nu.fart,
      vansterhant: 'vansterhant' in a && typeof a.vansterhant === 'boolean' ? a.vansterhant : nu.vansterhant,
      tecknare: 'tecknare' in a && giltigTecknare(a.tecknare) ? a.tecknare : nu.tecknare,
      vibration: typeof a.vibration === 'boolean' ? a.vibration : nu.vibration,
    };
    skriv(l, NYCKEL, JSON.stringify(ny));
    let ljud = nu.ljud;
    if ('ljud' in a && typeof a.ljud === 'boolean') {
      ljud = a.ljud;
      skriv(l, LJUDNYCKEL, ljud ? 'pa' : 'av');
    }
    ny.ljud = ljud;
    return ny;
  }

  const Installningar = { NYCKEL, LJUDNYCKEL, FART_MIN, FART_MAX, STANDARD, las, spara };
  root.Installningar = Installningar;
  if (typeof module !== 'undefined' && module.exports) module.exports = Installningar;
})(typeof globalThis !== 'undefined' ? globalThis : this);
