/* Pluggkort (I6, första halvan): räkningen bakom Pluggkortsskärmen app/plugg.html.
 *
 * Rena funktioner utan sidoeffekter, samma mönster som app/kort.js. Tiden skickas in som nu (ms).
 *
 * teckenMedKategori(recept, omfang) -> [{ id, kategori }] för varje tecken i data/tecken.json.
 *     Kategorin hämtas ur data/omfang.json (kategorier[].tecken). Tecken utan kategori får 'ovrigt'.
 * raknaPerKategori(tecken, lador, nu) -> { kategori: { sitter, paTur, nya } }
 *     tecken: [{ id, kategori }]. lador: korten från lådschemat (app/kort.js), som lista
 *     [{ id, lada, nasta }] eller som karta { id: kort }.
 *     nya   = tecken utan kort i lådorna,
 *     paTur = tecken vars kort är på tur enligt Pluggkort.paTur (nasta <= nu),
 *     sitter = tecken som har ett kort i lådorna men inte är på tur.
 * kategoriEtikett(namn, r) -> 'Namn – X sitter, Y på tur, Z nya'
 * tolkaSparat(text) / sparatTillText(sparat) -> läser och skriver det som sparas under NYCKEL.
 *
 * Sätter globalThis.PluggSkarm (webbläsaren: window.PluggSkarm) och module.exports.
 */
(function (root) {
  const Pluggkort = root.Pluggkort || (typeof require === 'function' ? require('./kort.js') : null);
  const NYCKEL = 'pluggkort-v1';
  const OVRIGT = 'ovrigt';

  function teckenMedKategori(recept, omfang) {
    const karta = Object.create(null);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    for (const k of kat) {
      if (!k || typeof k.id !== 'string' || !Array.isArray(k.tecken)) continue;
      for (const t of k.tecken) if (typeof t === 'string' && !(t in karta)) karta[t] = k.id;
    }
    return Object.keys(recept || {}).map((id) => ({ id, kategori: karta[id] || OVRIGT }));
  }

  /** Korten som karta { id: kort }, oavsett om de kommer som lista eller karta. */
  function kortKarta(lador) {
    const ut = Object.create(null);
    const lista = Array.isArray(lador) ? lador : Object.values(lador || {});
    for (const k of lista) if (k && typeof k.id === 'string') ut[k.id] = k;
    return ut;
  }

  function raknaPerKategori(tecken, lador, nu) {
    const kort = kortKarta(lador);
    const ut = {};
    for (const t of tecken || []) {
      if (!t || typeof t.id !== 'string') continue;
      const kat = t.kategori || OVRIGT;
      const r = ut[kat] || (ut[kat] = { sitter: 0, paTur: 0, nya: 0 });
      const k = kort[t.id];
      if (!k) r.nya++;
      else if (Pluggkort.paTur([k], nu).length) r.paTur++;
      else r.sitter++;
    }
    return ut;
  }

  function kategoriEtikett(namn, r) {
    return `${namn} – ${r.sitter} sitter, ${r.paTur} på tur, ${r.nya} nya`;
  }

  /** Läser det sparade valet. Trasig eller saknad data ger ett tomt val. */
  function tolkaSparat(text) {
    let d = null;
    try { d = JSON.parse(text); } catch (e) { d = null; }
    const valda = d && Array.isArray(d.valda) ? d.valda.filter((v) => typeof v === 'string') : [];
    const lador = d && Array.isArray(d.lador)
      ? d.lador.filter((k) => k && typeof k.id === 'string' && Pluggkort.LADOR.includes(k.lada) && Number.isFinite(k.nasta))
      : [];
    return { valda, lador };
  }

  function sparatTillText(sparat) {
    return JSON.stringify({ valda: sparat.valda || [], lador: sparat.lador || [] });
  }

  const PluggSkarm = { NYCKEL, OVRIGT, teckenMedKategori, raknaPerKategori, kategoriEtikett, tolkaSparat, sparatTillText };
  root.PluggSkarm = PluggSkarm;
  if (typeof module !== 'undefined' && module.exports) module.exports = PluggSkarm;
})(typeof window !== 'undefined' ? window : globalThis);
