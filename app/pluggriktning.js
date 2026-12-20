/* Pluggkort (I2, grunden): kort åt båda håll.
 *
 * Rena funktioner utan DOM och utan sidoeffekter, samma UMD-stil som app/pluggniva.js.
 *
 * Riktningar:
 *   'tecken-ord'  kortet visar tecknet och frågar efter ordet (som förut).
 *   'ord-tecken'  kortet visar ordet och du väljer bland fyra tecken.
 *
 * Varje riktning har en egen låda i lådschemat (I1, app/kort.js). Därför sparas korten
 * under en kortnyckel per tecken och riktning:
 *   nyckel(id, 'tecken-ord') -> 'id'              (bakåtkompatibelt med sparade lådor)
 *   nyckel(id, 'ord-tecken') -> 'id|ord-tecken'
 *   tolkaNyckel(n)           -> { id, riktning }. Äldre nycklar utan riktning blir 'tecken-ord'.
 *   riktningFor(index)       -> växlar: jämnt index 'tecken-ord', udda 'ord-tecken'.
 *   fyraAlternativ(rattId, allaId, slump = Math.random)
 *                            -> 4 unika tecken-id med rätt svar inräknat, på en plats som
 *                               slump avgör. Färre om listan har färre än 4 tecken. Samma
 *                               slump (deterministisk funktion) ger samma ordning. Felsvaren
 *                               slumpas nu; I7 gör dem smartare.
 *
 * Sätter globalThis.PluggRiktning (även i webbläsaren) och module.exports.
 */
(function (root) {
  const TECKEN_ORD = 'tecken-ord';
  const ORD_TECKEN = 'ord-tecken';
  const RIKTNINGAR = Object.freeze([TECKEN_ORD, ORD_TECKEN]);
  const SKILJE = '|';
  const ANTAL_ALTERNATIV = 4;

  const FRAGOR = Object.freeze({
    [TECKEN_ORD]: 'Vilket ord är tecknet?',
    [ORD_TECKEN]: 'Vilket tecken betyder ordet?',
  });

  function giltig(riktning) {
    return RIKTNINGAR.includes(riktning) ? riktning : TECKEN_ORD;
  }

  /** Kortnyckeln för ett tecken i en riktning. */
  function nyckel(id, riktning) {
    if (typeof id !== 'string' || !id) throw new TypeError('nyckeln behöver ett tecken-id');
    const r = giltig(riktning);
    return r === TECKEN_ORD ? id : id + SKILJE + r;
  }

  /** { id, riktning } ur en kortnyckel. Nycklar utan (känd) riktning räknas som 'tecken-ord'. */
  function tolkaNyckel(n) {
    const text = typeof n === 'string' ? n : '';
    const i = text.lastIndexOf(SKILJE);
    if (i > 0) {
      const r = text.slice(i + 1);
      if (RIKTNINGAR.includes(r)) return { id: text.slice(0, i), riktning: r };
    }
    return { id: text, riktning: TECKEN_ORD };
  }

  /** Riktningen för kort nummer index (0, 1, 2, …) i en omgång: varannan åt vardera hållet. */
  function riktningFor(index) {
    const i = Number.isInteger(index) ? Math.abs(index) : 0;
    return RIKTNINGAR[i % RIKTNINGAR.length];
  }

  /** Frågan i klartext för en riktning. */
  function fraga(riktning) {
    return FRAGOR[giltig(riktning)];
  }

  /** Ett heltal i [0, n) ur slump (som ger [0, 1)). */
  function slumpIndex(slump, n) {
    const v = Number(slump());
    const x = Number.isFinite(v) ? Math.min(Math.max(v, 0), 0.999999999) : 0;
    return Math.floor(x * n);
  }

  /** 4 unika tecken-id med rätt svar inräknat (färre om listan är kortare). */
  function fyraAlternativ(rattId, allaId, slump = Math.random) {
    const s = typeof slump === 'function' ? slump : Math.random;
    const unika = [...new Set((allaId || []).filter((x) => typeof x === 'string' && x))];
    const fel = unika.filter((x) => x !== rattId);
    // Fisher–Yates på felsvaren, sedan de första 3.
    for (let i = fel.length - 1; i > 0; i--) {
      const j = slumpIndex(s, i + 1);
      [fel[i], fel[j]] = [fel[j], fel[i]];
    }
    const ut = fel.slice(0, ANTAL_ALTERNATIV - 1);
    if (typeof rattId === 'string' && rattId) ut.splice(slumpIndex(s, ut.length + 1), 0, rattId);
    return ut;
  }

  const PluggRiktning = {
    TECKEN_ORD, ORD_TECKEN, RIKTNINGAR, ANTAL_ALTERNATIV, FRAGOR,
    nyckel, tolkaNyckel, riktningFor, fraga, fyraAlternativ,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = PluggRiktning;
  if (root) root.PluggRiktning = PluggRiktning;
})(typeof globalThis !== 'undefined' ? globalThis : this);
