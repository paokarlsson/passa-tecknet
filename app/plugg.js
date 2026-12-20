/* Pluggkort (I6): räkningen och övningen bakom Pluggkortsskärmen app/plugg.html.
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
 * kategoriChips(r) -> [{ klass, antal, text }] sitter, på tur, nya (R8)
 * kortRaknare(svarade, kvar) -> 'Kort 1 av N' (R8)
 * tolkaSparat(text) / sparatTillText(sparat) -> läser och skriver det som sparas under NYCKEL.
 *
 * Övningen (I6, andra halvan):
 * kortForTecken(tecken, lador, nu) -> [{ id, lada, nasta, kategori }] ett kort per tecken.
 *     Tecken utan kort i lådorna får ett nytt kort (låda 0, på tur nu).
 * omgang(kortlista, nu, valdaKategorier, max = 20) -> korten som är på tur (Pluggkort.paTur)
 *     i de valda kategorierna, högst max stycken. Kort utan kategori räknas som 'ovrigt'.
 * svagaste(kortlista, n = 20) -> de n svagaste korten: lägst låda först, sedan äldst övade.
 *     Inom samma låda är intervallet lika, så tidigast nasta = äldst övad. Används av Öva ändå.
 * behoverPaus(antalSvarade) -> sant var 20:e svarade kort (20, 40, ...).
 * uppdateraLador(lador, kort) -> lådorna med kortet (utan kategori) insatt eller ersatt.
 *
 * Ämnen (I4): pluggets ämnen är teckenkategorierna, inga egna ämnen.
 * amnen(tecken, omfang) -> [{ id, namn, antal }] de kategorier som har minst ett tecken,
 *     i A5:s ordning (omfang.kategorier[].ordning, annars listans ordning). En kategori som
 *     finns i tecknen men inte i ordningen läggs sist, i den ordning den först dyker upp;
 *     'ovrigt' allra sist. tecken: [{ id, kategori }] (från teckenMedKategori) eller
 *     receptkartan ur data/tecken.json, som då först görs om med teckenMedKategori.
 *     Tomma ämnen tas inte med.
 *
 * Nivån (I8): pluggläget följer nivån automatiskt med regeln i app/pluggniva.js. Ingen nivåväljare.
 * nivaGrupp(omfang, id) -> 'latt', 'medel' eller 'svar'. Samma härledning som spelet (G12 i
 *     spel.js): tecknets nivå ur omfang.json (PassaSpel.nivaForTecken) läggs i den grupp
 *     (Lätt, Medel, Svår) vars intervall från PassaSpel.nivaForGrupp innehåller den.
 *     Tecken utan nivå hamnar i 'svar' (spelet sorterar dem sist).
 * teckenMedNiva(recept, omfang) -> [{ id, kategori, niva }].
 * valjNya(lador, tecken) -> de tecken utan kort i lådorna som ligger på Pluggniva.nuvarandeNiva.
 *     Nya kort (låda 0) tas bara därifrån. lador: korten [{ id, lada, nasta }] eller karta.
 * ovningsTecken(lador, tecken) -> tecknen som får vara med i övningen: alla som redan har kort
 *     (kort på tur visas oavsett nivå) plus valjNya.
 * nivaRad(lador, tecken) -> 'Nivå: Lätt. 7 tecken kvar till Medel' eller 'Alla nivåer klara'.
 *
 * Troliga felsvar (I7):
 * spridNya(ko) -> en ny kö där två kort med samma tecken-id inte står i följd. Korten kan vara
 *     kortnycklar ('id' eller 'id|ord-tecken', tolkas med PluggRiktning.tolkaNyckel) eller kort
 *     { id }. Ett krockande kort flyttas till nästa plats där det inte krockar; går det inte
 *     behålls ordningen. Kön ändras inte på plats.
 * receptMedKategori(recept, omfang) -> kopia av receptkartan där varje recept har fältet kategori
 *     (samma härledning som teckenMedKategori). Ge den till PluggRiktning.fyraAlternativ som
 *     fjärde parameter, eftersom data/tecken.json saknar kategori i recepten.
 *
 * riktningUtanWebGL(riktning, harWebGL) -> riktningen som visas: utan WebGL blir 'ord-tecken'
 *     'tecken-ord' (figuren ersätts av reservtext), så att alla kort går att svara på.
 *
 * Teckna själv (I3): ordet visas, man tecknar, trycker Visa facit och bedömer sig själv.
 * TECKNA = 'teckna'. kortNyckel(id, riktning) -> 'id', 'id|ord-tecken' eller 'id|teckna' (egen låda).
 * tolkaKortnyckel(n) -> { id, riktning }, även för 'id|teckna'. spridNya räknar den som samma tecken.
 * riktningIOmgang(index, harWebGL) -> var tredje kort (index 2, 5, 8, …) är 'teckna', annars
 *     PluggRiktning.riktningFor(index), utan WebGL via riktningUtanWebGL.
 * bedomSjalv(kort, bedomning, nu) -> nytt kort: 'ratt' en låda upp, 'nastan' samma låda med
 *     nasta = forfaller(lada, nu), 'fel' låda 0 (samma lådschema som app/kort.js).
 *
 * Feedback (F8): menyn med tre prickar vid tecknaren.
 * feedbackIndata({ id, recept, omfang, kategorier, kommentar, tecknare, vinkel, fart })
 *     -> indata till Feedback.skapaFeedback: tecken-id, receptet (för hashen), nivån (1–10 ur
 *     omfang.json, annars null) och de valda felen. Tecknare, vinkel och fart tas med om de finns.
 * feedbackMal({ visat, aktuellt, ord, ordSynligt, valjer }) -> { id, rubrik } eller null.
 *     Feedbacken gäller tecknet som visas i figuren (visat), inte alltid kortets tecken: på
 *     ord-tecken-kortet kan figuren visa ett felsvar. Ordet står i rubriken bara när det redan
 *     syns för spelaren (inget facit avslöjas). null när figuren inte visar något tecken.
 * sparaTeckenFeedback(F, lagring, indata, nu) -> { post, lista }. F är Feedback-modulen
 *     (app/feedback.js); posten sparas i lagring (localStorage) med F.sparaFeedback.
 *
 * Sätter globalThis.PluggSkarm (webbläsaren: window.PluggSkarm) och module.exports.
 */
