/* Pluggkort (I2, grunden): kort åt båda håll.
 *
 * Rena funktioner utan DOM och utan sidoeffekter, samma UMD-stil som app/kort.js.
 *
 * Riktningar:
 *   'tecken-ord'  kortet visar tecknet och frågar efter ordet (som förut).
 *   'ord-tecken'  kortet frågar vem som säger ordet och du väljer bland fyra personer med var sitt tecken.
 *   fraga(riktning, ord) -> frågan. I 'ord-tecken' står ordet i frågan: 'Vem säger ”hej”?'.
 *
 * Båda riktningarna hör till samma kort i lådschemat (L6). Förr hade ord-tecken ett eget kort, och nycklarna
 * nedan läser sådana gamla kort (PluggSkarm.tolkaSparat gör om dem):
 *   nyckel(id, 'tecken-ord') -> 'id'              (bakåtkompatibelt med sparade lådor)
 *   nyckel(id, 'ord-tecken') -> 'id|ord-tecken'
 *   tolkaNyckel(n)           -> { id, riktning }. Äldre nycklar utan riktning blir 'tecken-ord'.
 *   riktningFor(index)       -> växlar: jämnt index 'tecken-ord', udda 'ord-tecken'.
 *   fyraAlternativ(rattId, allaId, slump = Math.random)
 *                            -> 4 unika tecken-id med rätt svar inräknat, på en plats som
 *                               slump avgör. Färre om listan har färre än 4 tecken. Samma
 *                               slump (deterministisk funktion) ger samma ordning.
 *   fyraAlternativ(rattId, allaId, slump, recept)
 *                            -> I7: troliga felsvar. recept (id -> recept ur data/tecken.json)
 *                               delar felkandidaterna i nivåer: 1) samma kategori som rätt
 *                               tecken (recept[id].kategori), 2) samma handform (handform(r)),
 *                               3) övriga. Varje nivå blandas för sig och felsvaren fylls upp i
 *                               nivåordning. Utan recept slumpas felsvaren exakt som förut.
 *   handform(r)              -> handformen i receptets start: r.hand, r.handform eller r.form
 *                               (data/tecken.json använder 'form'), annars första stegets
 *                               hand/handform/form. null om den saknas.
 *   liknande(rattId, id, recept) -> 1 samma kategori, 2 samma handform, 3 annat.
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
    [ORD_TECKEN]: 'Vem säger ordet?',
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

  /** Frågan i klartext för en riktning. Med ord bakas ordet in i frågan i 'ord-tecken'. */
  function fraga(riktning, ord) {
    const r = giltig(riktning);
    if (r === ORD_TECKEN && typeof ord === 'string' && ord.trim()) return `Vem säger ”${ord.trim()}”?`;
    return FRAGOR[r];
  }

  /** Ett heltal i [0, n) ur slump (som ger [0, 1)). */
  function slumpIndex(slump, n) {
    const v = Number(slump());
    const x = Number.isFinite(v) ? Math.min(Math.max(v, 0), 0.999999999) : 0;
    return Math.floor(x * n);
  }

  /** Fisher–Yates på plats med slump. */
  function blanda(lista, s) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = slumpIndex(s, i + 1);
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  function text(v) {
    return typeof v === 'string' && v ? v : null;
  }

  /** Handformen i receptets start, eller null. */
  function handform(r) {
    if (!r || typeof r !== 'object') return null;
    const topp = text(r.hand) || text(r.handform) || text(r.form);
    if (topp) return topp;
    const s0 = Array.isArray(r.steg) ? r.steg[0] : null;
    if (!s0 || typeof s0 !== 'object') return null;
    return text(s0.hand) || text(s0.handform) || text(s0.form);
  }

  function kategoriFor(r) {
    return r && typeof r === 'object' ? text(r.kategori) : null;
  }

  /** Hur likt tecknet id är rätt tecken: 1 samma kategori, 2 samma handform, 3 annat. */
  function liknande(rattId, id, recept) {
    const ratt = recept && recept[rattId];
    const andra = recept && recept[id];
    const k = kategoriFor(ratt);
    if (k && k === kategoriFor(andra)) return 1;
    const h = handform(ratt);
    if (h && h === handform(andra)) return 2;
    return 3;
  }

  /** A11: receptets ord och synonymer i gemener. Tom lista utan recept. */
  function ordOchSynonymer(r) {
    if (!r || typeof r !== 'object') return [];
    const lista = [r.ord].concat(Array.isArray(r.synonymer) ? r.synonymer : []);
    return lista.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().toLowerCase());
  }

  /** 4 unika tecken-id med rätt svar inräknat (färre om listan är kortare). */
  function fyraAlternativ(rattId, allaId, slump = Math.random, recept) {
    const s = typeof slump === 'function' ? slump : Math.random;
    const unika = [...new Set((allaId || []).filter((x) => typeof x === 'string' && x))];
    // A11: ett felsvar får inte dela ord eller synonym (skiftläge oväsentligt) med det rätta svaret.
    const rattOrd = new Set(ordOchSynonymer(recept && recept[rattId]));
    const fel = unika.filter((x) => x !== rattId && !ordOchSynonymer(recept && recept[x]).some((o) => rattOrd.has(o)));
    let ut;
    if (recept && typeof recept === 'object') {
      // I7: troliga felsvar. Varje nivå blandas för sig, sedan fylls de i nivåordning.
      const nivaer = [[], [], []];
      for (const id of fel) nivaer[liknande(rattId, id, recept) - 1].push(id);
      ut = nivaer.flatMap((n) => blanda(n, s)).slice(0, ANTAL_ALTERNATIV - 1);
    } else {
      // Fisher–Yates på felsvaren, sedan de första 3.
      ut = blanda(fel, s).slice(0, ANTAL_ALTERNATIV - 1);
    }
    if (typeof rattId === 'string' && rattId) ut.splice(slumpIndex(s, ut.length + 1), 0, rattId);
    return ut;
  }

  const PluggRiktning = {
    TECKEN_ORD, ORD_TECKEN, RIKTNINGAR, ANTAL_ALTERNATIV, FRAGOR,
    nyckel, tolkaNyckel, riktningFor, fraga, fyraAlternativ, handform, liknande,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = PluggRiktning;
  if (root) root.PluggRiktning = PluggRiktning;
})(typeof globalThis !== 'undefined' ? globalThis : this);
