/* Logiken för granskningsläget (F2), utan DOM.
 *
 * Arbetar på formatet i data/granskning.json: { version: 1, tecken: { id: post } } där en post är
 * { status, av, datum, kommentar } och kan ha de valfria fälten mun, historik och omgranskas.
 *
 *   Granska.godkann(g, id, { av, datum?, kommentar? })    -> status godkant
 *   Granska.underkann(g, id, { av, datum?, kommentar })   -> status underkant, kommentar krävs
 *   Granska.omgranskning(g, id, { av?, datum? })          -> ett underkänt tecken skickas till
 *        omgranskning (status granskat, omgranskas = den som underkände). Därefter får bara
 *        samma granskare godkänna eller underkänna det.
 *   Granska.bedomMun(g, id, { av, datum?, ok, kommentar? }) -> fältet mun { ok, kommentar, av, datum }
 *        (kommentar krävs när ok är false)
 *   Granska.historik(g, id)                               -> lista { vem, nar, beslut, kommentar }
 *   Granska.slaIhop([g1, g2, ...])                        -> en granskning med allas svar
 *   Granska.exportera(g, granskare?)                      -> JSON-text att dela
 *
 * Varje beslut läggs till i postens historik. Funktionerna ändrar aldrig granskningen de får
 * utan returnerar en ny. Ogiltiga anrop kastar ett fel.
 * Filen följer appens mönster: globalThis.Granska i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  const egen = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ejTom = (x) => typeof x === 'string' && x.trim().length > 0;
  const idag = () => new Date().toISOString().slice(0, 10);
  const kopia = (x) => JSON.parse(JSON.stringify(x));

  function hamta(g, id) {
    if (!g || typeof g !== 'object' || !g.tecken || typeof g.tecken !== 'object') throw new Error('Granskningen saknar tecken');
    if (!egen(g.tecken, id)) throw new Error('Inget tecken ' + JSON.stringify(id) + ' i granskningen');
    const ny = kopia(g);
    return { ny, post: ny.tecken[id] };
  }

  function krav(av) {
    if (!ejTom(av)) throw new Error('Granskarens namn måste anges');
    return av.trim();
  }

  function logga(post, vem, nar, beslut, kommentar) {
    if (!Array.isArray(post.historik)) post.historik = [];
    post.historik.push({ vem, nar, beslut, kommentar: kommentar || '' });
  }

  // Ett tecken som skickats till omgranskning får bara granskas av samma granskare.
  function kontrolleraOmgranskning(post, av) {
    if (ejTom(post.omgranskas) && post.omgranskas !== av) {
      throw new Error('Tecknet omgranskas av ' + post.omgranskas + ', inte av ' + av);
    }
  }

  function beslut(g, id, status, val) {
    const o = val || {};
    const av = krav(o.av);
    const kommentar = typeof o.kommentar === 'string' ? o.kommentar.trim() : '';
    if (status === 'underkant' && !kommentar) throw new Error('Underkänn kräver en kommentar');
    const datum = o.datum || idag();
    const { ny, post } = hamta(g, id);
    kontrolleraOmgranskning(post, av);
    post.status = status;
    post.av = av;
    post.datum = datum;
    post.kommentar = kommentar;
    delete post.omgranskas;
    logga(post, av, datum, status, kommentar);
    return ny;
  }

  const godkann = (g, id, val) => beslut(g, id, 'godkant', val);
  const underkann = (g, id, val) => beslut(g, id, 'underkant', val);

  function omgranskning(g, id, val) {
    const o = val || {};
    const { ny, post } = hamta(g, id);
    if (post.status !== 'underkant') throw new Error('Bara ett underkänt tecken kan skickas till omgranskning');
    const datum = o.datum || idag();
    const vem = ejTom(o.av) ? o.av.trim() : post.av;
    post.status = 'granskat';
    post.datum = datum;
    post.omgranskas = post.av;
    logga(post, vem, datum, 'omgranskning', typeof o.kommentar === 'string' ? o.kommentar.trim() : '');
    return ny;
  }

  function bedomMun(g, id, val) {
    const o = val || {};
    const av = krav(o.av);
    if (typeof o.ok !== 'boolean') throw new Error('Munbedömningen måste vara ok: true eller false');
    const kommentar = typeof o.kommentar === 'string' ? o.kommentar.trim() : '';
    if (!o.ok && !kommentar) throw new Error('Munnen som inte är ok kräver en kommentar');
    const datum = o.datum || idag();
    const { ny, post } = hamta(g, id);
    kontrolleraOmgranskning(post, av);
    post.mun = { ok: o.ok, kommentar, av, datum };
    logga(post, av, datum, o.ok ? 'mun-ok' : 'mun-underkant', kommentar);
    return ny;
  }

  function historik(g, id) {
    const p = g && g.tecken && egen(g.tecken, id) ? g.tecken[id] : null;
    return p && Array.isArray(p.historik) ? kopia(p.historik) : [];
  }

  // Ett beslut är nyare om datumet är senare. Vid samma datum vinner underkänt (försiktigast).
  const VIKT = { utkast: 0, granskat: 1, godkant: 2, underkant: 3 };
  function nyare(a, b) {
    const da = a.status === 'utkast' ? '' : a.datum || '';
    const db = b.status === 'utkast' ? '' : b.datum || '';
    if (da !== db) return da > db;
    return (VIKT[a.status] || 0) > (VIKT[b.status] || 0);
  }

  function slaIhop(lista) {
    if (!Array.isArray(lista) || !lista.length) throw new Error('slaIhop behöver en lista med granskningar');
    const ut = { version: 1, tecken: {} };
    for (const g of lista) {
      if (!g || typeof g !== 'object' || !g.tecken || typeof g.tecken !== 'object') throw new Error('Trasig granskning i listan');
      for (const id of Object.keys(g.tecken)) {
        const p = kopia(g.tecken[id]);
        if (!egen(ut.tecken, id)) { ut.tecken[id] = p; continue; }
        const nu = ut.tecken[id];
        const hist = [].concat(nu.historik || [], p.historik || []);
        const mun = [nu.mun, p.mun].filter(Boolean).sort((x, y) => String(x.datum || '').localeCompare(String(y.datum || ''))).pop();
        const vald = nyare(p, nu) ? p : nu;
        const sett = new Set();
        const unik = hist.filter((h) => {
          const k = JSON.stringify([h.vem, h.nar, h.beslut, h.kommentar || '']);
          if (sett.has(k)) return false;
          sett.add(k);
          return true;
        });
        unik.sort((x, y) => String(x.nar).localeCompare(String(y.nar)));
        if (unik.length) vald.historik = unik;
        if (mun) vald.mun = mun;
        ut.tecken[id] = vald;
      }
    }
    return ut;
  }

  // JSON att dela. Med granskare tas bara de tecken med som den granskaren har bedömt.
  function exportera(g, granskare) {
    if (!g || typeof g !== 'object' || !g.tecken) throw new Error('Granskningen saknar tecken');
    const tecken = {};
    for (const id of Object.keys(g.tecken)) {
      const p = g.tecken[id];
      if (granskare !== undefined) {
        const har = p.av === granskare || (p.mun && p.mun.av === granskare) || (Array.isArray(p.historik) && p.historik.some((h) => h.vem === granskare));
        if (!har) continue;
      }
      tecken[id] = p;
    }
    return JSON.stringify({ version: 1, tecken }, null, 1);
  }

  const api = { godkann, underkann, omgranskning, bedomMun, historik, slaIhop, exportera };
  root.Granska = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