(function (root) {
  const Pluggkort = root.Pluggkort || (typeof require === 'function' ? require('./kort.js') : null);
  const Pluggniva = root.Pluggniva || (typeof require === 'function' ? require('./pluggniva.js') : null);
  const PluggRiktning = root.PluggRiktning || (typeof require === 'function' ? require('./pluggriktning.js') : null);
  const NYCKEL = 'pluggkort-v1';
  const OVRIGT = 'ovrigt';

  function teckenMedKategori(recept, omfang) {
    const karta = Object.create(null);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    for (const k of kat) {
      if (!k || typeof k.id !== 'string' || !Array.isArray(k.tecken)) continue;
      for (const t of k.tecken) if (typeof t === 'string' && !(t in karta)) karta[t] = k.id;
    }
    // Kategorin ur omfang.json går först; ett eget fält kategori i receptet är reserv.
    return Object.keys(recept || {}).map((id) => {
      const egen = recept[id] && typeof recept[id].kategori === 'string' && recept[id].kategori;
      return { id, kategori: karta[id] || egen || OVRIGT };
    });
  }

  function amnen(tecken, omfang) {
    const lista = Array.isArray(tecken) ? tecken : teckenMedKategori(tecken, omfang);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier.filter((k) => k && typeof k.id === 'string') : [];
    const plats = Object.create(null);
    const namn = Object.create(null);
    kat.forEach((k, i) => {
      plats[k.id] = Number.isFinite(k.ordning) ? k.ordning : i + 1;
      namn[k.id] = k.namn || k.id;
    });
    const antal = new Map(); // Map behåller ordningen tecknen dyker upp i
    for (const t of lista) {
      if (!t || typeof t.id !== 'string') continue;
      const k = t.kategori || OVRIGT;
      antal.set(k, (antal.get(k) || 0) + 1);
    }
    const forst = [...antal.keys()];
    const nyckel = (k) => (k === OVRIGT ? [2, 0] : k in plats ? [0, plats[k]] : [1, forst.indexOf(k)]);
    return forst
      .sort((a, b) => { const x = nyckel(a), y = nyckel(b); return x[0] - y[0] || x[1] - y[1]; })
      .map((id) => ({ id, namn: id === OVRIGT ? 'Övrigt' : namn[id] || id, antal: antal.get(id) }));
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

  const OMGANG = 20;

  function kortForTecken(tecken, lador, nu) {
    const kort = kortKarta(lador);
    return (tecken || []).filter((t) => t && typeof t.id === 'string').map((t) => {
      const k = kort[t.id] || Pluggkort.nyttKort(t.id, nu);
      return { id: t.id, lada: k.lada, nasta: k.nasta, kategori: t.kategori || OVRIGT };
    });
  }

  function omgang(kortlista, nu, valdaKategorier, max = OMGANG) {
    const valda = new Set(valdaKategorier || []);
    const iValda = (kortlista || []).filter((k) => k && valda.has(k.kategori || OVRIGT));
    return Pluggkort.paTur(iValda, nu).slice(0, Math.max(0, max));
  }

  function svagaste(kortlista, n = OMGANG) {
    return (kortlista || [])
      .filter((k) => k && Pluggkort.LADOR.includes(k.lada))
      .slice()
      .sort((a, b) => a.lada - b.lada || a.nasta - b.nasta)
      .slice(0, Math.max(0, n));
  }

  /** R8: chipsen på ämneskortet: sitter (mint), på tur (sol) och nya (lila). Texten läses av skärmläsare. */
  function kategoriChips(r) {
    const v = r || {};
    return [
      { klass: 'sitter', antal: v.sitter || 0, text: `${v.sitter || 0} sitter` },
      { klass: 'patur', antal: v.paTur || 0, text: `${v.paTur || 0} på tur` },
      { klass: 'nya', antal: v.nya || 0, text: `${v.nya || 0} nya` },
    ];
  }

  /** R8: 'Kort 1 av N' inom omgången (högst OMGANG kort mellan pauserna).
   *  svarade: kort som redan är besvarade, kvar: kort kvar i kön inklusive det aktuella. */
  function kortRaknare(svarade, kvar) {
    const iOmgang = Math.max(0, svarade | 0) % OMGANG;
    const av = Math.max(1, Math.min(OMGANG, iOmgang + Math.max(1, kvar | 0)));
    return `Kort ${iOmgang + 1} av ${av}`;
  }

  function behoverPaus(antalSvarade) {
    return Number.isInteger(antalSvarade) && antalSvarade > 0 && antalSvarade % OMGANG === 0;
  }

  function uppdateraLador(lador, kort) {
    const ren = { id: kort.id, lada: kort.lada, nasta: kort.nasta };
    const ut = (lador || []).filter((k) => k.id !== kort.id);
    ut.push(ren);
    return ut;
  }

  // --- I8: nivån följer pluggandet automatiskt. ---
  const NIVANAMN = Object.freeze({ latt: 'Lätt', medel: 'Medel', svar: 'Svår' });
  const GRUPPNYCKEL = Object.freeze({ 'Lätt': 'latt', 'Medel': 'medel', 'Svår': 'svar' });

  function spel() {
    return root.PassaSpel || (typeof require === 'function' ? require('./spel.js') : null);
  }

  function nivaGrupp(omfang, id) {
    const S = spel();
    const n = S && S.nivaForTecken(omfang, id);
    if (!n) return 'svar';
    const nivaer = omfang && Array.isArray(omfang.nivaer) ? omfang.nivaer : null;
    for (const g of S.NIVAGRUPPER) {
      const { min, max } = S.nivaForGrupp(g, nivaer);
      if (n.niva >= min && n.niva <= max) return GRUPPNYCKEL[g];
    }
    return 'svar';
  }

  function teckenMedNiva(recept, omfang) {
    return teckenMedKategori(recept, omfang).map((t) => ({ ...t, niva: nivaGrupp(omfang, t.id) }));
  }

  function valjNya(lador, tecken) {
    const kort = kortKarta(lador);
    const niva = Pluggniva.nuvarandeNiva(Object.values(kort), tecken);
    return (tecken || []).filter((t) => t && typeof t.id === 'string' && !kort[t.id]
      && Pluggniva.normalisera(t.niva) === niva);
  }

  function ovningsTecken(lador, tecken) {
    const kort = kortKarta(lador);
    const nya = new Set(valjNya(lador, tecken).map((t) => t.id));
    return (tecken || []).filter((t) => t && typeof t.id === 'string' && (kort[t.id] || nya.has(t.id)));
  }

  function nivaRad(lador, tecken) {
    const r = Pluggniva.kvarTillNasta(Object.values(kortKarta(lador)), tecken);
    const finns = new Set((tecken || []).map((t) => t && Pluggniva.normalisera(t.niva)).filter(Boolean));
    const efter = Pluggniva.NIVAER.slice(Pluggniva.NIVAER.indexOf(r.niva) + 1).find((n) => finns.has(n));
    if (!r.kvar && !efter) return 'Alla nivåer klara';
    const namn = NIVANAMN[r.niva];
    if (!efter) return `Nivå: ${namn}. ${r.kvar} tecken kvar till att alla nivåer är klara`;
    return `Nivå: ${namn}. ${r.kvar} tecken kvar till ${NIVANAMN[efter]}`;
  }

  // --- I7: samma tecken kommer inte två gånger i rad. ---
  function teckenId(kort) {
    const n = typeof kort === 'string' ? kort : kort && typeof kort.id === 'string' ? kort.id : '';
    const t = tolkaKortnyckel(n);
    return t.riktning === TECKNA ? t.id : PluggRiktning ? PluggRiktning.tolkaNyckel(n).id : n;
  }

  // --- I7: utan WebGL visas bara kort som går att svara på. ---
  /** Utan WebGL kan man inte se Tecken A–D, så 'ord-tecken' blir 'tecken-ord' (med reservtext). */
  function riktningUtanWebGL(riktning, harWebGL) {
    if (harWebGL) return riktning;
    return riktning === ORD_TECKEN ? TECKEN_ORD : riktning;
  }

  // --- I3: Teckna själv. Ordet visas, man tecknar, ser facit och bedömer sig själv. ---
  const TECKNA = 'teckna';
  const TECKEN_ORD = PluggRiktning ? PluggRiktning.TECKEN_ORD : 'tecken-ord';
  const ORD_TECKEN = PluggRiktning ? PluggRiktning.ORD_TECKEN : 'ord-tecken';
  const BEDOMNINGAR = Object.freeze(['ratt', 'nastan', 'fel']);

  /** Kortnyckeln för tecken och riktning. 'teckna' får en egen låda: 'id|teckna'. */
  function kortNyckel(id, riktning) {
    if (riktning === TECKNA) {
      if (typeof id !== 'string' || !id) throw new TypeError('nyckeln behöver ett tecken-id');
      return id + '|' + TECKNA;
    }
    return PluggRiktning.nyckel(id, riktning);
  }

  /** { id, riktning } ur en kortnyckel, även 'id|teckna'. */
  function tolkaKortnyckel(n) {
    const text = typeof n === 'string' ? n : '';
    const slut = '|' + TECKNA;
    if (text.length > slut.length && text.endsWith(slut)) return { id: text.slice(0, -slut.length), riktning: TECKNA };
    return PluggRiktning ? PluggRiktning.tolkaNyckel(text) : { id: text, riktning: TECKEN_ORD };
  }

  /** Riktningen för kort nummer index i omgången: var tredje kort (2, 5, 8, …) är Teckna själv,
   *  annars riktningsmodulens turordning. Utan WebGL blir ord-tecken tecken-ord. */
  function riktningIOmgang(index, harWebGL = true) {
    const i = Number.isInteger(index) ? Math.abs(index) : 0;
    if (i % 3 === 2) return TECKNA;
    return riktningUtanWebGL(PluggRiktning.riktningFor(i), harWebGL);
  }

  /** Självbedömning mot lådschemat: 'ratt' = en låda upp, 'fel' = låda 0,
   *  'nastan' = samma låda med nytt förfallodatum räknat från nu. */
  function bedomSjalv(kort, bedomning, nu) {
    if (bedomning === 'ratt') return Pluggkort.svara(kort, true, nu);
    if (bedomning === 'fel') return Pluggkort.svara(kort, false, nu);
    if (bedomning === 'nastan') {
      if (!kort || !Pluggkort.LADOR.includes(kort.lada)) throw new TypeError('ogiltigt kort');
      return Object.assign({}, kort, { nasta: Pluggkort.forfaller(kort.lada, nu) });
    }
    throw new RangeError('okänd bedömning: ' + bedomning);
  }

  /** I9: svaret på ett ordalternativ i riktningen tecken-ord. Rätt val blir bedömningen
   *  'kunde' (en låda upp), fel val 'kundeinte' (låda 0). Ger { ratt, bedomning }. */
  function ordSvar(valtId, rattId) {
    const ratt = typeof valtId === 'string' && valtId !== '' && valtId === rattId;
    return { ratt, bedomning: ratt ? 'kunde' : 'kundeinte' };
  }

  /** I3: vilka delar som syns på Teckna själv-kortet. Steg 'fraga': ordet och Visa facit,
   *  inget tecken och ingen bedömning. Steg 'facit': ordet, bedömningen (Rätt, Nästan, Fel)
   *  och figuren med tecknet, eller reservtexten (med lexikonlänken) utan WebGL. */
  function synligtForTeckna(steg, harWebGL) {
    const gl = !!harWebGL;
    if (steg === 'fraga') return { ord: true, visafacit: true, bedomning: false, figur: false, reserv: false };
    if (steg === 'facit') return { ord: true, visafacit: false, bedomning: true, figur: gl, reserv: !gl };
    throw new RangeError('okänt steg: ' + steg);
  }

  function spridNya(ko) {
    const ut = Array.isArray(ko) ? ko.slice() : [];
    const id = ut.map(teckenId);
    let i = 1;
    let vakt = ut.length * ut.length + 1;
    while (i < ut.length && vakt-- > 0) {
      if (id[i] !== id[i - 1]) { i++; continue; }
      // Flytta kortet på plats i till nästa plats där det inte krockar med grannarna.
      const [kort] = ut.splice(i, 1);
      const [kid] = id.splice(i, 1);
      let p = i + 1;
      while (p <= ut.length && (id[p - 1] === kid || (p < ut.length && id[p] === kid))) p++;
      if (p <= ut.length) {
        ut.splice(p, 0, kort);
        id.splice(p, 0, kid);
      } else {
        ut.splice(i, 0, kort); // går inte: behåll ordningen
        id.splice(i, 0, kid);
        i++;
      }
    }
    return ut;
  }

  function receptMedKategori(recept, omfang) {
    const ut = {};
    for (const t of teckenMedKategori(recept, omfang)) ut[t.id] = { ...recept[t.id], kategori: t.kategori };
    return ut;
  }

  function feedbackIndata(d) {
    const x = d || {};
    const S = spel();
    const n = S && typeof S.nivaForTecken === 'function' && x.omfang ? S.nivaForTecken(x.omfang, x.id) : null;
    return {
      tecken: x.id,
      recept: x.recept === undefined ? null : x.recept,
      niva: n && Number.isFinite(n.niva) ? n.niva : null,
      tecknare: x.tecknare,
      vinkel: x.vinkel,
      fart: x.fart,
      kategorier: Array.isArray(x.kategorier) ? x.kategorier : [],
      kommentar: x.kommentar || '',
    };
  }

  function feedbackMal(d) {
    const x = d || {};
    if (!x.visat) return null;
    const avslojat = x.visat === x.aktuellt && !!x.ordSynligt && !x.valjer;
    return { id: x.visat, rubrik: avslojat ? 'Tecken: ' + (x.ord || x.visat) : 'Tecknet som visas i figuren' };
  }

  function sparaTeckenFeedback(F, lagring, indata, nu) {
    const post = F.skapaFeedback(indata, nu);
    const lista = F.sparaFeedback(lagring, post);
    return { post, lista };
  }

  const PluggSkarm = {
    feedbackIndata, feedbackMal, sparaTeckenFeedback,
    spridNya, receptMedKategori, riktningUtanWebGL,
    TECKNA, BEDOMNINGAR, synligtForTeckna, kortNyckel, tolkaKortnyckel, riktningIOmgang, bedomSjalv, ordSvar,
    NIVANAMN, nivaGrupp, teckenMedNiva, valjNya, ovningsTecken, nivaRad,
    NYCKEL, OVRIGT, OMGANG, teckenMedKategori, amnen, raknaPerKategori, kategoriEtikett, kategoriChips, kortRaknare, tolkaSparat, sparatTillText,
    kortForTecken, omgang, svagaste, behoverPaus, uppdateraLador,
  };
  root.PluggSkarm = PluggSkarm;
  if (typeof module !== 'undefined' && module.exports) module.exports = PluggSkarm;
})(typeof window !== 'undefined' ? window : globalThis);
