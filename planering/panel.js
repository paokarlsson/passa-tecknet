/* Prognospanelens tolkning: rena funktioner som läser planeringens CSV- och
 * JSON-filer och sammanställer dem för planering/index.html.
 * Sätter root.Prognospanel och module.exports i Node. */
(function (root) {
  'use strict';

  /** Semikolonavgränsad CSV med rubrikrad -> lista av objekt. */
  function tolkaCsv(text) {
    const rader = String(text).replace(/\r/g, '').split('\n').filter((r) => r.length > 0);
    if (rader.length === 0) return [];
    const rubrik = rader[0].split(';');
    return rader.slice(1).map((rad, i) => {
      const falt = rad.split(';');
      if (falt.length !== rubrik.length) {
        throw new Error('Rad ' + (i + 2) + ' har ' + falt.length + ' fält, väntade ' + rubrik.length);
      }
      const o = {};
      rubrik.forEach((k, j) => { o[k] = falt[j]; });
      return o;
    });
  }

  /** Sträng -> tal. Tom sträng (eller saknat värde) blir null. */
  function tal(s) {
    if (s === undefined || s === null || String(s).trim() === '') return null;
    const n = Number(s);
    return Number.isNaN(n) ? null : n;
  }

  /** Tokens i kort form: "3,2 M", "640 k", "512". */
  function formatTokens(n) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return '–';
    n = Number(n);
    const f = (x, d) => x.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
    const a = Math.abs(n);
    if (a >= 1e6) return f(n / 1e6, 1) + ' M';
    if (a >= 1e3) return f(Math.round(n / 1e3), 0) + ' k';
    return f(Math.round(n), 0);
  }

  const SPRINTTAL = ['minuter', 'prognos_plan_total', 'prognos_klart_output', 'prognos_klart_total', 'faktisk_output',
    'faktisk_total', 'kvot_output', 'kvot_total', 'faktor_output', 'faktor_total', 'kvar_total_fore', 'kvar_total_efter', 'kvar_sprintar',
    'prognos_minuter', 'kvot_tid', 'faktor_tid', 'kvar_minuter'];
  const UPPGIFTSTAL = ['kvar_andel', 'est_sprintar', 'ursprung_output', 'ursprung_total', 'bas_output', 'bas_total',
    'est_output', 'est_total', 'faktisk_output', 'faktisk_total', 'version', 'andrad_sprint'];

  function medTal(rad, falt) {
    const o = Object.assign({}, rad);
    for (const k of falt) if (k in o) o[k] = tal(o[k]);
    return o;
  }

  /** Sammanställer filerna till det panelen visar. */
  function sammanstall({ sprintar, prognos, logg, kalibrering }) {
    const sprintrader = (sprintar || []).map((r) => Object.assign(medTal(r, SPRINTTAL), { sprint: tal(r.sprint) }));
    const uppgifter = (prognos || []).map((r) => {
      const u = medTal(r, UPPGIFTSTAL);
      u.kvar = u.est_total === null ? null : u.est_total * (u.kvar_andel === null ? 1 : u.kvar_andel);
      return u;
    });
    const loggrader = (logg || []).map((r) => Object.assign({}, r, { nr: tal(r.nr), sprint: tal(r.sprint), faktor: tal(r.faktor) }));
    const loggPerId = {};
    for (const r of loggrader) (loggPerId[r.id] = loggPerId[r.id] || []).push(r);
    const summor = {
      kvarTotal: uppgifter.reduce((s, u) => s + (u.kvar || 0), 0),
      klara: uppgifter.filter((u) => u.status === 'Klar').length,
      attGora: uppgifter.filter((u) => u.status !== 'Klar').length,
    };
    const senaste = sprintrader.length ? sprintrader[sprintrader.length - 1] : null;
    return { sprintrader, uppgifter, logg: loggrader, loggPerId, summor, senaste, kalibrering: kalibrering || null };
  }

  /** Sorterar en kopia på ett fält; tal numeriskt, text på svenska. */
  function sortera(lista, falt, stigande) {
    const t = stigande === false ? -1 : 1;
    return lista.slice().sort((a, b) => {
      const x = a[falt], y = b[falt];
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * t;
      return String(x).localeCompare(String(y), 'sv') * t;
    });
  }

  /** Filtrerar loggrader på sprint och id (tomt filter = alla). */
  function filtreraLogg(rader, { sprint, id } = {}) {
    return rader.filter((r) => (sprint === undefined || sprint === null || sprint === '' || String(r.sprint) === String(sprint))
      && (!id || r.id === id));
  }

  const api = { tolkaCsv, tal, formatTokens, sammanstall, sortera, filtreraLogg };
  root.Prognospanel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
