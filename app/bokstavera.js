/* Logiken för sorten Bokstavera (B11), utan DOM.
 *
 * Tecknaren stavar ett kort ord eller namn med handalfabetet och spelaren väljer rätt ord bland
 * fyra alternativ. Bara ord vars alla bokstäver finns i data/handalfabet.json (under "bokstaver",
 * inte under "saknas") kan väljas. OBS: handformerna är ogranskade utkast tills döva granskare
 * har godkänt dem.
 *
 *   Bokstavera.ORD -> ordlistan (korta svenska förnamn och vardagsord, versaler)
 *   Bokstavera.bokstaver(alfabet) -> Set med de bokstäver som går att stava
 *       alfabet: objektet ur data/handalfabet.json
 *   Bokstavera.kanStavas(ord, alfabet) -> true när varje bokstav i ordet går att stava
 *   Bokstavera.lampligaOrd(alfabet, lista?) -> orden i listan (standard ORD) som går att stava,
 *       i versaler, utan dubbletter
 *   Bokstavera.valjOrd(alfabet, slump?, lista?) -> ett ord som går att stava
 *   Bokstavera.felsvar(ratt, alfabet, slump?, lista?) -> tre andra ord med samma längd eller
 *       samma första bokstav som ratt. Ord med samma längd och samma första bokstav går först.
 *   Bokstavera.skapaFraga(alfabet, slump?, lista?) -> { ord, bokstaver, alternativ: [fyra ord], ratt }
 *       ratt är indexet i alternativ. Samma slump ger samma fråga.
 *   Bokstavera.ratta(fraga, svar) -> { ratt, valt, facit }
 *       svar är ett index eller själva ordet (versaler eller gemener).
 *
 * slump är en funktion med värden i [0, 1), t.ex. PassaSpel.skapaSlump(fro) i app/spel.js.
 * Funktionerna ändrar inte sina indata. Filen följer appens mönster: globalThis.Bokstavera
 * i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const ANTAL_FELSVAR = 3;

  const ORD = Object.freeze([
    'ALMA', 'ALVA', 'ANNA', 'ASK', 'DAN', 'ELLA', 'ELLEN', 'ELSA', 'EVA', 'KALLE',
    'LENA', 'LEO', 'LOVE', 'MATS', 'MOA', 'MONA', 'NOA', 'NOAK', 'OLLE', 'SAKNA',
    'STEN', 'TEA', 'TOVA', 'MAMMA', 'SOL', 'MOLN', 'TAK', 'STOL', 'SALT', 'VATTEN',
    'SOLEN', 'KATT', 'TAMMO', 'VAKEN', 'NATT', 'TELE', 'MEN', 'SOVA', 'KAKA',
  ].filter((o) => !/[^A-ZÅÄÖ]/.test(o)));

  function ver(x) {
    return String(x === null || x === undefined ? '' : x).trim().toLocaleUpperCase('sv');
  }

  function standardSlump(slump) {
    return typeof slump === 'function' ? slump : Math.random;
  }

  function valjIndex(slump, n) {
    return Math.min(Math.max(Math.floor(slump() * n), 0), n - 1);
  }

  // Fisher–Yates med slump; returnerar en ny lista.
  function blanda(lista, slump) {
    const ut = lista.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = valjIndex(slump, i + 1);
      const t = ut[i]; ut[i] = ut[j]; ut[j] = t;
    }
    return ut;
  }

  function bokstaver(alfabet) {
    const b = alfabet && alfabet.bokstaver;
    if (!b || typeof b !== 'object') throw new Error('Bokstavera kräver handalfabetet (data/handalfabet.json)');
    const saknas = new Set((Array.isArray(alfabet.saknas) ? alfabet.saknas : []).map(ver));
    return new Set(Object.keys(b).map(ver).filter((x) => x && !saknas.has(x)));
  }

  function kanStavas(ord, alfabet) {
    const o = ver(ord);
    if (!o) return false;
    const tillatna = bokstaver(alfabet);
    return Array.from(o).every((c) => tillatna.has(c));
  }

  function lampligaOrd(alfabet, lista) {
    const kalla = Array.isArray(lista) ? lista : ORD;
    const sett = new Set();
    for (const o of kalla) {
      const v = ver(o);
      if (kanStavas(v, alfabet)) sett.add(v);
    }
    return Array.from(sett);
  }

  // Orden i lista som liknar ratt: samma längd eller samma första bokstav.
  function likaOrd(ratt, lista) {
    return lista.filter((o) => o !== ratt && (o.length === ratt.length || o[0] === ratt[0]));
  }

  function valjOrd(alfabet, slump, lista) {
    const alla = lampligaOrd(alfabet, lista);
    // Bara ord som har minst tre troliga felsvar kan bli en fråga.
    const ord = alla.filter((o) => likaOrd(o, alla).length >= ANTAL_FELSVAR);
    if (ord.length === 0) throw new Error('Bokstavera hittar inga ord som går att stava');
    return ord[valjIndex(standardSlump(slump), ord.length)];
  }

  function felsvar(ratt, alfabet, slump, lista) {
    const s = standardSlump(slump);
    const facit = ver(ratt);
    const andra = lampligaOrd(alfabet, lista).filter((o) => o !== facit);
    const bada = andra.filter((o) => o.length === facit.length && o[0] === facit[0]);
    const en = andra.filter((o) => (o.length === facit.length) !== (o[0] === facit[0]));
    const ut = [];
    for (const grupp of [bada, en]) {
      for (const o of blanda(grupp, s)) {
        if (ut.length < ANTAL_FELSVAR) ut.push(o);
      }
    }
    if (ut.length < ANTAL_FELSVAR) {
      throw new Error('Bokstavera hittar för få felsvar till ' + facit);
    }
    return ut;
  }

  function skapaFraga(alfabet, slump, lista) {
    const s = standardSlump(slump);
    const ord = valjOrd(alfabet, s, lista);
    const alternativ = blanda([ord].concat(felsvar(ord, alfabet, s, lista)), s);
    return { ord, bokstaver: Array.from(ord), alternativ, ratt: alternativ.indexOf(ord) };
  }

  function ratta(fraga, svar) {
    if (!fraga || !Array.isArray(fraga.alternativ)) throw new Error('Bokstavera: frågan saknas');
    let index = -1;
    if (typeof svar === 'number') {
      index = Number.isInteger(svar) && svar >= 0 && svar < fraga.alternativ.length ? svar : -1;
    } else if (typeof svar === 'string') {
      index = fraga.alternativ.indexOf(ver(svar));
    }
    return {
      ratt: index !== -1 && index === fraga.ratt,
      valt: index === -1 ? null : fraga.alternativ[index],
      facit: fraga.alternativ[fraga.ratt],
    };
  }

  const Bokstavera = {
    ORD, ANTAL_FELSVAR, bokstaver, kanStavas, lampligaOrd, valjOrd, felsvar, skapaFraga, ratta,
  };
  root.Bokstavera = Bokstavera;
  if (typeof module !== 'undefined' && module.exports) module.exports = Bokstavera;
})(typeof globalThis !== 'undefined' ? globalThis : this);
