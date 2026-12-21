/* Dagens tecken (G9): ett tecken som alla gör tillsammans på vinnarskärmen.
 *
 * dagensTecken(tecken, datum, granskning?) -> { id, glosa } eller null.
 *   tecken      receptkartan ur data/tecken.json ({ id: { ord, ... } }).
 *   datum       Date eller 'ÅÅÅÅ-MM-DD'. Det lokala kalenderdatumet räknas, inte klockslaget.
 *   granskning  frivillig, data/granskning.json. Bara godkända tecken och utkast kan väljas
 *               (status 'godkant', 'granskat' eller 'utkast', och tecken som saknas i granskningen
 *               räknas som utkast). Annan status, t.ex. ett avvisat tecken, väljs inte.
 *
 * Valet är deterministiskt: samma datum ger alltid samma tecken. Dagnumret stegar genom den
 * sorterade listan med ett steg som saknar gemensam faktor med antalet tecken. Två olika dagar
 * inom samma varv (lika många dagar som tecken) ger därför alltid olika tecken, och alla tecken
 * kommer i tur innan något upprepas.
 *
 * Sätter globalThis.Dagens (webbläsaren: window.Dagens) och module.exports.
 */
(function (root) {
  const DAG_MS = 86400000;
  const VALJBARA = ['godkant', 'granskat', 'utkast'];

  /** Dagnummer (dagar sedan 1970-01-01) för det lokala datumet, eller null. */
  function dagnummer(datum) {
    let y, m, d;
    if (typeof datum === 'string') {
      const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
      if (!t) return null;
      y = Number(t[1]); m = Number(t[2]) - 1; d = Number(t[3]);
    } else if (datum instanceof Date && Number.isFinite(datum.getTime())) {
      y = datum.getFullYear(); m = datum.getMonth(); d = datum.getDate();
    } else return null;
    return Math.round(Date.UTC(y, m, d) / DAG_MS);
  }

  function sgd(a, b) { while (b) [a, b] = [b, a % b]; return a; }

  /** Valbara tecken-id, sorterade så att ordningen inte beror på filens nyckelordning. */
  function kandidater(tecken, granskning) {
    if (!tecken || typeof tecken !== 'object') return [];
    const g = granskning && granskning.tecken;
    return Object.keys(tecken).filter((id) => {
      const r = tecken[id];
      if (!r || typeof r !== 'object') return false;
      const p = g && Object.prototype.hasOwnProperty.call(g, id) ? g[id] : null;
      return !p || !p.status || VALJBARA.includes(p.status);
    }).sort();
  }

  /** Ett steg nära gyllene snittet av n som är relativt primt med n, så att grannar sprids ut. */
  function steg(n) {
    if (n <= 2) return 1;
    for (let s = Math.max(1, Math.round(n * 0.618)); s < n + Math.round(n * 0.618); s++) {
      if (sgd(s % n || n, n) === 1) return s % n || 1;
    }
    return 1;
  }

  function dagensTecken(tecken, datum, granskning) {
    const dag = dagnummer(datum);
    if (dag === null) return null;
    const ids = kandidater(tecken, granskning);
    if (!ids.length) return null;
    const n = ids.length;
    const i = (((dag * steg(n)) % n) + n) % n;
    const id = ids[i];
    const ord = tecken[id].ord;
    return { id, glosa: typeof ord === 'string' && ord.trim() ? ord : id };
  }

  const api = { dagensTecken, dagnummer, kandidater };
  root.Dagens = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
