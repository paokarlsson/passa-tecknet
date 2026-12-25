/* Mått på inlärning (L12): svarsloggen och självtestet. Allt stannar i webbläsaren.
 *
 *   Larlogg.lagg(lagring, { var, typ, id, valt, ratt }, nu)  -> sparar ett svar
 *   Larlogg.las(lagring)                                     -> [{ tid, var, typ, id, valt, ratt }], äldst först
 *   Larlogg.sammanfattning(logg, test)                       -> rader utan namn, till Dela i Tyck till
 *
 *   Larlogg.nyttTest(ids, slump)                             -> { tecken: [tio id], omgangar: [] }
 *   Larlogg.lasTest(lagring), sparaTest(lagring, test)
 *   Larlogg.testLage(test, nu)                               -> 'nytt', 'vanta', 'redo' eller 'klart'
 *   Larlogg.nastaDag(test)                                   -> tiden (ms) då andra omgången kan göras
 *   Larlogg.testRader(test)                                  -> resultatet som text, en rad per omgång
 *
 * var är 'spel' eller 'plugg'. typ är sorten i spelet och riktningen i Pluggkort. Vem som svarade sparas inte.
 * Loggen har högst MAX svar; de äldsta faller bort. Utelämnas lagring används localStorage om den finns.
 * Filen följer appens mönster: globalThis.Larlogg i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:svarslogg';
  const TESTNYCKEL = 'passa-tecknet:sjalvtest';
  const MAX = 2000;
  const ANTAL = 10; // tecken i självtestet
  const DAGAR = 7;
  const DYGN = 24 * 3600 * 1000;
  // Andra omgången öppnar ett halvt dygn tidigare, så att den som gjorde testet på kvällen kan göra det på dagen.
  const VANTA = DAGAR * DYGN - DYGN / 2;

  function valjLagring(lagring) {
    if (lagring !== undefined) return lagring;
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function hamta(lagring, nyckel) {
    try { return JSON.parse(valjLagring(lagring).getItem(nyckel)); } catch (e) { return null; }
  }
  function skriv(lagring, nyckel, varde) {
    try { valjLagring(lagring).setItem(nyckel, JSON.stringify(varde)); return true; } catch (e) { return false; }
  }
  const arText = (v) => typeof v === 'string';

  // Varje svar sparas som en kort lista, så att loggen tar liten plats.
  const giltig = (r) => Array.isArray(r) && Number.isFinite(r[0]) && (r[1] === 'spel' || r[1] === 'plugg')
    && arText(r[2]) && arText(r[3]) && r[3] !== '' && arText(r[4]) && (r[5] === 0 || r[5] === 1);
  function rader(lagring) {
    const d = hamta(lagring, NYCKEL);
    return Array.isArray(d) ? d.filter(giltig) : [];
  }
  function lagg(lagring, svar, nu) {
    const r = [nu === undefined ? Date.now() : nu, svar.var, svar.typ || '', svar.id, svar.valt || '', svar.ratt === true ? 1 : 0];
    if (!giltig(r)) return false;
    return skriv(lagring, NYCKEL, [...rader(lagring), r].slice(-MAX));
  }
  const las = (lagring) => rader(lagring).map(([tid, v, typ, id, valt, ratt]) => ({ tid, var: v, typ, id, valt, ratt: ratt === 1 }));

  // --- Självtestet ---
  function nyttTest(ids, slump) {
    const s = slump || Math.random, l = [...new Set(ids)];
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(s() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return { tecken: l.slice(0, ANTAL), omgangar: [] };
  }
  function lasTest(lagring) {
    const d = hamta(lagring, TESTNYCKEL);
    if (!d || !Array.isArray(d.tecken) || !d.tecken.length || !d.tecken.every(arText) || !Array.isArray(d.omgangar)) return null;
    const omgangar = d.omgangar.filter((o) => o && Number.isFinite(o.tid) && Array.isArray(o.kunde))
      .map((o) => ({ tid: o.tid, kunde: o.kunde.filter((id) => d.tecken.includes(id)) })).slice(0, 2);
    return omgangar.length ? { tecken: d.tecken.slice(0, ANTAL), omgangar } : null;
  }
  const sparaTest = (lagring, test) => skriv(lagring, TESTNYCKEL, test);
  const nastaDag = (test) => test.omgangar[0].tid + VANTA;
  function testLage(test, nu) {
    if (!test || !test.omgangar.length) return 'nytt';
    if (test.omgangar.length > 1) return 'klart';
    return nu >= nastaDag(test) ? 'redo' : 'vanta';
  }
  function testRader(test) {
    if (!test) return [];
    return test.omgangar.map((o, i) => {
      const dagar = Math.round((o.tid - test.omgangar[0].tid) / DYGN);
      return `${i === 0 ? 'Första gången' : `Efter ${dagar} ${dagar === 1 ? 'dag' : 'dagar'}`}: ${o.kunde.length} av ${test.tecken.length}`;
    });
  }

  function sammanfattning(logg, test) {
    const ut = [];
    for (const [v, namn] of [['spel', 'Spelet'], ['plugg', 'Pluggkort']]) {
      const l = (logg || []).filter((r) => r.var === v);
      if (!l.length) continue;
      const ratt = l.filter((r) => r.ratt).length;
      const dagar = new Set(l.map((r) => new Date(r.tid).toDateString())).size;
      ut.push(`${namn}: ${l.length} svar, ${Math.round((100 * ratt) / l.length)} % rätt, under ${dagar} ${dagar === 1 ? 'dag' : 'dagar'}`);
    }
    for (const r of testRader(test)) ut.push(`Självtest. ${r}`);
    return ut;
  }

  const Larlogg = { NYCKEL, TESTNYCKEL, MAX, ANTAL, DAGAR, lagg, las, nyttTest, lasTest, sparaTest, testLage, nastaDag, testRader, sammanfattning };
  root.Larlogg = Larlogg;
  if (typeof module !== 'undefined' && module.exports) module.exports = Larlogg;
})(typeof globalThis !== 'undefined' ? globalThis : this);
