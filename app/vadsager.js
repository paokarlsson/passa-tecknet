/* Logiken för sorten Vad säger tecknaren? (H8), utan DOM.
 *
 * En mening tecknas och spelaren väljer rätt svensk översättning bland fyra alternativ.
 *
 *   VadSager.skapaFraga(meningar, slump?) -> { mening, alternativ: [4 strängar], ratt: index }
 *        meningar är listan (eller { meningar: [...] }) ur data/meningar.json.
 *        slump är ett frö (tal) eller en funktion som ger tal i [0, 1). Utan slump används Math.random.
 *        Ange { mening: id } som tredje argument för att välja meningen själv.
 *   VadSager.ratta(fraga, svar)          -> true/false; svar är ett index eller en sträng
 *   VadSager.slumpFranFro(fro)           -> deterministisk slumpfunktion (mulberry32)
 *
 * De tre felaktiga alternativen kommer alltid från andra meningar och har annan text än den
 * rätta och än varandra. Funktionerna ändrar aldrig indata.
 * Filen följer appens mönster: globalThis.VadSager i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const ANTAL = 4;

  function slumpFranFro(fro) {
    let a = (Number(fro) >>> 0) || 0x9e3779b9;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function slumpfunktion(slump) {
    if (typeof slump === 'function') return slump;
    if (typeof slump === 'number') return slumpFranFro(slump);
    return Math.random;
  }

  function index(rnd, n) { return Math.min(n - 1, Math.floor(rnd() * n)); }

  function blanda(lista, rnd) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = index(rnd, i + 1);
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  function normalisera(s) { return String(s).trim().toLocaleLowerCase('sv'); }

  function skapaFraga(meningar, slump, val) {
    const lista = Array.isArray(meningar) ? meningar : (meningar && meningar.meningar);
    if (!Array.isArray(lista) || lista.length === 0) throw new Error('Inga meningar att välja bland');
    const rnd = slumpfunktion(slump);
    let mening;
    if (val && val.mening !== undefined) {
      mening = lista.find(m => m.id === val.mening);
      if (!mening) throw new Error('Okänd mening "' + val.mening + '"');
    } else {
      mening = lista[index(rnd, lista.length)];
    }
    const rattText = mening.svenska;
    const sedda = new Set([normalisera(rattText)]);
    const kandidater = [];
    for (const m of blanda(lista, rnd)) {
      if (m === mening || m.id === mening.id || typeof m.svenska !== 'string') continue;
      const n = normalisera(m.svenska);
      if (sedda.has(n)) continue;
      sedda.add(n);
      kandidater.push(m.svenska);
      if (kandidater.length === ANTAL - 1) break;
    }
    if (kandidater.length < ANTAL - 1) throw new Error('För få andra meningar för fyra alternativ');
    const alternativ = blanda([rattText].concat(kandidater), rnd);
    return { mening, alternativ, ratt: alternativ.indexOf(rattText) };
  }

  function ratta(fraga, svar) {
    if (typeof svar === 'number') return svar === fraga.ratt;
    if (typeof svar === 'string') return normalisera(svar) === normalisera(fraga.alternativ[fraga.ratt]);
    return false;
  }

  const VadSager = { ANTAL, skapaFraga, ratta, slumpFranFro };
  root.VadSager = VadSager;
  if (typeof module !== 'undefined' && module.exports) module.exports = VadSager;
})(typeof globalThis !== 'undefined' ? globalThis : this);
