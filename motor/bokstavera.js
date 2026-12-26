/* Ett ord bokstaveras i jämn takt med handalfabetet (data/handalfabet.json).
 * OBS: handformernas riktning i handalfabetet är ogranskade utkast tills döva granskare godkänt dem.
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
 *  - Handen hålls vid alfabetets lage (standard neutral).
 *  - Saknas en bokstav kastar bokstavsRecept/bokstavera ett Error med fältet saknas (lista).
 *    bokstaverSomSaknas ger listan utan att kasta.
 */
import { kedja } from './karna/kedja.js';

export const TAKT = 0.5;      // sekunder per bokstav
export const STUDS = 0.025;   // meter, studs vid dubbelbokstav

function alfabetAv(alfabet) {
  if (!alfabet || !alfabet.bokstaver) throw new TypeError('bokstavera: handalfabetet saknas (skicka in data/handalfabet.json)');
  return alfabet;
}

/** Ordet som en lista med versaler. Blanksteg hoppas över. */
export function bokstaverIOrd(ord) {
  if (typeof ord !== 'string') throw new TypeError('bokstavera: ordet måste vara en text');
  return Array.from(ord.normalize('NFC').toLocaleUpperCase('sv-SE')).filter((c) => !/\s/.test(c));
}

function harBokstav(a, b) {
  return Object.prototype.hasOwnProperty.call(a.bokstaver, b);
}

/** Unika bokstäver (i den ordning de först förekommer) som saknar handform. */
export function bokstaverSomSaknas(ord, alfabet) {
  const a = alfabetAv(alfabet);
  const saknas = [];
  for (const b of bokstaverIOrd(ord)) if (!harBokstav(a, b) && !saknas.includes(b)) saknas.push(b);
  return saknas;
}

// Stegen för en bokstav med rörelse (J, Z). Varje steg är ett vanligt receptsteg; dess tid är bara
// en vikt (saknas den räknas 1). Tiderna skalas så att summan blir exakt tid, då tar bokstaven
// lika lång tid som en stillastående.
function rorelseSteg(rorelse, tid) {
  const vikter = rorelse.map((s) => (s && typeof s.tid === 'number' && s.tid > 0 ? s.tid : 1));
  const summa = vikter.reduce((x, y) => x + y, 0);
  return rorelse.map((s, i) => Object.assign({}, s, { tid: (tid * vikter[i]) / summa }));
}

/** Ett recept per bokstav, alla lika långa. Kastar Error med .saknas om någon bokstav saknas. */
export function bokstavsRecept(ord, alfabet, val) {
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
    if (Array.isArray(h.rorelse) && h.rorelse.length) steg = rorelseSteg(h.rorelse, tid);
    else if (upprepad) steg = [{ typ: 'för', hall: 'ned', langd: STUDS, tid: tid / 2 }, { typ: 'för', hall: 'upp', langd: STUDS, tid: tid / 2 }];
    else steg = [{ typ: 'håll', tid }];
    return { ord: b, form: h.form, rikt: h.rikt, vrid: h.vrid, start: { lage: a.lage || 'neutral' }, steg };
  });
}

/**
 * Tidslinje för ordet, med bokstaver och takt. val.tid är sekunder per bokstav och
 * val.figur figuren som tecknar; val går vidare till kedja.
 */
export function bokstavera(ord, alfabet, val) {
  const recept = bokstavsRecept(ord, alfabet, val);
  const tl = kedja(recept, val || {});
  return Object.assign({}, tl, { bokstaver: recept.map((r) => r.ord), takt: val && val.tid > 0 ? val.tid : TAKT });
}
