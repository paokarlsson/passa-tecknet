/* Logiken för sorten Pussla meningen (H10).
 *
 *   Pussla.blanda(mening, fro)         -> ny lista med meningens tecken i blandad ordning
 *   Pussla.kontrollera(mening, ordning) -> { ratt, platser: [bool], fel: [index] }
 *
 * mening är en post ur data/meningar.json ({ tecken: [...] }) eller direkt en lista med tecken.
 * fro är ett tal eller en sträng; samma frö ger alltid samma blandning. Har meningen minst två
 * olika tecken blir blandningen aldrig densamma som facit. platser[i] är true när tecknet på
 * plats i stämmer med facit. Tecken jämförs på värde, så två lika tecken kan byta plats.
 * Filen följer appens mönster: globalThis.Pussla i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  function facit(mening) {
    if (Array.isArray(mening)) return mening.slice();
    if (mening && Array.isArray(mening.tecken)) return mening.tecken.slice();
    return [];
  }

  function froTal(fro) {
    if (typeof fro === 'number' && Number.isFinite(fro)) return Math.floor(fro) >>> 0;
    const s = String(fro === undefined ? '' : fro);
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  // mulberry32
  function slump(fro) {
    let a = froTal(fro);
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Ett tecken är en sträng eller ett objekt ({ id, plats, ... }); jämför på värde.
  function nyckel(x) {
    if (typeof x === 'string') return 's:' + x;
    if (x && typeof x === 'object') {
      const o = {};
      for (const k of Object.keys(x).sort()) o[k] = x[k];
      return 'o:' + JSON.stringify(o);
    }
    return 'v:' + String(x);
  }
  function samma(a, b) { return nyckel(a) === nyckel(b); }

  function lika(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!samma(a[i], b[i])) return false;
    return true;
  }

  function blanda(mening, fro) {
    const ratt = facit(mening);
    const ut = ratt.slice();
    const r = slump(fro);
    for (let i = ut.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = ut[i]; ut[i] = ut[j]; ut[j] = t;
    }
    if (lika(ut, ratt)) {
      // Byt första platsen mot första tecken som skiljer sig; då kan ordningen inte bli facit.
      const j = ut.findIndex((x) => !samma(x, ut[0]));
      if (j > 0) { const t = ut[0]; ut[0] = ut[j]; ut[j] = t; }
    }
    return ut;
  }

  function kontrollera(mening, ordning) {
    const ratt = facit(mening);
    const o = Array.isArray(ordning) ? ordning : [];
    const platser = ratt.map((x, i) => i < o.length && samma(o[i], x));
    const fel = [];
    platser.forEach((ok, i) => { if (!ok) fel.push(i); });
    return { ratt: fel.length === 0 && o.length === ratt.length, platser, fel };
  }

  const Pussla = { blanda, kontrollera };
  root.Pussla = Pussla;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pussla;
})(typeof globalThis !== 'undefined' ? globalThis : this);
