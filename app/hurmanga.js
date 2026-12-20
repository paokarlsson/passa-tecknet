/* B12 (sprint 68, AI-delen): logiken för sorten Hur många?
 * OBS: sifferformerna är ogranskade utkast tills döva granskare godkänt dem.
 * Sorten kopplas in i app/sorter.js först när sifferrecepten finns.
 *
 * Sätter root.HurManga = { fragaHurManga(rng, opt), felsvar(tal, rng, opt) }.
 *
 *  - fragaHurManga lottar ett tal i [min, max] (standard 0–20), delar upp det
 *    med Tal.talTillDelar och ger { tal, delar, alternativ[4], ratt }.
 *    Anges recept (Set, Map, array eller objekt med glosor) och någon del saknar
 *    recept parkeras frågan: { parkerad: true, tal, saknas }.
 *  - felsvar ger 3 unika tal nära talet, inom intervallet och skilda från talet.
 *    Förväxlingar som går att höra eller se går först: ±1, ±10 och omkastade
 *    entals- och tiotalssiffror (24 blir 42). Sedan fylls det på med slumpade
 *    tal nära talet, och till sist var som helst i intervallet.
 *
 * rng är en funktion som ger ett tal i [0, 1). Samma rng ger samma fråga. */
(function (root) {
  'use strict';

  const Tal = (typeof module !== 'undefined' && module.exports)
    ? require('../motor/tal.js')
    : root.Tal;

  const ANTAL_FELSVAR = 3;
  const NARA = 5; // hur långt bort slumpade felsvar i första hand får ligga

  function heltal(rng, lag, hog) {
    return lag + Math.floor(rng() * (hog - lag + 1));
  }

  // Fisher–Yates med rng. Ändrar listan och returnerar den.
  function blanda(lista, rng) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = lista[i]; lista[i] = lista[j]; lista[j] = t;
    }
    return lista;
  }

  function intervall(opt) {
    const min = opt && opt.min !== undefined ? opt.min : 0;
    const max = opt && opt.max !== undefined ? opt.max : 20;
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < Tal.MIN || max > Tal.MAX || max - min + 1 < 4) {
      throw new RangeError(`HurManga: intervallet ${min}–${max} måste vara heltal ${Tal.MIN}–${Tal.MAX} med minst 4 tal`);
    }
    return { min, max };
  }

  // Entals- och tiotalssiffran byter plats, t.ex. 24 -> 42 och 124 -> 142.
  // Ger null när det inte blir ett annat tal eller när entalet är 0 (40 -> 4).
  function bytSiffror(tal) {
    if (tal < 10) return null;
    const ental = tal % 10;
    const tiotal = Math.floor(tal / 10) % 10;
    if (ental === 0 || ental === tiotal) return null;
    return tal - ental - tiotal * 10 + ental * 10 + tiotal;
  }

  function felsvar(tal, rng, opt) {
    const { min, max } = intervall(opt);
    if (!Number.isInteger(tal) || tal < min || tal > max) {
      throw new RangeError(`felsvar: ${String(tal)} ligger inte i ${min}–${max}`);
    }
    const ok = (n) => n !== null && n >= min && n <= max && n !== tal;
    const valda = [];
    const lagg = (n) => { if (ok(n) && !valda.includes(n) && valda.length < ANTAL_FELSVAR) valda.push(n); };

    // 1. Förväxlingar i slumpad ordning.
    const forvaxlingar = [...new Set([tal + 1, tal - 1, tal + 10, tal - 10, bytSiffror(tal)].filter(ok))];
    for (const n of blanda(forvaxlingar, rng)) lagg(n);

    // 2. Slumpade tal nära talet, 3. sedan var som helst i intervallet.
    for (const radie of [NARA, max - min]) {
      const lag = Math.max(min, tal - radie);
      const hog = Math.min(max, tal + radie);
      const kandidater = [];
      for (let n = lag; n <= hog; n++) if (ok(n) && !valda.includes(n)) kandidater.push(n);
      for (const n of blanda(kandidater, rng)) lagg(n);
    }
    return valda;
  }

  function fragaHurManga(rng, opt) {
    if (typeof rng !== 'function') throw new TypeError('fragaHurManga: rng måste vara en funktion');
    const { min, max } = intervall(opt);
    const recept = opt ? opt.recept : undefined;
    const tal = heltal(rng, min, max);
    const delar = Tal.talTillDelar(tal);
    if (recept) {
      const saknas = Tal.delarSomSaknas(delar, recept);
      if (saknas.length > 0) return { parkerad: true, tal, saknas };
    }
    const alternativ = blanda([tal, ...felsvar(tal, rng, { min, max })], rng);
    return { tal, delar, alternativ, ratt: alternativ.indexOf(tal) };
  }

  const api = { fragaHurManga, felsvar };
  root.HurManga = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
