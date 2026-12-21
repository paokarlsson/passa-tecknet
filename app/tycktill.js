/* Tyck till (N1): kärnan för formuläret Tyck till. Ren modul utan UI.
 *
 * Samma mönster som app/feedback.js: svaren sparas bara i mobilen
 * (localStorage) och lämnar den först när användaren själv delar dem.
 * Lagringen skickas in som argument, så att allt går att testa i Node.
 *
 * FRAGOR                     -> fryst lista med frågorna i formuläret.
 * validera(svar)             -> { ok, fel, svar } där fel är en lista med fel-texter
 *                               och svar är det städade svaret (null om ok är false).
 * spara(lagring, svar, nu)   -> den nya listan, som också sparas. Kastar TypeError
 *                               om svaret inte är giltigt.
 * las(lagring)               -> lista med sparade svar (trasig eller saknad JSON ger []).
 * delningstext(lista)        -> läsbar text med alla svar, att dela eller kopiera.
 *
 * Sätter globalThis.TyckTill (webbläsaren: window.TyckTill) och module.exports.
 */
(function (root) {
  const NYCKEL = 'passa-tecknet-tycktill';
  const MAX_KOMMENTAR = 1000;
  const MAX_SVAR = 200;

  const FRAGOR = Object.freeze([
    Object.freeze({ id: 'forstaelse', typ: 'skala', min: 1, max: 5, text: 'Hur lätt var tecknen att förstå?' }),
    Object.freeze({ id: 'tecknare', typ: 'skala', min: 1, max: 5, text: 'Kändes tecknaren tydlig och trevlig?' }),
    Object.freeze({
      id: 'svarighet',
      typ: 'val',
      val: Object.freeze(['for-latt', 'lagom', 'for-svar']),
      etiketter: Object.freeze({ 'for-latt': 'För lätt', lagom: 'Lagom', 'for-svar': 'För svår' }),
      text: 'Var svårigheten lagom?',
    }),
    Object.freeze({ id: 'kommentar', typ: 'fritext', max: MAX_KOMMENTAR, text: 'Något mer du vill säga?' }),
  ]);

  function tidsstampel(nu) {
    const d = nu instanceof Date ? nu : new Date(nu === undefined ? Date.now() : nu);
    if (Number.isNaN(d.getTime())) throw new TypeError('nu måste vara en giltig tid');
    return d.toISOString();
  }

  function validera(svar) {
    const fel = [];
    const ut = {};
    if (!svar || typeof svar !== 'object' || Array.isArray(svar)) {
      return { ok: false, fel: ['svaret måste vara ett objekt'], svar: null };
    }
    for (const f of FRAGOR) {
      const v = svar[f.id];
      if (f.typ === 'skala') {
        const t = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
        if (!Number.isInteger(t) || t < f.min || t > f.max) fel.push(f.id + ' måste vara ett heltal ' + f.min + '–' + f.max);
        else ut[f.id] = t;
      } else if (f.typ === 'val') {
        if (!f.val.includes(v)) fel.push(f.id + ' måste vara ' + f.val.join(', '));
        else ut[f.id] = v;
      } else {
        if (v === undefined || v === null) ut[f.id] = '';
        else if (typeof v !== 'string') fel.push(f.id + ' måste vara text');
        else ut[f.id] = v.trim().slice(0, f.max);
      }
    }
    return fel.length ? { ok: false, fel, svar: null } : { ok: true, fel: [], svar: ut };
  }

  function las(lagring) {
    if (!lagring || typeof lagring.getItem !== 'function') return [];
    let text;
    try {
      text = lagring.getItem(NYCKEL);
    } catch (e) {
      return [];
    }
    if (!text) return [];
    try {
      const data = JSON.parse(text);
      return Array.isArray(data) ? data.filter((p) => p && typeof p === 'object' && validera(p).ok) : [];
    } catch (e) {
      return [];
    }
  }

  function spara(lagring, svar, nu) {
    const r = validera(svar);
    if (!r.ok) throw new TypeError('ogiltigt svar: ' + r.fel.join('; '));
    const post = Object.assign({}, r.svar, { tid: tidsstampel(nu) });
    const lista = las(lagring).concat([post]).slice(-MAX_SVAR);
    if (lagring && typeof lagring.setItem === 'function') lagring.setItem(NYCKEL, JSON.stringify(lista));
    return lista;
  }

  function delningstext(lista) {
    const poster = Array.isArray(lista) ? lista : [];
    const rader = ['Tyck till – Passa tecknet', 'Antal svar: ' + poster.length];
    const [forst, tecknare, svarighet] = FRAGOR;
    for (const p of poster) {
      rader.push('');
      if (p.tid) rader.push('Tid: ' + p.tid);
      rader.push(forst.text + ' ' + p.forstaelse + '/5');
      rader.push(tecknare.text + ' ' + p.tecknare + '/5');
      rader.push(svarighet.text + ' ' + (svarighet.etiketter[p.svarighet] || p.svarighet));
      if (p.kommentar) rader.push('Kommentar: ' + p.kommentar);
    }
    return rader.join('\n');
  }

  const TyckTill = { NYCKEL, MAX_KOMMENTAR, FRAGOR, validera, spara, las, delningstext };
  root.TyckTill = TyckTill;
  if (typeof module !== 'undefined' && module.exports) module.exports = TyckTill;
})(typeof window !== 'undefined' ? window : globalThis);
