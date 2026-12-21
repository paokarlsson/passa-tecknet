/* Logiken för sorten Fråga eller inte? (H9), utan DOM.
 *
 * Ett tecken visas antingen med frågeansikte (ja/nej-fråga: lyfta ögonbryn) eller med
 * neutralt ansikte. Spelaren svarar ja (det är en fråga) eller nej.
 *
 *   FragaEllerInte.skapa(tecken, slump?) -> { tecken, fraga, ansikte, mening }
 *       tecken: en lista att välja ur, eller ett enskilt tecken-id
 *       slump:  funktion som ger tal i [0, 1), som Math.random (standard). Styr den i tester.
 *       ansikte: spår i meningsformatet (docs/meningsformat.md), t.ex. [{ lage: 'lyft', fran: 0, till: 0 }]
 *       mening:  { id, svenska, tecken: [id], ansikte } som motor/mening.js kan ta emot
 *   FragaEllerInte.ratta(runda, svar) -> true om svaret är rätt
 *       svar är true/false eller 'ja'/'nej'
 *
 * Filen följer appens mönster: globalThis.FragaEllerInte i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const FRAGELAGE = 'lyft';
  const NEUTRALLAGE = 'neutral';

  function teckenId(t) {
    return typeof t === 'object' && t !== null ? (t.id || t.ord) : t;
  }

  function skapa(tecken, slump) {
    const s = typeof slump === 'function' ? slump : Math.random;
    let valt;
    if (Array.isArray(tecken)) {
      if (tecken.length === 0) throw new Error('Fråga eller inte? kräver minst ett tecken');
      valt = tecken[Math.min(tecken.length - 1, Math.floor(s() * tecken.length))];
    } else {
      valt = tecken;
    }
    const id = teckenId(valt);
    if (id === undefined || id === null || id === '') throw new Error('Tecknet saknar id');
    const fraga = s() < 0.5;
    const ansikte = [{ lage: fraga ? FRAGELAGE : NEUTRALLAGE, fran: 0, till: 0 }];
    const mening = { id: 'fraga-eller-inte-' + id, svenska: String(id) + (fraga ? '?' : '.'), tecken: [id], ansikte };
    return { tecken: id, fraga, ansikte, mening };
  }

  function tolka(svar) {
    if (typeof svar === 'boolean') return svar;
    const n = String(svar).trim().toLocaleLowerCase('sv');
    if (n === 'ja') return true;
    if (n === 'nej') return false;
    throw new Error('Svaret ska vara ja eller nej');
  }

  function ratta(runda, svar) {
    return tolka(svar) === Boolean(runda.fraga);
  }

  const FragaEllerInte = { FRAGELAGE, NEUTRALLAGE, skapa, ratta };
  root.FragaEllerInte = FragaEllerInte;
  if (typeof module !== 'undefined' && module.exports) module.exports = FragaEllerInte;
})(typeof globalThis !== 'undefined' ? globalThis : this);
