/* Pluggkort (I8, första delen): regeln för vilken nivå pluggläget ligger på.
 *
 * Rena funktioner utan DOM och utan sidoeffekter. Inkopplad i pluggläget (I8, sprint 53):
 * plugg.html laddar modulen före plugg.js, och plugg.js (valjNya, nivaRad) använder den.
 *
 * Argumentordningen (lador, tecken) följer I8:s klart-när (sprint 52).
 *
 * Indata:
 *   tecken  lista med { id, niva }, där niva är 'latt', 'medel' eller 'svar' (samma tre
 *           nivågrupper som spelet, G12 i spel.js: Lätt, Medel, Svår; de namnen godtas också).
 *   lador   objekt { id: låda 0–6 } enligt lådschemat i kort.js (I1). Ett tecken som saknas
 *           i lador räknas som låda 0. En lista med kort { id, lada } godtas också.
 *
 * Regeln:
 *   Ett tecken "sitter" när det ligger i låda 2 eller högre (SITTER_LADA).
 *   Nästa nivå öppnas när minst 80 % (OPPNA_ANDEL) av nivåns tecken sitter.
 *   Nya kort tas från den lägsta nivån där tecknen inte sitter ännu, alltså den första
 *   nivån i ordning som inte är öppnad vidare. Är alla nivåer klara ligger läget på den
 *   sista nivån. En nivå utan tecken hoppas över.
 *
 * NIVAER                               -> ['latt', 'medel', 'svar'] i ordning.
 * andelSitter(niva, lador, tecken)     -> andelen (0–1) av nivåns tecken i låda 2 eller högre,
 *                                         null om nivån saknar tecken.
 * nuvarandeNiva(lador, tecken)         -> nivån pluggläget ligger på.
 * kvarTillNasta(lador, tecken)         -> { niva, antal, sitter, behovs, kvar }, där
 *                                         behovs = ceil(0,8 × antal) och kvar = max(0, behovs − sitter).
 *
 * Sätter globalThis.Pluggniva (även i webbläsaren) och module.exports.
 */
(function (root) {
  const NIVAER = Object.freeze(['latt', 'medel', 'svar']);
  const OPPNA_ANDEL = 0.8;
  const SITTER_LADA = 2;

  // Spelets visningsnamn (G12) mappas till samma nycklar.
  const ALIAS = Object.freeze({ 'lätt': 'latt', 'latt': 'latt', 'medel': 'medel', 'svår': 'svar', 'svar': 'svar' });

  /** Nivånyckel för ett tecken eller ett nivånamn, null om okänd. */
  function normalisera(niva) {
    if (typeof niva !== 'string') return null;
    return ALIAS[niva.trim().toLowerCase()] || null;
  }

  /** Gör om lador till ett uppslag id -> låda. Tar emot objekt eller kortlista. */
  function ladUppslag(lador) {
    const karta = new Map();
    if (Array.isArray(lador)) {
      for (const k of lador) if (k && k.id != null) karta.set(String(k.id), k.lada);
    } else if (lador && typeof lador === 'object') {
      for (const [id, lada] of Object.entries(lador)) karta.set(id, lada);
    }
    return karta;
  }

  /** Lådan för ett tecken; saknas eller ogiltig räknas som låda 0. */
  function ladaFor(karta, id) {
    const lada = karta.get(String(id));
    return typeof lada === 'number' && Number.isFinite(lada) ? lada : 0;
  }

  /** Tecknen per nivå, som { latt: [...], medel: [...], svar: [...] }. Okänd nivå hoppas över. */
  function grupperaTecken(tecken) {
    const grupper = {};
    for (const n of NIVAER) grupper[n] = [];
    for (const t of tecken || []) {
      const n = t ? normalisera(t.niva) : null;
      if (n && t.id != null) grupper[n].push(t);
    }
    return grupper;
  }

  /** Antal tecken och antal som sitter på en nivå. */
  function rakna(niva, grupper, karta) {
    const lista = grupper[niva] || [];
    let sitter = 0;
    for (const t of lista) if (ladaFor(karta, t.id) >= SITTER_LADA) sitter++;
    return { antal: lista.length, sitter };
  }

  function kollaNiva(niva) {
    const n = normalisera(niva);
    if (!n) throw new RangeError('okänd nivå: ' + niva);
    return n;
  }

  /** Andelen av nivåns tecken i låda 2 eller högre (0–1), null om nivån saknar tecken. */
  function andelSitter(niva, lador, tecken) {
    const n = kollaNiva(niva);
    const { antal, sitter } = rakna(n, grupperaTecken(tecken), ladUppslag(lador));
    return antal ? sitter / antal : null;
  }

  /** Är nivån öppnad vidare? Jämför i heltal så att 80 % inte faller på flyttalsavrundning. */
  function arKlar(antal, sitter) {
    return sitter >= behovsFor(antal);
  }

  function behovsFor(antal) {
    // Avrunda bort flyttalsbrus innan ceil, t.ex. 0,8 × 15 = 12,000000000000002.
    return Math.ceil(Math.round(OPPNA_ANDEL * antal * 1e9) / 1e9);
  }

  /** Nivån och dess räkning, enligt regeln ovan. */
  function hittaNiva(tecken, lador) {
    const grupper = grupperaTecken(tecken);
    const karta = ladUppslag(lador);
    let sista = null;
    for (const n of NIVAER) {
      const r = rakna(n, grupper, karta);
      if (!r.antal) continue; // En nivå utan tecken hoppas över.
      sista = { niva: n, ...r };
      if (!arKlar(r.antal, r.sitter)) return sista;
    }
    // Alla nivåer klara: sista nivån med tecken. Inga tecken alls: första nivån.
    return sista || { niva: NIVAER[0], antal: 0, sitter: 0 };
  }

  /** Nivån pluggläget ligger på: första nivån där under 80 % sitter, annars den sista. */
  function nuvarandeNiva(lador, tecken) {
    return hittaNiva(tecken, lador).niva;
  }

  /** Hur många tecken till som måste sitta innan nästa nivå öppnas. */
  function kvarTillNasta(lador, tecken) {
    const { niva, antal, sitter } = hittaNiva(tecken, lador);
    const behovs = behovsFor(antal);
    return { niva, antal, sitter, behovs, kvar: Math.max(0, behovs - sitter) };
  }

  const Pluggniva = {
    NIVAER, OPPNA_ANDEL, SITTER_LADA, normalisera, andelSitter, nuvarandeNiva, kvarTillNasta,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Pluggniva;
  if (root) root.Pluggniva = Pluggniva;
})(typeof globalThis !== 'undefined' ? globalThis : this);
