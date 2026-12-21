/* Logiken för sorten Svara i tecken (H12), utan DOM.
 *
 * Tecknaren ställer en ja/nej-fråga ur frågemeningarna i data/meningar.json. Svararen svarar
 * med huvudet (nick = ja, skakning = nej). Nästa spelare i turordningen är domare och dömer
 * om svaret var ja eller nej och om det stämde.
 *
 *   SvaraITecken.fragor(meningar) -> lista med ja/nej-frågor (frågeansikte 'lyft' och '?')
 *       meningar: listan eller hela objektet { meningar: [...] } ur data/meningar.json
 *   SvaraITecken.nyttSpel(spelare) -> { spelare, tur: 0, poang: { namn: 0 }, senaste: null }
 *   SvaraITecken.nyRunda(spel, fragor, slump?) -> { spel, runda }
 *       runda: { nummer, fraga, svarare, domare }. Svararen är spelare[tur % n] och domaren
 *       nästa spelare. Samma fråga kommer aldrig två gånger i rad (om det finns fler än en).
 *   SvaraITecken.doma(spel, runda, beslut) -> { spel, resultat }
 *       beslut: { svar: 'ja'|'nej'|true|false|'nick'|'skaka', stammer: boolean, avsett? }
 *       Svararen får 1 poäng när domaren säger att svaret stämde. Om svararens avsedda
 *       svar (avsett) är känt får domaren 1 poäng när den läste huvudrörelsen rätt.
 *       Turen går vidare ett steg, så domaren blir nästa svarare.
 *   SvaraITecken.poang(spel) -> [{ namn, poang }] sorterad med högst först (stabil vid lika)
 *
 * Funktionerna ändrar inte sina indata utan ger nya objekt tillbaka.
 * Filen följer appens mönster: globalThis.SvaraITecken i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const FRAGELAGE = 'lyft';

  function arFraga(m) {
    if (!m || !Array.isArray(m.tecken) || m.tecken.length === 0) return false;
    const lyft = Array.isArray(m.ansikte) && m.ansikte.some((a) => a && a.lage === FRAGELAGE);
    return lyft && /\?\s*$/.test(String(m.svenska || ''));
  }

  function fragor(meningar) {
    const lista = Array.isArray(meningar) ? meningar : (meningar && meningar.meningar) || [];
    return lista.filter(arFraga);
  }

  function nyttSpel(spelare) {
    if (!Array.isArray(spelare) || spelare.length < 2) throw new Error('Svara i tecken kräver minst två spelare');
    const namn = spelare.map(String);
    if (new Set(namn).size !== namn.length) throw new Error('Spelarnas namn måste vara olika');
    const poang = {};
    for (const n of namn) poang[n] = 0;
    return { spelare: namn, tur: 0, poang, senaste: null };
  }

  function nyRunda(spel, lista, slump) {
    const s = typeof slump === 'function' ? slump : Math.random;
    if (!Array.isArray(lista) || lista.length === 0) throw new Error('Svara i tecken kräver minst en fråga');
    let urval = lista;
    if (lista.length > 1 && spel.senaste !== null) {
      urval = lista.filter((m) => m.id !== spel.senaste);
      if (urval.length === 0) urval = lista;
    }
    const fraga = urval[Math.min(urval.length - 1, Math.floor(s() * urval.length))];
    const n = spel.spelare.length;
    const runda = {
      nummer: spel.tur + 1,
      fraga,
      svarare: spel.spelare[spel.tur % n],
      domare: spel.spelare[(spel.tur + 1) % n],
    };
    return { spel: { ...spel, poang: { ...spel.poang }, senaste: fraga.id }, runda };
  }

  function tolka(svar) {
    if (typeof svar === 'boolean') return svar;
    const n = String(svar).trim().toLocaleLowerCase('sv');
    if (n === 'ja' || n === 'nick') return true;
    if (n === 'nej' || n === 'skaka' || n === 'skakning') return false;
    throw new Error('Svaret ska vara ja eller nej');
  }

  function doma(spel, runda, beslut) {
    if (!beslut || typeof beslut.stammer !== 'boolean') throw new Error('Domaren måste säga om svaret stämde');
    const svar = tolka(beslut.svar);
    const poang = { ...spel.poang };
    const stammer = beslut.stammer;
    if (stammer) poang[runda.svarare] += 1;
    let lasteRatt = null;
    if (beslut.avsett !== undefined && beslut.avsett !== null) {
      lasteRatt = tolka(beslut.avsett) === svar;
      if (lasteRatt) poang[runda.domare] += 1;
    }
    const resultat = { svar, stammer, lasteRatt, svarare: runda.svarare, domare: runda.domare };
    return { spel: { ...spel, poang, tur: spel.tur + 1 }, resultat };
  }

  function poang(spel) {
    return spel.spelare
      .map((namn, i) => ({ namn, poang: spel.poang[namn] || 0, i }))
      .sort((a, b) => b.poang - a.poang || a.i - b.i)
      .map(({ namn, poang: p }) => ({ namn, poang: p }));
  }

  const SvaraITecken = { FRAGELAGE, fragor, nyttSpel, nyRunda, doma, poang };
  root.SvaraITecken = SvaraITecken;
  if (typeof module !== 'undefined' && module.exports) module.exports = SvaraITecken;
})(typeof globalThis !== 'undefined' ? globalThis : this);
