/* Nollställer det man har lärt sig, så att övningen börjar om från noll. Knappen finns i Pluggkorts inställningar.
 *
 * nollstall(lagring) -> true, eller false när lagringen inte går att skriva i.
 *   Tas bort: kortens lådor, bokstäverna, vilka meningar man har läst, resultaten i Samtal och Självtest,
 *             statistiken, de missade tecknen och svarsloggen.
 *   Blir kvar: valda ämnen och smart läge, inställningar, spelarnas namn och nivåer, en pausad match, kvällens
 *             vinster och allt man själv har skrivit (Tyck till, Tecknet ser fel ut och granskningen).
 */
(function (root) {
  'use strict';
  const TAS_BORT = Object.freeze(['passa-tecknet:bokstaver', 'passa-tecknet:samtal', 'passa-tecknet:sjalvtest',
    'passa-tecknet:statistik', 'passa-tecknet:missade', 'passa-tecknet:svarslogg']);
  /** De här delar plats med ett val som ska vara kvar, så bara övningen i dem töms. */
  const TOMS = Object.freeze({ 'pluggkort-v1': { lador: [] }, 'passa-tecknet:meningar': { senaste: [] } });

  function nollstall(lagring) {
    try {
      const l = lagring === undefined ? root.localStorage : lagring;
      for (const n of TAS_BORT) l.removeItem(n);
      for (const [n, tomt] of Object.entries(TOMS)) {
        const text = l.getItem(n);
        if (text === null) continue;
        let d = null;
        try { d = JSON.parse(text); } catch (e) { /* trasigt: tas bort helt */ }
        if (d && typeof d === 'object' && !Array.isArray(d)) l.setItem(n, JSON.stringify({ ...d, ...tomt }));
        else l.removeItem(n);
      }
      return true;
    } catch (e) { return false; }
  }

  const api = { TAS_BORT, TOMS, nollstall };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Nollstall = api;
})(typeof self !== 'undefined' ? self : this);
