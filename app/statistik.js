/* Andel rätt per tecken och de svåraste tecknen (N1).
 *
 *   Statistik.registrera(lagring, id, ratt) -> den nya posten { ratt, totalt }
 *   Statistik.las(lagring)                  -> { id: { ratt, totalt } }
 *   Statistik.svarast(stat, tecken, n)      -> [{ id, glosa, ratt, totalt, andel }] (lägst andel först)
 *   Statistik.delningstext(lista, tecken)   -> ren text, en rad per tecken: "GLOSA: 33 %"
 *   Statistik.missa(lagring, id), missade(lagring), taBortMissad(lagring, id)
 *                                           -> L5: tecken som missats i spelet och väntar på att pluggas,
 *                                              senaste först, högst MISSADE_MAX. Pluggkort tar dem först.
 *
 * Statistiken sparas som JSON i localStorage under 'passa-tecknet:statistik'. Trasig JSON
 * eller felaktiga poster ger tom statistik för de posterna. Fel från lagringen ignoreras.
 * Utelämnas lagring används localStorage om den finns. Ett tecken tas med i svarast först
 * när det har minst MIN_FORSOK försök. tecken är teckendatat ({ id: { ord } }) eller en lista
 * med { id, ord }; glosan är ord, annars id.
 * Filen följer appens mönster: globalThis.Statistik i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const NYCKEL = 'passa-tecknet:statistik';
  const MIN_FORSOK = 3;
  const MISSNYCKEL = 'passa-tecknet:missade';
  const MISSADE_MAX = 30;

  function standardLagring() {
    try { return root.localStorage || null; } catch (e) { return null; }
  }
  function valjLagring(lagring) {
    return lagring === undefined ? standardLagring() : lagring;
  }
  function hamta(lagring, nyckel) {
    try { return lagring ? lagring.getItem(nyckel) : null; } catch (e) { return null; }
  }
  function skriv(lagring, nyckel, varde) {
    try { if (lagring) lagring.setItem(nyckel, varde); } catch (e) { /* ingen lagring */ }
  }

  function heltal(v) {
    return typeof v === 'number' && Number.isInteger(v) && v >= 0;
  }

  function las(lagring) {
    const l = valjLagring(lagring);
    const text = hamta(l, NYCKEL);
    let data = null;
    if (typeof text === 'string') {
      try { data = JSON.parse(text); } catch (e) { data = null; }
    }
    const ut = {};
    if (!data || typeof data !== 'object' || Array.isArray(data)) return ut;
    for (const id of Object.keys(data)) {
      const p = data[id];
      if (p && typeof p === 'object' && heltal(p.ratt) && heltal(p.totalt) && p.ratt <= p.totalt) {
        ut[id] = { ratt: p.ratt, totalt: p.totalt };
      }
    }
    return ut;
  }

  function registrera(lagring, id, ratt) {
    const l = valjLagring(lagring);
    if (typeof id !== 'string' || id === '') return null;
    const stat = las(l);
    const p = stat[id] || { ratt: 0, totalt: 0 };
    p.totalt += 1;
    if (ratt === true) p.ratt += 1;
    stat[id] = p;
    skriv(l, NYCKEL, JSON.stringify(stat));
    return { ratt: p.ratt, totalt: p.totalt };
  }

  function missade(lagring) {
    let lista = null;
    try { lista = JSON.parse(hamta(valjLagring(lagring), MISSNYCKEL)); } catch (e) { lista = null; }
    return Array.isArray(lista) ? [...new Set(lista.filter((id) => typeof id === 'string' && id !== ''))].slice(0, MISSADE_MAX) : [];
  }
  function sparaMissade(lagring, lista) {
    skriv(valjLagring(lagring), MISSNYCKEL, JSON.stringify(lista.slice(0, MISSADE_MAX)));
    return lista.slice(0, MISSADE_MAX);
  }
  function missa(lagring, id) {
    if (typeof id !== 'string' || id === '') return missade(lagring);
    return sparaMissade(lagring, [id, ...missade(lagring).filter((x) => x !== id)]);
  }
  function taBortMissad(lagring, id) {
    const lista = missade(lagring);
    return lista.includes(id) ? sparaMissade(lagring, lista.filter((x) => x !== id)) : lista;
  }

  function slaUpp(tecken, id) {
    if (!tecken || typeof tecken !== 'object') return null;
    if (Array.isArray(tecken)) return tecken.find((t) => t && t.id === id) || null;
    return Object.prototype.hasOwnProperty.call(tecken, id) ? tecken[id] : null;
  }
  function glosa(tecken, id) {
    const t = slaUpp(tecken, id);
    return t && typeof t.ord === 'string' && t.ord !== '' ? t.ord : id;
  }

  function svarast(stat, tecken, n) {
    const s = stat && typeof stat === 'object' ? stat : {};
    const lista = [];
    for (const id of Object.keys(s)) {
      const p = s[id];
      if (!p || !heltal(p.ratt) || !heltal(p.totalt) || p.totalt < MIN_FORSOK) continue;
      if (tecken && !slaUpp(tecken, id)) continue;
      lista.push({ id, glosa: glosa(tecken, id), ratt: p.ratt, totalt: p.totalt, andel: p.ratt / p.totalt });
    }
    lista.sort((a, b) => a.andel - b.andel || b.totalt - a.totalt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return typeof n === 'number' && n >= 0 ? lista.slice(0, n) : lista;
  }

  function delningstext(lista, tecken) {
    if (!Array.isArray(lista)) return '';
    return lista
      .filter((r) => r && typeof r.id === 'string' && heltal(r.totalt) && r.totalt > 0)
      .map((r) => glosa(tecken, r.id) + ': ' + Math.round((100 * r.ratt) / r.totalt) + ' %')
      .join('\n');
  }

  const Statistik = { NYCKEL, MIN_FORSOK, MISSNYCKEL, MISSADE_MAX, registrera, las, svarast, delningstext, missa, missade, taBortMissad };
  root.Statistik = Statistik;
  if (typeof module !== 'undefined' && module.exports) module.exports = Statistik;
})(typeof globalThis !== 'undefined' ? globalThis : this);
