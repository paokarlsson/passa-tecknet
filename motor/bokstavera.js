/* B11: ett ord bokstaveras i jämn takt med handalfabetet (data/handalfabet.json).
 * OBS: handformernas riktning i handalfabetet är ogranskade utkast tills döva granskare godkänt dem.
 *
 * Sätter root.Bokstavera = { bokstaverIOrd, bokstaverSomSaknas, bokstavsRecept, bokstavera, TAKT, STUDS }.
 *
 * Regler:
 *  - Ordet får ha versaler, gemener och ÅÄÖ. Blanksteg hoppas över. Allt annat som inte är en
 *    bokstav i alfabetet räknas som en bokstav som saknas.
 *  - Varje bokstav blir ett recept med en handform och en riktning ur alfabetet.
 *    Alla bokstäver hålls lika länge (val.tid, standard TAKT sekunder), så ordet tecknas i jämn takt.
 *  - Upprepas samma bokstav direkt (LL) får den andra en liten studs nedåt (STUDS meter).
 *    Studsen delar samma tid som en vanlig bokstav, så takten är oförändrad.
 *  - En bokstav kan ha ett valfritt fält rorelse (J, Z): en lista receptsteg (se docs/receptformat.md)
 *    som bygger bokstavens steg i stället för att handen hålls still. Stegens tid är vikter som
 *    skalas till val.tid, så bokstaven tar lika lång tid som de andra. Rörelsen ersätter studsen.
 *  - Saknas en bokstav kastar bokstavsRecept/bokstavera ett Error med fältet saknas (lista).
 *    bokstaverSomSaknas ger listan utan att kasta.
 *  - Alfabetet skickas in (data/handalfabet.json). I Node läses filen om inget skickas. */
(function (root) {
  'use strict';

  const TAKT = 0.5;      // sekunder per bokstav
  const STUDS = 0.025;   // meter, studs vid dubbelbokstav

  function standardAlfabet() {
    if (typeof require === 'function') return require('../data/handalfabet.json');
    return null;
  }

  function alfabetAv(alfabet) {
    const a = alfabet || standardAlfabet();
    if (!a || !a.bokstaver) throw new TypeError('bokstavera: handalfabetet saknas (skicka in data/handalfabet.json)');
    return a;
  }

  // Ordet som en lista med versaler. Blanksteg hoppas över.
  function bokstaverIOrd(ord) {
    if (typeof ord !== 'string') throw new TypeError('bokstavera: ordet måste vara en text');
    return Array.from(ord.normalize('NFC').toLocaleUpperCase('sv-SE')).filter((c) => !/\s/.test(c));
  }

  function harBokstav(a, b) {
    return Object.prototype.hasOwnProperty.call(a.bokstaver, b);
  }

  // Unika bokstäver (i den ordning de först förekommer) som saknar handform.
  function bokstaverSomSaknas(ord, alfabet) {
    const a = alfabetAv(alfabet);
    const saknas = [];
    for (const b of bokstaverIOrd(ord)) if (!harBokstav(a, b) && !saknas.includes(b)) saknas.push(b);
    return saknas;
  }

  // Stegen för en bokstav med rörelse (J, Z). Varje steg är ett vanligt receptsteg; dess tid är bara
  // en vikt (saknas den räknas 1). Tiderna skalas så att summan blir exakt tid, då tar bokstaven
  // lika lång tid som en stillastående.
  function rorelseSteg(b, rorelse, tid) {
    const vikter = rorelse.map((s) => (s && typeof s.tid === 'number' && s.tid > 0 ? s.tid : 1));
    const summa = vikter.reduce((x, y) => x + y, 0);
    return rorelse.map((s, i) => Object.assign({}, s, { tid: (tid * vikter[i]) / summa }));
  }

  // Ett recept per bokstav, alla lika långa. Kastar Error med .saknas om någon bokstav saknas.
  function bokstavsRecept(ord, alfabet, val) {
    const a = alfabetAv(alfabet);
    const lista = bokstaverIOrd(ord);
    if (!lista.length) throw new Error('bokstavera: ordet är tomt');
    const saknas = bokstaverSomSaknas(ord, a);
    if (saknas.length) {
      const fel = new Error(`bokstavera: handform saknas för ${saknas.join(', ')}`);
      fel.saknas = saknas;
      throw fel;
    }
    const tid = val && typeof val.tid === 'number' && val.tid > 0 ? val.tid : TAKT;
    return lista.map((b, i) => {
      const h = a.bokstaver[b];
      const upprepad = i > 0 && lista[i - 1] === b;
      let steg;
      if (Array.isArray(h.rorelse) && h.rorelse.length) steg = rorelseSteg(b, h.rorelse, tid);
      else if (upprepad) steg = [{ typ: 'för', hall: 'ned', langd: STUDS, tid: tid / 2 }, { typ: 'för', hall: 'upp', langd: STUDS, tid: tid / 2 }];
      else steg = [{ typ: 'håll', tid }];
      return { ord: b, form: h.form, rikt: h.rikt, vrid: h.vrid, start: { lage: 'neutral' }, steg };
    });
  }

  // Tidslinje för ordet via Tecken.kedja (eller val.kedja). Ger också bokstaver och takt.
  function bokstavera(ord, alfabet, val) {
    const recept = bokstavsRecept(ord, alfabet, val);
    const kedja = (val && val.kedja) || (root.Tecken && root.Tecken.kedja);
    if (typeof kedja !== 'function') throw new Error('bokstavera: motor/engine.js måste vara laddad (Tecken.kedja saknas)');
    const tl = kedja(recept, val);
    return Object.assign({}, tl, { bokstaver: recept.map((r) => r.ord), takt: val && val.tid > 0 ? val.tid : TAKT });
  }

  const api = { bokstaverIOrd, bokstaverSomSaknas, bokstavsRecept, bokstavera, TAKT, STUDS };
  root.Bokstavera = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
