/* Logiken för sorten Bara munnen (H2), utan DOM. Inte inkopplad i spelet än.
 *
 * Munnen visas i närbild, utan händer, och spelaren väljer vilket ord det är. Bara tecken vars
 * recept har fältet mun kan vara med.
 *
 *   BaraMunnen.ANTAL_ALTERNATIV                -> 4
 *   BaraMunnen.MIN_TECKEN                      -> 4 (tecken med mun som krävs för att sorten ska gå att spela)
 *   BaraMunnen.medMun(tecken)                  -> [{ id, ord, kategori }] bara tecken med mun
 *   BaraMunnen.garAttSpela(tecken)             -> true om minst 4 tecken i urvalet har mun
 *   BaraMunnen.kort(tecken, slump?, facit?)    -> { facit: { id, ord }, alternativ: [{ id, ord }] }
 *                                                 ett rätt och tre felsvar, blandade. Felsvaren har
 *                                                 också mun, helst ur samma kategori som facit.
 *                                                 facit: id (måste ha mun); utan facit väljs ett slumpat.
 *                                                 Kastar ett fel om sorten inte går att spela.
 *   BaraMunnen.ratta(kort, svar)               -> true om svaret (id eller ord) är det rätta
 *
 * tecken är antingen receptkartan ur data/tecken.json ({ id: recept }) eller en lista
 * [{ id, ord?, mun?, kategori? }] (kategori som i PluggSkarm.teckenMedKategori). Ett tecken har
 * mun när fältet mun finns och inte är tomt. slump är en funktion som ger tal i [0, 1)
 * (standard Math.random). Funktionerna ändrar inte det de får.
 * Filen följer appens mönster: globalThis.BaraMunnen i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const ANTAL_ALTERNATIV = 4;
  const MIN_TECKEN = 4;

  function harMun(mun) {
    if (mun === undefined || mun === null || mun === false) return false;
    if (typeof mun === 'object') return Object.keys(mun).length > 0;
    return true;
  }

  function lista(tecken) {
    if (Array.isArray(tecken)) {
      return tecken
        .filter((x) => x && typeof x === 'object' && x.id !== undefined)
        .map((x) => ({ id: String(x.id), ord: x.ord !== undefined ? String(x.ord) : String(x.id), kategori: x.kategori || null, mun: x.mun }));
    }
    if (tecken && typeof tecken === 'object') {
      return Object.keys(tecken).map((id) => {
        const r = tecken[id] || {};
        return { id, ord: r.ord !== undefined ? String(r.ord) : id, kategori: r.kategori || null, mun: r.mun };
      });
    }
    return [];
  }

  function medMun(tecken) {
    const sedda = new Set();
    return lista(tecken)
      .filter((x) => harMun(x.mun) && !sedda.has(x.id) && sedda.add(x.id))
      .map((x) => ({ id: x.id, ord: x.ord, kategori: x.kategori }));
  }

  function garAttSpela(tecken) { return medMun(tecken).length >= MIN_TECKEN; }

  function blanda(l, slump) {
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(slump() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  function kort(tecken, slump, facit) {
    const s = typeof slump === 'function' ? slump : Math.random;
    const mun = medMun(tecken);
    if (mun.length < MIN_TECKEN) throw new Error('Bara munnen kräver minst ' + MIN_TECKEN + ' tecken med mun');
    let ratt;
    if (facit === undefined || facit === null) {
      ratt = mun[Math.min(mun.length - 1, Math.floor(s() * mun.length))];
    } else {
      const id = String((typeof facit === 'object') ? facit.id : facit);
      ratt = mun.find((x) => x.id === id);
      if (!ratt) throw new Error('Facit saknar mun: ' + id);
    }
    const ovriga = mun.filter((x) => x.id !== ratt.id);
    const samma = blanda(ovriga.filter((x) => ratt.kategori !== null && x.kategori === ratt.kategori), s);
    const andra = blanda(ovriga.filter((x) => !(ratt.kategori !== null && x.kategori === ratt.kategori)), s);
    const fel = samma.concat(andra).slice(0, ANTAL_ALTERNATIV - 1);
    const enkel = (x) => ({ id: x.id, ord: x.ord });
    return { facit: enkel(ratt), alternativ: blanda(fel.concat([ratt]).map(enkel), s) };
  }

  function normalisera(x) { return String(x).trim().toLocaleLowerCase('sv'); }

  function ratta(k, svar) {
    if (!k || !k.facit) throw new Error('Rätta kräver ett kort');
    if (svar === null || svar === undefined) return false;
    const s = normalisera(svar);
    return s === normalisera(k.facit.id) || s === normalisera(k.facit.ord);
  }

  const BaraMunnen = { ANTAL_ALTERNATIV, MIN_TECKEN, medMun, garAttSpela, kort, ratta };
  root.BaraMunnen = BaraMunnen;
  if (typeof module !== 'undefined' && module.exports) module.exports = BaraMunnen;
})(typeof globalThis !== 'undefined' ? globalThis : this);
