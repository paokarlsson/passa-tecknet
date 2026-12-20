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
    'prognos_minuter', 'kvot_tid', 'faktor_tid', 'kvar_minuter', 'plan_es', 'V_fore', 'V_utfall', 'kostnadskvot_T',
    'kostnadskvot_O', 'leveranskvot', 'tidskvot', 'prognos_sprint_total', 'prognos_sprint_output', 'kvar_output',
    'kvar_minuter_vagg', 'huvud_per_svar'];
  const PARAMETRAR = ['C_T', 'C_O', 'V', 'D', 'G', 'B'];
  const UPPGIFTSTAL = ['kvar_andel', 'est_sprintar', 'ursprung_output', 'ursprung_total', 'bas_output', 'bas_total',
    'est_output', 'est_total', 'faktisk_output', 'faktisk_total', 'version', 'andrad_sprint'];

  function medTal(rad, falt) {
    const o = Object.assign({}, rad);
    for (const k of falt) if (k in o) o[k] = tal(o[k]);
    return o;
  }

  /** Kapacitetsmodellens parametrar per sprint ur PARAM-raderna i loggen.
   * Den sista raden per (sprint, fält) gäller. */
  function paramSerie(loggrader) {
    const perSprint = new Map();
    for (const r of loggrader || []) {
      if (r.id !== 'PARAM' || !PARAMETRAR.includes(r.falt)) continue;
      const sprint = tal(r.sprint);
      if (sprint === null) continue;
      if (!perSprint.has(sprint)) {
        const o = { sprint };
        for (const p of PARAMETRAR) o[p] = null;
        perSprint.set(sprint, o);
      }
      perSprint.get(sprint)[r.falt] = tal(r.nytt);
    }
    return [...perSprint.values()].sort((a, b) => a.sprint - b.sprint);
  }

  function intervall(orsak) {
    const m = /intervall \[(-?\d+),(-?\d+)\]/.exec(orsak || '');
    return m ? [Number(m[1]), Number(m[2])] : [null, null];
  }

  /** Restprognosen från den senaste sprinten med TOTAL-rader enligt kapacitetsmodellen. */
  function restprognos(loggrader) {
    const total = (loggrader || []).filter((r) => r.id === 'TOTAL' && String(r.metod || '').startsWith('kapacitet') && tal(r.sprint) !== null);
    if (total.length === 0) return null;
    const sprint = Math.max(...total.map((r) => tal(r.sprint)));
    const rad = {};
    for (const r of total) if (tal(r.sprint) === sprint) rad[r.falt] = r;
    const ut = { sprint, total: null, lo: null, hi: null, output: null, loO: null, hiO: null, minuter: null, sprintar: null, vagg: null };
    if (rad.kvar_total) {
      ut.total = tal(rad.kvar_total.nytt);
      [ut.lo, ut.hi] = intervall(rad.kvar_total.orsak);
    }
    if (rad.kvar_output) {
      ut.output = tal(rad.kvar_output.nytt);
      [ut.loO, ut.hiO] = intervall(rad.kvar_output.orsak);
    }
    if (rad.kvar_minuter) {
      ut.minuter = tal(rad.kvar_minuter.nytt);
      const o = rad.kvar_minuter.orsak || '';
      const ms = /([\d.]+) sprintar/.exec(o), mv = /vägg (\d+)/.exec(o);
      ut.sprintar = ms ? Number(ms[1]) : null;
      ut.vagg = mv ? Number(mv[1]) : null;
    }
    return ut;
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
    const params = paramSerie(loggrader);
    const rest = restprognos(loggrader);
    const kvarUppgifter = uppgifter.reduce((s, u) => s + (u.kvar || 0), 0);
    const summor = {
      kvarTotal: rest && rest.total !== null ? rest.total : kvarUppgifter,
      kvarUppgifter,
      klara: uppgifter.filter((u) => u.status === 'Klar').length,
      attGora: uppgifter.filter((u) => u.status !== 'Klar').length,
    };
    const senaste = sprintrader.length ? sprintrader[sprintrader.length - 1] : null;
    return { sprintrader, uppgifter, logg: loggrader, loggPerId, summor, senaste, params, rest, kalibrering: kalibrering || null };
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

  const api = { tolkaCsv, tal, formatTokens, sammanstall, sortera, filtreraLogg, paramSerie, restprognos };
  root.Prognospanel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
