/* Smart läge i Pluggkort: alla ord i en ordning från vanliga och lätta till ovanliga och svåra.
 *
 * Rena funktioner utan sidoeffekter. Ordningen gäller bara nya tecken. Repetitionen styrs som förut av lådorna.
 *
 * svarighet(recept) -> 0 (lätt) och uppåt. Räknas ur receptet, så den följer med när ett tecken görs om:
 *     två händer +1, och +1 till när händerna har olika form. Ovanlig handform +1. Handen byter form +1.
 *     Mer än en rörelse +1. Cirkel, vridning, sicksack eller fingerspel +1.
 * smartOrdning(tecken, recept, frekvens) -> samma tecken i smart ordning. tecken: [{ id }].
 *     frekvens: { id: zipf } ur data/ordfrekvens.json, där 7 är mycket vanligt och 2 ovanligt.
 *     Saknas talet räknas ordet som det ovanligaste. Vid lika gäller listans ordning.
 *
 * Svårigheten är en uppskattning ur receptets form, inte mätt på människor.
 * Sätter globalThis.SmartOrdning (webbläsaren: window.SmartOrdning) och module.exports.
 */
(function (root) {
  const LATTA_FORMER = Object.freeze(['flat', 'knuten', 'pek', 'spret', 'tum', 'A', 'S']);
  const KNEPIGA_STEG = Object.freeze(['cirkel', 'vrid', 'sicksack', 'form']);
  const MAX_SVARIGHET = 6;
  const VIKT_FREKVENS = 0.7; // hur vanligt ordet är väger tyngst, resten är hur svårt tecknet är

  /** Stegen i en platt lista, även de som ligger i en upprepning. */
  function allaSteg(steg) {
    return (Array.isArray(steg) ? steg : []).flatMap((s) => (s ? [s, ...allaSteg(s.steg)] : []));
  }

  function svarighet(recept) {
    const r = recept || {};
    const steg = [...allaSteg(r.steg), ...allaSteg(r.V && r.V.steg)];
    let p = 0;
    if (r.V || r.hander === 'båda') p++;
    if (r.V && r.V.form && r.V.form !== r.form) p++;
    if (!LATTA_FORMER.includes(r.form)) p++;
    if (steg.some((s) => s.typ === 'form' || (s.form && s.form !== r.form))) p++;
    if (allaSteg(r.steg).filter((s) => s.typ !== 'håll' && s.typ !== 'upprepa').length > 1) p++;
    if (steg.some((s) => KNEPIGA_STEG.includes(s.typ))) p++;
    return p;
  }

  function smartOrdning(tecken, recept, frekvens) {
    const f = frekvens || {};
    const tal = (tecken || []).map((t) => f[t.id]).filter(Number.isFinite);
    const min = Math.min(...tal), max = Math.max(...tal);
    const ovanlig = (id) => (Number.isFinite(f[id]) && max > min ? (max - f[id]) / (max - min) : 1);
    return (tecken || [])
      .map((t) => ({ t, poang: VIKT_FREKVENS * ovanlig(t.id) + (1 - VIKT_FREKVENS) * (svarighet((recept || {})[t.id]) / MAX_SVARIGHET) }))
      .sort((a, b) => a.poang - b.poang)
      .map((x) => x.t);
  }

  const SmartOrdning = { MAX_SVARIGHET, svarighet, smartOrdning };
  root.SmartOrdning = SmartOrdning;
  if (typeof module !== 'undefined' && module.exports) module.exports = SmartOrdning;
})(typeof window !== 'undefined' ? window : globalThis);
