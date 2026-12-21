/* Logiken för läget Viskleken (G11), utan DOM. Inte inkopplad i spelet än.
 *
 * Ett tecken (eller en mening) väljs och går runt bordet. Första spelaren ser tecknaren i
 * mobilen och tecknar för nästa spelare, som tecknar vidare för nästa, och så vidare. Sista
 * spelaren ser föregående spelare teckna och väljer bland fyra alternativ vad det var.
 * Sällskapet lyckas om sista spelaren väljer rätt.
 *
 *   Viskleken.start(spelare, tecken)        -> tillstånd (tur 0, fas 'kedja'), 2–8 spelare
 *                                              tecken: id-sträng eller { id, ord?, kategori? }
 *   Viskleken.nastaSpelare(t)               -> nytt tillstånd: turen går till nästa spelare.
 *                                              När sista spelaren får turen blir fasen 'gissa'.
 *   Viskleken.aktuell(t)                    -> spelaren som har turen
 *   Viskleken.serPa(t)                      -> { typ: 'mobil' } för första spelaren,
 *                                              annars { typ: 'spelare', namn } (föregående spelare)
 *   Viskleken.tecknarFor(t)                 -> nästa spelare i kedjan, null för sista spelaren
 *   Viskleken.alternativ(facit, tecken, slump?, antal = 4)
 *                                           -> [id] rätt svar plus troliga felsvar, blandade.
 *                                              tecken: [{ id, kategori }] (som PluggSkarm.teckenMedKategori).
 *                                              Felsvar ur samma kategori går först, sedan övriga.
 *   Viskleken.svara(t, svar)                -> nytt tillstånd i fas 'klar' med ratt true/false
 *   Viskleken.slutresultat(t)               -> { lyckades, facit, svar, gissare, kedja }
 *
 * Tillståndet: { spelare, tecken, tur, fas, svar, ratt }. Funktionerna ändrar aldrig tillståndet
 * de får utan returnerar ett nytt. Anrop som inte passar fasen kastar ett fel.
 * Filen följer appens mönster: globalThis.Viskleken i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const MIN_SPELARE = 2;
  const MAX_SPELARE = 8;
  const ANTAL_ALTERNATIV = 4;

  function kopia(t) { return Object.assign({}, t, { spelare: t.spelare.slice() }); }

  function teckenId(tecken) {
    if (tecken && typeof tecken === 'object') return tecken.id !== undefined ? String(tecken.id) : (tecken.ord !== undefined ? String(tecken.ord) : null);
    return tecken === undefined || tecken === null ? null : String(tecken);
  }

  function start(spelare, tecken) {
    if (!Array.isArray(spelare) || spelare.length < MIN_SPELARE) throw new Error('Viskleken kräver minst två spelare');
    if (spelare.length > MAX_SPELARE) throw new Error('Viskleken tar högst åtta spelare');
    const namn = spelare.map(String);
    if (new Set(namn).size !== namn.length) throw new Error('Spelarnamnen måste vara unika');
    if (teckenId(tecken) === null) throw new Error('Viskleken kräver ett tecken');
    return { spelare: namn, tecken, tur: 0, fas: 'kedja', svar: null, ratt: null };
  }

  function aktuell(t) { return t.spelare[t.tur]; }

  function serPa(t) {
    return t.tur === 0 ? { typ: 'mobil' } : { typ: 'spelare', namn: t.spelare[t.tur - 1] };
  }

  function tecknarFor(t) {
    return t.tur + 1 < t.spelare.length ? t.spelare[t.tur + 1] : null;
  }

  function nastaSpelare(t) {
    if (t.fas !== 'kedja') throw new Error('Turen går bara vidare i fasen kedja');
    const u = kopia(t);
    u.tur = t.tur + 1;
    if (u.tur === t.spelare.length - 1) u.fas = 'gissa';
    return u;
  }

  function blanda(lista, slump) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(slump() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  function alternativ(facit, tecken, slump, antal) {
    const ratt = teckenId(facit);
    if (ratt === null) throw new Error('Alternativ kräver ett facit');
    const s = typeof slump === 'function' ? slump : Math.random;
    const n = Number.isInteger(antal) && antal > 0 ? antal : ANTAL_ALTERNATIV;
    const lista = (Array.isArray(tecken) ? tecken : []).map((x) => (x && typeof x === 'object') ? { id: String(x.id), kategori: x.kategori || null } : { id: String(x), kategori: null });
    const egen = (facit && typeof facit === 'object' && facit.kategori) || (lista.find((x) => x.id === ratt) || {}).kategori || null;
    const sedda = new Set([ratt]);
    const unika = lista.filter((x) => (sedda.has(x.id) ? false : (sedda.add(x.id), true)));
    const samma = blanda(unika.filter((x) => egen !== null && x.kategori === egen), s);
    const ovriga = blanda(unika.filter((x) => !(egen !== null && x.kategori === egen)), s);
    const felsvar = samma.concat(ovriga).slice(0, n - 1).map((x) => x.id);
    return blanda(felsvar.concat([ratt]), s);
  }

  function normalisera(x) { return String(x).trim().toLocaleLowerCase('sv'); }

  function svara(t, svar) {
    if (t.fas !== 'gissa') throw new Error('Svar ges bara i fasen gissa');
    const u = kopia(t);
    u.svar = svar;
    const id = teckenId(t.tecken);
    const ord = t.tecken && typeof t.tecken === 'object' && t.tecken.ord !== undefined ? String(t.tecken.ord) : null;
    const s = svar === null || svar === undefined ? null : normalisera(svar);
    u.ratt = s !== null && (s === normalisera(id) || (ord !== null && s === normalisera(ord)));
    u.fas = 'klar';
    return u;
  }

  function slutresultat(t) {
    if (t.fas !== 'klar') throw new Error('Slutresultatet finns först när sista spelaren svarat');
    return {
      lyckades: t.ratt === true,
      facit: teckenId(t.tecken),
      svar: t.svar,
      gissare: t.spelare[t.spelare.length - 1],
      kedja: t.spelare.slice(),
    };
  }

  const Viskleken = { MIN_SPELARE, MAX_SPELARE, ANTAL_ALTERNATIV, start, nastaSpelare, aktuell, serPa, tecknarFor, alternativ, svara, slutresultat };
  root.Viskleken = Viskleken;
  if (typeof module !== 'undefined' && module.exports) module.exports = Viskleken;
})(typeof globalThis !== 'undefined' ? globalThis : this);
