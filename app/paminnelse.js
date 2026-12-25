/* Påminnelse på startskärmen (I5): hur många pluggkort som är på tur.
 *
 * Räknas lokalt från det som Pluggkort sparat under nyckeln 'pluggkort-v1'
 * ({ valda: [...], lador: [{ id, lada, nasta }] }, se PluggSkarm.tolkaSparat i
 * app/plugg.js). Inget konto och inget nätverk. Samma regel som Pluggkort.paTur
 * i app/kort.js: ett kort är på tur när nasta <= nu. Ett kort räknas bara om det
 * har ett id (text), en giltig låda (0–6) och en ändlig tid, som i tolkaSparat.
 * Varje tecken har ett kort (L6). Ett gammalt 'id|ord-tecken' räknas bara när tecknet saknar
 * kort, precis som i tolkaSparat, så att startsidan och Pluggkort säger samma sak. Gamla '|teckna'-kort (Teckna själv, borttaget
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
  const GAMMALT_SUFFIX = /\|ord-tecken$/;

  function antalPaTur(sparatText, nu) {
    if (typeof sparatText !== 'string' || typeof nu !== 'number' || !Number.isFinite(nu)) return 0;
    let d = null;
    try { d = JSON.parse(sparatText); } catch (e) { return 0; }
    if (!d || !Array.isArray(d.lador)) return 0;
    const kort = d.lador.filter((k) => k && typeof k.id === 'string' && !k.id.endsWith('|teckna') && LADOR.includes(k.lada) && Number.isFinite(k.nasta));
    const har = new Set(kort.map((k) => k.id));
    return kort.filter((k) => k.nasta <= nu && !(GAMMALT_SUFFIX.test(k.id) && har.has(k.id.replace(GAMMALT_SUFFIX, '')))).length;
  }

  function etikett(n) {
    return Number.isInteger(n) && n > 0 ? `${n} kort att repetera` : '';
  }

  const api = { NYCKEL, antalPaTur, etikett };
  root.Paminnelse = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
