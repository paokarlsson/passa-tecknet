/* Påminnelse på startskärmen (I5): hur många pluggkort som är på tur.
 *
 * Räknas lokalt från det som Pluggkort sparat under nyckeln 'pluggkort-v1'
 * ({ valda: [...], lador: [{ id, lada, nasta }] }, se PluggSkarm.tolkaSparat i
 * app/plugg.js). Inget konto och inget nätverk. Samma regel som Pluggkort.paTur
 * i app/kort.js: ett kort är på tur när nasta <= nu. Ett kort räknas bara om det
 * har ett id (text), en giltig låda (0–6) och en ändlig tid, som i tolkaSparat.
 * Bara tecknets grundkort räknas (id utan riktningssuffix '|ord-tecken'), eftersom
 * Pluggkorts kö byggs av grundkorten. Annars kunde startsidan visa kort på tur medan
 * Pluggkort säger att inget är på tur. Gamla '|teckna'-kort (Teckna själv, borttaget
 * i I10) ignoreras också, som i PluggSkarm.tolkaSparat, och räknas aldrig.
 *
 * antalPaTur(sparatText, nu) -> heltal >= 0. Trasig JSON, null eller inga kort ger 0.
 * etikett(n)                 -> '' för 0, annars '1 kort att repetera' / 'n kort att repetera' (samma ord som i Pluggkort, U17).
 *
 * Sätter globalThis.Paminnelse (webbläsaren: window.Paminnelse) och module.exports.
 */
(function (root) {
  const NYCKEL = 'pluggkort-v1';
  const LADOR = [0, 1, 2, 3, 4, 5, 6];
  const RIKTNINGSSUFFIX = /\|(ord-tecken|teckna)$/;

  function antalPaTur(sparatText, nu) {
    if (typeof sparatText !== 'string' || typeof nu !== 'number' || !Number.isFinite(nu)) return 0;
    let d = null;
    try { d = JSON.parse(sparatText); } catch (e) { return 0; }
    if (!d || !Array.isArray(d.lador)) return 0;
    return d.lador.filter((k) => k && typeof k.id === 'string' && !RIKTNINGSSUFFIX.test(k.id) && LADOR.includes(k.lada)
      && Number.isFinite(k.nasta) && k.nasta <= nu).length;
  }

  function etikett(n) {
    return Number.isInteger(n) && n > 0 ? `${n} kort att repetera` : '';
  }

  const api = { NYCKEL, antalPaTur, etikett };
  root.Paminnelse = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
