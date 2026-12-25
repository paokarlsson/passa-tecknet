/* Pluggkort (I1): lådschemat 0–6 för den som pluggar tecken ensam.
 *
 * Rena funktioner utan sidoeffekter. Tiden skickas alltid in som parameter
 * (nu, i millisekunder som Date.now()), så schemat går att testa och att
 * spara som vanlig JSON. Inget gränssnitt ännu, det kommer i I6.
 *
 * Ett kort är { id, lada, nasta }: id är ett tecken-id ur data/tecken.json,
 * lada är lådan 0–6 och nasta är tidpunkten (ms) då kortet är på tur igen.
 *
 * nyttKort(id, nu)          -> { id, lada: 0, nasta: nu }
 * svara(kort, ratt, nu)     -> nytt kort: rätt = en låda upp (taket är låda 6), fel = tillbaka till låda 0.
 *                              L6: ett rätt svar på ett kort som inte är på tur ändrar ingenting. Det är
 *                              tiden mellan gångerna som gör arbetet, så man kan inte klicka sig uppåt.
 * forfaller(lada, nu)       -> tidpunkten då ett kort som hamnar i lådan nu är på tur. Låda 0 och 1 är på tur
 *                              direkt (kortet kommer igen i samma omgång), övriga på morgonen den dagen.
 * narText(nasta, nu)        -> 'snart igen', 'igen i morgon', 'igen om 3 dagar' ... (L8)
 * paTur(kortlista, nu)      -> korten med nasta <= nu, sorterade efter låda och sedan nasta.
 * lador(kortlista)          -> antal kort per låda, [n0, n1, ..., n6].
 *
 * Sätter globalThis.Pluggkort (webbläsaren: window.Pluggkort) och module.exports.
 */
(function (root) {
  const LADOR = Object.freeze([0, 1, 2, 3, 4, 5, 6]);
  const INTERVALL_DAGAR = Object.freeze([0, 0, 1, 3, 7, 16, 35]);
  const DAG_MS = 24 * 60 * 60 * 1000;
  const TAK = LADOR[LADOR.length - 1];
  const DYGNSBRYT = 4; // en ny dag börjar klockan 04, så att den som övar sent inte får kortet igen vid midnatt

  function kollaTid(nu) {
    if (typeof nu !== 'number' || !Number.isFinite(nu)) throw new TypeError('nu måste vara en tid i ms (tal)');
  }

  /** Klockan 04 (lokal tid) den dag som ligger dagar framåt från nu. Tål byte till och från sommartid. */
  function dagStart(nu, dagar) {
    const d = new Date(nu);
    if (d.getHours() < DYGNSBRYT) d.setDate(d.getDate() - 1);
    d.setDate(d.getDate() + dagar);
    d.setHours(DYGNSBRYT, 0, 0, 0);
    return d.getTime();
  }

  function narText(nasta, nu) {
    kollaTid(nu);
    if (!(nasta > nu)) return 'snart igen';
    const dagar = Math.round((dagStart(nasta, 0) - dagStart(nu, 0)) / DAG_MS);
    if (dagar < 1) return 'igen senare i dag';
    if (dagar === 1) return 'igen i morgon';
    if (dagar === 7) return 'igen om en vecka';
    return dagar % 7 === 0 ? `igen om ${dagar / 7} veckor` : `igen om ${dagar} dagar`;
  }

  function forfaller(lada, nu) {
    kollaTid(nu);
    if (!LADOR.includes(lada)) throw new RangeError('okänd låda: ' + lada);
    return INTERVALL_DAGAR[lada] ? dagStart(nu, INTERVALL_DAGAR[lada]) : nu;
  }

  function nyttKort(id, nu) {
    if (typeof id !== 'string' || !id) throw new TypeError('kortet behöver ett tecken-id');
    kollaTid(nu);
    return { id, lada: 0, nasta: nu };
  }

  function svara(kort, ratt, nu) {
    if (!kort || !LADOR.includes(kort.lada)) throw new TypeError('ogiltigt kort');
    if (ratt && kort.nasta > nu) return Object.assign({}, kort);
    const lada = ratt ? Math.min(kort.lada + 1, TAK) : 0;
    return Object.assign({}, kort, { lada, nasta: forfaller(lada, nu) });
  }

  function paTur(kortlista, nu) {
    kollaTid(nu);
    return (kortlista || [])
      .filter((k) => k.nasta <= nu)
      .slice()
      .sort((a, b) => a.lada - b.lada || a.nasta - b.nasta);
  }

  function lador(kortlista) {
    const antal = LADOR.map(() => 0);
    for (const k of kortlista || []) if (LADOR.includes(k.lada)) antal[k.lada]++;
    return antal;
  }

  const Pluggkort = { LADOR, INTERVALL_DAGAR, DAG_MS, nyttKort, svara, forfaller, narText, paTur, lador };
  root.Pluggkort = Pluggkort;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pluggkort;
})(typeof window !== 'undefined' ? window : globalThis);
