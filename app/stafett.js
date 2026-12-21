/* Logiken för läget Stafett (G4), utan DOM.
 *
 * En spelare ser tecknet, lägger ner mobilen och tecknar för nästa spelare i turordningen,
 * som tar mobilen och svarar. Är svaret rätt får både den som tecknar och den som svarar
 * ett poäng.
 *
 *   Stafett.skapa(spelare, tecken?)   -> tillstånd (fas 'visa', första spelaren tecknar)
 *   Stafett.nastaFas(t)               -> nytt tillstånd: visa -> lagg-ner -> svara -> resultat -> visa
 *                                        (från resultat byts spelare, som bytSpelare)
 *   Stafett.svara(t, svar)            -> nytt tillstånd i fas 'resultat' med poäng
 *                                        svar är true/false eller en sträng som jämförs med tecknet
 *   Stafett.bytSpelare(t, tecken?)    -> nytt tillstånd: nästa spelare tecknar, fas 'visa'
 *   Stafett.tecknare(t), Stafett.svarare(t) -> spelarnamnen
 *
 * Tillståndet: { spelare, poang: { namn: tal }, tur, fas, tecken, svar, ratt, runda }.
 * Funktionerna ändrar aldrig tillståndet de får utan returnerar ett nytt. Ett anrop som inte
 * passar fasen (t.ex. svara i fasen visa) kastar ett fel.
 * Filen följer appens mönster: globalThis.Stafett i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const FASER = ['visa', 'lagg-ner', 'svara', 'resultat'];
  const POANG = 1;

  function kopia(t) {
    return Object.assign({}, t, { spelare: t.spelare.slice(), poang: Object.assign({}, t.poang) });
  }

  function skapa(spelare, tecken) {
    if (!Array.isArray(spelare) || spelare.length < 2) throw new Error('Stafett kräver minst två spelare');
    const namn = spelare.map(String);
    if (new Set(namn).size !== namn.length) throw new Error('Spelarnamnen måste vara unika');
    const poang = {};
    for (const n of namn) poang[n] = 0;
    return { spelare: namn, poang, tur: 0, fas: 'visa', tecken: tecken === undefined ? null : tecken, svar: null, ratt: null, runda: 1 };
  }

  function tecknare(t) { return t.spelare[t.tur]; }
  function svarare(t) { return t.spelare[(t.tur + 1) % t.spelare.length]; }

  function bytSpelare(t, tecken) {
    const u = kopia(t);
    u.tur = (t.tur + 1) % t.spelare.length;
    if (u.tur === 0) u.runda = t.runda + 1;
    u.fas = 'visa';
    u.tecken = tecken === undefined ? null : tecken;
    u.svar = null;
    u.ratt = null;
    return u;
  }

  function nastaFas(t) {
    if (t.fas === 'resultat') return bytSpelare(t);
    if (t.fas === 'svara') throw new Error('Fasen svara avslutas med svara()');
    const u = kopia(t);
    u.fas = FASER[FASER.indexOf(t.fas) + 1];
    return u;
  }

  function normalisera(s) { return String(s).trim().toLocaleLowerCase('sv'); }

  function bedom(t, svar) {
    if (typeof svar === 'boolean') return svar;
    if (typeof svar === 'string' && t.tecken !== null && t.tecken !== undefined) {
      const facit = typeof t.tecken === 'object' ? (t.tecken.ord || t.tecken.id) : t.tecken;
      return facit !== undefined && normalisera(svar) === normalisera(facit);
    }
    return false;
  }

  function svara(t, svar) {
    if (t.fas !== 'svara') throw new Error('Svar ges bara i fasen svara');
    const u = kopia(t);
    u.svar = svar;
    u.ratt = bedom(t, svar);
    if (u.ratt) {
      u.poang[tecknare(t)] += POANG;
      u.poang[svarare(t)] += POANG;
    }
    u.fas = 'resultat';
    return u;
  }

  const Stafett = { FASER, POANG, skapa, nastaFas, svara, bytSpelare, tecknare, svarare };
  root.Stafett = Stafett;
  if (typeof module !== 'undefined' && module.exports) module.exports = Stafett;
})(typeof globalThis !== 'undefined' ? globalThis : this);
