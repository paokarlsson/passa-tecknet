/* Pluggkort (I6): räkningen och övningen bakom Pluggkortsskärmen app/plugg.html.
 *
 * Rena funktioner utan sidoeffekter, samma mönster som app/kort.js. Tiden skickas in som nu (ms).
 *
 * teckenMedKategori(recept, omfang) -> [{ id, kategori }] för varje tecken i data/tecken.json.
 *     Kategorin hämtas ur data/omfang.json (kategorier[].tecken). Tecken utan kategori får 'ovrigt'.
 * raknaPerKategori(tecken, lador) -> { kategori: { kan, antal } } (U17)
 *     tecken: [{ id, kategori }]. lador: korten från lådschemat (app/kort.js), som lista
 *     [{ id, lada, nasta }] eller som karta { id: kort }.
 *     kan = tecken man kan, med samma definition som antalKan. Summan av kan är alltså antalKan.
 * omgangText({ rep, nya }) -> '7 kort att repetera, sedan nya tecken.' (U17)
 * kortRaknare(svarade, ratt, fel) -> 'Kort 5 · 3 rätt · 1 fel' (U18)
 * tolkaSparat(text) / sparatTillText(sparat) -> läser och skriver det som sparas under NYCKEL.
 *     smart: true finns bara med när smart läge är på (alla ord i ordningen från app/smart.js).
 *
 * Övningen (I6, andra halvan):
 * kortForTecken(tecken, lador, nu) -> [{ id, lada, nasta, kategori }] ett kort per tecken.
 *     Tecken utan kort i lådorna får ett nytt kort (låda 0, på tur nu) med ny: true.
 * omgang(kortlista, nu, valdaKategorier, max = 20) -> korten som är på tur (Pluggkort.paTur)
 *     i de valda kategorierna, repetition före nya kort, högst max stycken. Kort utan kategori räknas som 'ovrigt'.
 * svagaste(kortlista, n = 20) -> de n svagaste korten: lägst låda först, sedan äldst övade.
 *     Inom samma låda är intervallet lika, så tidigast nasta = äldst övad. Används av Öva ändå.
 * Passet (L6): vad som har hänt sedan man tryckte på Starta. Kön byggs inte i förväg, utan nästa kort väljs
 * efter varje svar:
 * nyttPass() -> { svarade, vanta, riktning, sista, sedda }.
 * nastaKort(kortlista, nu, valdaKategorier, pass, ovaAnda) -> kortet som visas härnäst, eller null när inget
 *     återstår. Ordning: 1) kort under inlärning (låda 0 och 1) som har väntat klart, 2) repetition (låda 2
 *     och uppåt), 3) nya kort, men bara om färre än MAX_INLARNING är under inlärning, 4) kort under inlärning
 *     som egentligen skulle vänta. Samma tecken kommer inte två gånger i rad om det finns något annat.
 *     Med ovaAnda (inget är på tur) följer de svagaste korten, ett varv.
 * svaraIPass(pass, kort, riktning, ratt, nu) -> kortet efter svaret. Ett missat kort väntar VANTA_FEL andra
 *     kort, ett som just kom till låda 1 väntar VANTA_NYTT.
 * riktningIPass(pass, id, harWebGL) -> riktningen: tvärtom mot förra gången i passet, annars varannan.
 * behoverPaus(antalSvarade) -> sant var 20:e svarade kort (20, 40, ...).
 * uppdateraLador(lador, kort) -> lådorna med kortet (utan kategori) insatt eller ersatt.
 *     Övriga kort följer med orörda, även de vars tecken saknas i datat (L9).
 *
 * Ny version av datat (L9): lådorna knyts bara till tecken-id, inte till receptet. Ett kort
 * vars id finns kvar behåller låda och nästa tid även om receptet ändrats. Ett kort vars tecken
 * saknas räknas inte (varken i det man kan eller i övningen) men tolkaSparat, uppdateraLador och
 * sparatTillText behåller det, så att det kommer tillbaka med samma låda om tecknet återkommer.
 * kandaKort(lador, tecken) / vilandeKort(lador, tecken) -> korten vars tecken finns / saknas.
 *     tecken: [{ id }], id-lista eller receptkarta. 'id|ord-tecken' hör till tecknet id.
 *
 * Ämnen (I4): pluggets ämnen är teckenkategorierna, inga egna ämnen.
 * amnen(tecken, omfang) -> [{ id, namn, antal }] de kategorier som har minst ett tecken,
 *     i A5:s ordning (omfang.kategorier[].ordning, annars listans ordning). En kategori som
 *     finns i tecknen men inte i ordningen läggs sist, i den ordning den först dyker upp;
 *     'ovrigt' allra sist. tecken: [{ id, kategori }] (från teckenMedKategori) eller
 *     receptkartan ur data/tecken.json, som då först görs om med teckenMedKategori.
 *     Tomma ämnen tas inte med.
 *
 * Tecken man kan (J3, U17). Det här är appens enda definition:
 * antalKan(lador, tecken?) -> antal tecken vars grundkort (nyckel id) ligger i låda 2
 *     eller högre, alltså där man har valt rätt ord minst två gånger i rad; 'id|ord-tecken' räknas inte, så varje tecken räknas en gång. Med tecken
 *     räknas bara kort vars tecken finns kvar (kandaKort).
 *
 * Alla ämnen och alla tecken är öppna från början. Nivån styr bara ordningen på nya kort:
 * nivaGrupp(omfang, id) -> 'latt', 'medel' eller 'svar'. Samma härledning som spelet (G12 i
 *     spel.js): tecknets nivå ur omfang.json (PassaSpel.nivaForTecken) läggs i den grupp
 *     (Lätt, Medel, Svår) vars intervall från PassaSpel.nivaForGrupp innehåller den.
 *     Tecken utan nivå hamnar i 'svar' (spelet sorterar dem sist).
 * teckenMedNiva(recept, omfang) -> [{ id, kategori, niva }].
 * lattaForst(tecken) -> samma tecken med de lätta först, annars i oförändrad ordning.
 *
 * Troliga felsvar (I7):
 * receptMedKategori(recept, omfang) -> kopia av receptkartan där varje recept har fältet kategori
 *     (samma härledning som teckenMedKategori). Ge den till PluggRiktning.fyraAlternativ som
 *     fjärde parameter, eftersom data/tecken.json saknar kategori i recepten.
 *
 * riktningUtanWebGL(riktning, harWebGL) -> riktningen som visas: utan WebGL blir 'ord-tecken'
 *     'tecken-ord' (figuren ersätts av reservtext), så att alla kort går att svara på.
 *
 * Kortsorter (I10): bara tecken-ord (fyra ordalternativ) och ord-tecken (Tecken A–D).
 * Teckna själv (I3) är borttaget. Gamla sparade nycklar 'id|teckna' ignoreras: tolkaSparat
 * tar bort dem utan fel, så att de inte räknas någonstans.
 * Ett kort per tecken (L6): båda riktningarna hör till samma kort. Förr hade ord-tecken en egen låda under
 *     'id|ord-tecken', som inte styrde något. tolkaSparat gör om sådana: finns bara den tar tecknet över
 *     dess låda, annars gäller grundkortet.
 * tolkaKortnyckel(n) -> { id, riktning }; för den gamla 'id|teckna' { id, riktning: null, ignorera: true }.
 * arIgnoreradNyckel(n) -> true för gamla 'id|teckna'-nycklar.
 * riktningIOmgang(index, harWebGL) -> PluggRiktning.riktningFor(index): växlar tecken-ord och
 *     ord-tecken. Utan WebGL alltid tecken-ord (riktningUtanWebGL).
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
 * Fyra tecknare i rutnät (I11): i ord-tecken visas alla fyra alternativen samtidigt i en WebGL-duk
 * (TeckenRutnat i motor/render3d.js), märkta A–D som svarsknapparna Tecken A–D.
 * rutnatsAlternativ(alternativ) -> [{ id, ruta, bokstav, etikett }]: ruta i = alternativ i = bokstav 'ABCD'[i].
 * loopTid(t, total, paus) -> tiden i tecknet när det spelas i loop med en kort paus mellan varven.
 * rutnatsLista(alternativ, tidslinje, t, val) -> listan till TeckenRutnat.visa. Ruta i börjar i * RUTNAT_FORSKJUTNING
 *     sekunder efter ruta A, så att alla fyra inte sätter igång på samma gång.
 * Förstoring: forstoringsEtikett(bokstav) -> 'Förstora tecken A'; forstoringsKnappar(alternativ);
 * prickarSyns({ webgl, visat, rutnat });
 * LANGSAM_FART är farten för Långsamt.
 * Svar (I11): ett tryck på en bild svarar direkt (ordSvar), och
 * svarsMarkering(alternativ, valtId, rattId) ger grön ('ratt') och röd ('fel') ruta.
 * Minskad rörelse: minskadRorelse(window) läser prefers-reduced-motion. Då loopar ingen ruta:
 * rutnatsListaStilla(alternativ, tidslinje, spelad, t, val) spelar bara den tryckta rutan en gång
 * och enGangKlar(t, total) säger när slingan kan stanna. Trycket visar då tecknet och Bekräfta
 * skickar svaret. Utan WebGL: tecken-ord (riktningUtanWebGL).
 *
 * Sätter globalThis.PluggSkarm (webbläsaren: window.PluggSkarm) och module.exports.
 */
(function (root) {
  const Pluggkort = root.Pluggkort || (typeof require === 'function' ? require('./kort.js') : null);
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
    for (const k of lista) if (k && typeof k.id === 'string' && !arIgnoreradNyckel(k.id)) ut[k.id] = k;
    return ut;
  }

  function raknaPerKategori(tecken, lador) {
    const kort = kortKarta(lador);
    const ut = {};
    for (const t of tecken || []) {
      if (!t || typeof t.id !== 'string') continue;
      const kat = t.kategori || OVRIGT;
      const r = ut[kat] || (ut[kat] = { kan: 0, antal: 0 });
      r.antal++;
      if (kanKort(kort[t.id])) r.kan++;
    }
    return ut;
  }

  /** Texten vid startknappen. rep: kort att repetera nu, nya: tecken man inte har mött, missade: från spelet (L5). */
  function omgangText({ rep = 0, nya = 0, missade = 0 } = {}) {
    if (missade) return `Först ${missade} tecken som missades i spelet${rep ? `, sedan ${rep} kort att repetera` : nya ? ', sedan nya tecken' : ''}.`;
    if (rep && nya) return rep < OMGANG ? `${rep} kort att repetera, sedan nya tecken.` : `${rep} kort att repetera. Du får ${OMGANG} i taget.`;
    if (rep) return `${rep} kort att repetera.`;
    if (nya) return `Nya tecken, ${OMGANG} kort i taget.`;
    return 'Inget att repetera just nu. Du får de tecken du kan sämst.';
  }

  /** Läser det sparade valet. Trasig eller saknad data ger ett tomt val. */
  function tolkaSparat(text) {
    let d = null;
    try { d = JSON.parse(text); } catch (e) { d = null; }
    const valda = d && Array.isArray(d.valda) ? d.valda.filter((v) => typeof v === 'string') : [];
    const kort = d && Array.isArray(d.lador)
      ? d.lador.filter((k) => k && typeof k.id === 'string' && !arIgnoreradNyckel(k.id)
        && Pluggkort.LADOR.includes(k.lada) && Number.isFinite(k.nasta))
      : [];
    // L6: ett kort per tecken. Ett gammalt 'id|ord-tecken' blir tecknets kort om det inte har något.
    const har = new Set(kort.map((k) => k.id));
    const lador = [];
    for (const k of kort) {
      const id = tolkaKortnyckel(k.id).id;
      if (id === k.id) lador.push(k);
      else if (!har.has(id)) { har.add(id); lador.push({ ...k, id }); }
    }
    return d && d.smart === true ? { valda, lador, smart: true } : { valda, lador };
  }

  function sparatTillText(sparat) {
    const ut = { valda: sparat.valda || [], lador: sparat.lador || [] };
    if (sparat.smart) ut.smart = true;
    return JSON.stringify(ut);
  }

  const OMGANG = 20;

  /** missade: L5, tecken-id som missats i spelet. De räknas som på tur och kommer först (omgang). */
  function kortForTecken(tecken, lador, nu, missade = []) {
    const kort = kortKarta(lador);
    const miss = new Set(missade);
    return (tecken || []).filter((t) => t && typeof t.id === 'string').map((t) => {
      const k = kort[t.id] || Pluggkort.nyttKort(t.id, nu);
      const ut = { id: t.id, lada: k.lada, nasta: k.nasta, kategori: t.kategori || OVRIGT };
      if (miss.has(t.id)) ut.missad = true;
      return kort[t.id] ? ut : { ...ut, ny: true };
    });
  }

  function omgang(kortlista, nu, valdaKategorier, max = OMGANG) {
    const valda = new Set(valdaKategorier || []);
    const iValda = (kortlista || []).filter((k) => k && valda.has(k.kategori || OVRIGT));
    const forfallna = Pluggkort.paTur(iValda, nu);
    const paTur = [...forfallna, ...iValda.filter((k) => k.missad && k.nasta > nu)]
      .sort((a, b) => (b.missad ? 1 : 0) - (a.missad ? 1 : 0));
    // Repetitionen går före nya kort, annars tränger alla nya tecken undan korten som är på tur.
    return [...paTur.filter((k) => !k.ny), ...paTur.filter((k) => k.ny)].slice(0, Math.max(0, max));
  }

  function svagaste(kortlista, n = OMGANG) {
    return (kortlista || [])
      .filter((k) => k && Pluggkort.LADOR.includes(k.lada))
      .slice()
      .sort((a, b) => a.lada - b.lada || a.nasta - b.nasta)
      .slice(0, Math.max(0, n));
  }

  // --- L6: passet. Nästa kort väljs efter varje svar. ---
  const VANTA_FEL = 3; // andra kort innan ett missat kort kommer igen
  const VANTA_NYTT = 4; // andra kort innan ett tecken som blev rätt första gången kommer igen
  const VANTA_VISAT = 2; // andra kort mellan att ett nytt tecken visas och att det förhörs (L3)
  const MAX_INLARNING = 5; // tecken under inlärning samtidigt innan nya släpps in

  /** steg räknar alla kort i passet, svarade bara dem man har svarat på. extra: L5, tecken som får vara med i passet även om ämnet inte är valt (Plugga de här). */
  function nyttPass(extra = []) {
    return { extra: new Set(extra), svarade: 0, steg: 0, vanta: Object.create(null), riktning: Object.create(null), sista: null, sedda: new Set() };
  }

  function nastaKort(kortlista, nu, valdaKategorier, pass, ovaAnda = false) {
    const valda = new Set(valdaKategorier || []);
    const iPasset = (kortlista || []).filter((k) => valda.has(k.kategori || OVRIGT) || (pass.extra && pass.extra.has(k.id)));
    const paTur = omgang(iPasset, nu, iPasset.map((k) => k.kategori || OVRIGT), Infinity);
    const lar = paTur.filter((k) => !k.ny && !kanKort(k));
    // De som väntat klart i passet först, i tur och ordning, sedan de som är kvar från en tidigare gång.
    const klara = lar.filter((k) => k.id !== pass.sista && !(pass.vanta[k.id] > pass.steg))
      .sort((a, b) => (pass.vanta[a.id] || Infinity) - (pass.vanta[b.id] || Infinity) || 0);
    if (klara.length) return klara[0];
    // L5: tecken som missades i spelet kommer före repetitionen.
    const missad = paTur.find((k) => k.missad && k.id !== pass.sista && (kanKort(k) || (k.ny && lar.length < MAX_INLARNING)));
    if (missad) return missad;
    const rep = paTur.find((k) => kanKort(k) && k.id !== pass.sista);
    if (rep) return rep;
    if (lar.length < MAX_INLARNING) {
      const ny = paTur.find((k) => k.ny);
      if (ny) return ny;
    }
    if (ovaAnda) {
      const kvar = svagaste(iPasset.filter((k) => k.nasta > nu && !pass.sedda.has(k.id)), 1);
      if (kvar.length) return kvar[0];
    }
    const vantar = lar.slice().sort((a, b) => (pass.vanta[a.id] || 0) - (pass.vanta[b.id] || 0));
    return vantar.find((k) => k.id !== pass.sista) || vantar[0] || null;
  }

  /** L3: ett nytt tecken har visats. Kortet hamnar i låda 0 och förhörs efter VANTA_VISAT andra kort. */
  function visaIPass(pass, kort, nu) {
    pass.steg++;
    pass.sista = kort.id;
    pass.sedda.add(kort.id);
    pass.vanta[kort.id] = pass.steg + VANTA_VISAT;
    return Pluggkort.nyttKort(kort.id, nu);
  }

  function svaraIPass(pass, kort, riktning, ratt, nu) {
    const nytt = Pluggkort.svara({ id: kort.id, lada: kort.lada, nasta: kort.nasta }, ratt, nu);
    pass.svarade++;
    pass.steg++;
    pass.sista = kort.id;
    pass.sedda.add(kort.id);
    pass.riktning[kort.id] = riktning;
    if (!kanKort(nytt)) pass.vanta[kort.id] = pass.steg + (ratt ? VANTA_NYTT : VANTA_FEL);
    else delete pass.vanta[kort.id];
    return nytt;
  }

  /** Tvärtom mot förra gången tecknet kom i passet, så att man prövas åt båda hållen. Annars varannan. */
  function riktningIPass(pass, id, harWebGL = true) {
    const forra = pass.riktning[id];
    if (!forra) return riktningIOmgang(pass.svarade, harWebGL);
    return riktningUtanWebGL(forra === TECKEN_ORD ? ORD_TECKEN : TECKEN_ORD, harWebGL);
  }

  /** U18: 'Kort 5 · 3 rätt · 1 fel' i omgången. svarade: kort som redan är besvarade i passet. */
  function kortRaknare(svarade, ratt, fel) {
    // Hårda mellanslag: på en smal skärm bryts raden mellan leden, inte mellan talet och ordet.
    return `Kort\u00a0${Math.max(0, svarade | 0) % OMGANG + 1} · ${ratt | 0}\u00a0rätt · ${fel | 0}\u00a0fel`;
  }

  function behoverPaus(antalSvarade) {
    return Number.isInteger(antalSvarade) && antalSvarade > 0 && antalSvarade % OMGANG === 0;
  }

  function uppdateraLador(lador, kort) {
    const ren = { id: kort.id, lada: kort.lada, nasta: kort.nasta };
    // L9: alla andra kort följer med orörda, även kort vars tecken saknas i datat just nu.
    const ut = (lador || []).filter((k) => k && k.id !== kort.id);
    ut.push(ren);
    return ut;
  }

  // --- L9: lådorna överlever en ny version av data/tecken.json. ---
  /** Mängden tecken-id i tecken ([{ id }], id-lista eller receptkarta). */
  function teckenIdn(tecken) {
    if (Array.isArray(tecken)) return new Set(tecken.map((t) => (typeof t === 'string' ? t : t && t.id)).filter((x) => typeof x === 'string'));
    return new Set(Object.keys(tecken || {}));
  }

  /** Korten vars tecken finns i datat. Nyckeln 'id|ord-tecken' hör till tecknet id. */
  function kandaKort(lador, tecken) {
    const idn = teckenIdn(tecken);
    return (lador || []).filter((k) => k && typeof k.id === 'string' && idn.has(tolkaKortnyckel(k.id).id));
  }

  /** Korten vars tecken saknas i datat. De räknas inte men sparas kvar orörda. */
  function vilandeKort(lador, tecken) {
    const idn = teckenIdn(tecken);
    return (lador || []).filter((k) => k && typeof k.id === 'string' && !idn.has(tolkaKortnyckel(k.id).id));
  }

  // --- J3, U17: tecken man kan. ---
  const KAN_FRAN_LADA = 2;

  /** Sant när kortet ligger i låda 2 eller högre. */
  function kanKort(k) {
    return !!k && Number.isFinite(k.lada) && k.lada >= KAN_FRAN_LADA;
  }

  /** Antal tecken man kan: tecknets grundkort (nyckel id) i låda 2 eller högre.
   *  'id|ord-tecken' räknas inte, så varje tecken räknas en gång. Med tecken räknas bara
   *  kort vars tecken finns kvar. */
  function antalKan(lador, tecken) {
    let kort = Object.values(kortKarta(lador));
    if (tecken !== undefined) kort = kandaKort(kort, tecken);
    const idn = new Set();
    for (const k of kort) {
      if (!kanKort(k) || typeof k.id !== 'string') continue;
      const n = tolkaKortnyckel(k.id);
      if (!n.ignorera && n.id === k.id) idn.add(k.id);
    }
    return idn.size;
  }

  // --- Nivån styr ordningen på nya kort. ---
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

  function lattaForst(tecken) {
    const ordning = Object.keys(NIVANAMN);
    return (tecken || []).slice().sort((a, b) => ordning.indexOf(a.niva) - ordning.indexOf(b.niva));
  }

  // --- I7: utan WebGL visas bara kort som går att svara på. ---
  /** Utan WebGL kan man inte se Tecken A–D, så 'ord-tecken' blir 'tecken-ord' (med reservtext). */
  function riktningUtanWebGL(riktning, harWebGL) {
    if (harWebGL) return riktning;
    return riktning === ORD_TECKEN ? TECKEN_ORD : riktning;
  }

  // --- I10: Teckna själv (I3) är borttaget. Bara tecken-ord och ord-tecken finns kvar. ---
  const TECKEN_ORD = PluggRiktning ? PluggRiktning.TECKEN_ORD : 'tecken-ord';
  const ORD_TECKEN = PluggRiktning ? PluggRiktning.ORD_TECKEN : 'ord-tecken';
  /** Suffixet på gamla sparade Teckna själv-kort. De ignoreras överallt. */
  const IGNORERAT_SUFFIX = '|teckna';

  /** true för en gammal nyckel 'id|teckna' (Teckna själv, borttaget i I10). */
  function arIgnoreradNyckel(n) {
    return typeof n === 'string' && n.length > IGNORERAT_SUFFIX.length && n.endsWith(IGNORERAT_SUFFIX);
  }

  /** { id, riktning } ur en kortnyckel. Den gamla 'id|teckna' ger { id, riktning: null, ignorera: true }. */
  function tolkaKortnyckel(n) {
    const text = typeof n === 'string' ? n : '';
    if (arIgnoreradNyckel(text)) return { id: text.slice(0, -IGNORERAT_SUFFIX.length), riktning: null, ignorera: true };
    return PluggRiktning ? PluggRiktning.tolkaNyckel(text) : { id: text, riktning: TECKEN_ORD };
  }

  /** Riktningen för kort nummer index i omgången: varannat tecken-ord och ord-tecken
   *  (riktningsmodulens turordning). Utan WebGL alltid tecken-ord. */
  function riktningIOmgang(index, harWebGL = true) {
    const i = Number.isInteger(index) ? Math.abs(index) : 0;
    return riktningUtanWebGL(PluggRiktning.riktningFor(i), harWebGL);
  }

  /** I9: svaret på ett ordalternativ i riktningen tecken-ord. Rätt val blir bedömningen
   *  'kunde' (en låda upp), fel val 'kundeinte' (låda 0). Ger { ratt, bedomning }. */
  function ordSvar(valtId, rattId) {
    const ratt = typeof valtId === 'string' && valtId !== '' && valtId === rattId;
    return { ratt, bedomning: ratt ? 'kunde' : 'kundeinte' };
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
      appversion: x.recept && typeof x.recept === 'object' && x.recept.version !== undefined ? x.recept.version : undefined,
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

  // --- I11: ord-tecken visar alla fyra alternativen samtidigt i ett 2x2-rutnät (TeckenRutnat). ---
  /** Bokstäverna på rutorna, i rutnatsRutors ordning: A uppe vänster, B uppe höger, C nere vänster, D nere höger. */
  const RUTNAT_BOKSTAVER = Object.freeze(['A', 'B', 'C', 'D']);
  /** Paus (s) efter tecknet innan det börjar om i rutan. */
  const RUTNAT_PAUS = 0.6;
  /** Förskjutning (s) mellan rutornas första start: A börjar direkt, sedan B, C och D. */
  const RUTNAT_FORSKJUTNING = 0.6;

  /** rutnatsAlternativ(alternativ) -> [{ id, ruta, bokstav, etikett }] en post per alternativ (högst fyra).
   *  Ruta i får bokstaven RUTNAT_BOKSTAVER[i] och svarsknappen 'Tecken ' + bokstaven. */
  function rutnatsAlternativ(alternativ) {
    return (Array.isArray(alternativ) ? alternativ : []).slice(0, 4).map((id, i) => ({
      id, ruta: i, bokstav: RUTNAT_BOKSTAVER[i], etikett: 'Tecken ' + RUTNAT_BOKSTAVER[i],
    }));
  }

  /** loopTid(t, total, paus) -> tiden i tecknet när det spelas i loop: 0..total, sedan stilla under paus. */
  function loopTid(t, total, paus = RUTNAT_PAUS) {
    const tot = Number.isFinite(total) && total > 0 ? total : 0;
    const varv = tot + Math.max(0, paus);
    if (!(varv > 0) || !Number.isFinite(t) || t <= 0) return 0;
    return Math.min(tot, t % varv);
  }

  /** rutnatsLista(alternativ, tidslinje, t, val) -> listan till TeckenRutnat.visa: { tl, t, val } per ruta
   *  (null när tecknet saknar tidslinje). Alla fyra tecknar i loop med loopTid, med förskjuten start:
   *  en ruta står i tecknets början tills det är dess tur. */
  function rutnatsLista(alternativ, tidslinje, t, val) {
    return rutnatsAlternativ(alternativ).map((a) => {
      const tl = typeof tidslinje === 'function' ? tidslinje(a.id) : null;
      const v = typeof val === 'function' ? val(a.id) : val;
      return tl ? { tl, t: loopTid(t - a.ruta * RUTNAT_FORSKJUTNING, tl.total), val: Object.assign({}, v || {}) } : null;
    });
  }

  // --- I11: förstoring av en ruta. Knappen och rubriken nämner bara bokstaven, aldrig ordet. ---
  /** Farten (gånger inställningens fart) när Långsamt spelar tecknet i förstoringen. */
  const LANGSAM_FART = 0.5;

  /** forstoringsEtikett(bokstav) -> 'Förstora tecken A'. Avslöjar inte svaret. */
  function forstoringsEtikett(bokstav) {
    return 'Förstora tecken ' + bokstav;
  }

  /** forstoringsKnappar(alternativ) -> [{ ruta, bokstav, etikett }] en förstoringsknapp per ruta. */
  function forstoringsKnappar(alternativ) {
    return rutnatsAlternativ(alternativ).map((a) => ({ ruta: a.ruta, bokstav: a.bokstav, etikett: forstoringsEtikett(a.bokstav) }));
  }

  /** prickarSyns({ webgl, visat, rutnat }) -> true när feedbackprickarna ska synas: med WebGL och
   *  antingen ett tecken i figuren eller rutnätet (ord-tecken) på skärmen. */
  function prickarSyns(d) {
    const x = d || {};
    return !!x.webgl && (!!x.visat || !!x.rutnat);
  }

  // --- I11: svar med tryck på bilden, och mindre rörelse i rutnätet. ---
  /** Mediefrågan för minskad rörelse. */
  const MINSKAD_RORELSE = '(prefers-reduced-motion: reduce)';

  /** minskadRorelse(fonster) -> true när användaren vill ha minskad rörelse (matchMedia). */
  function minskadRorelse(fonster) {
    const w = fonster || (typeof window !== 'undefined' ? window : null);
    try {
      return !!(w && typeof w.matchMedia === 'function' && w.matchMedia(MINSKAD_RORELSE).matches);
    } catch (e) {
      return false;
    }
  }

  /** rutnatsListaStilla(alternativ, tidslinje, spelad, t, val) -> listan till TeckenRutnat.visa med
   *  minskad rörelse: ingen ruta loopar. Ruta spelad visar tecknet en gång (t, högst total), övriga står
   *  stilla i början (t = 0). spelad = -1: alla står stilla. */
  function rutnatsListaStilla(alternativ, tidslinje, spelad, t, val) {
    return rutnatsAlternativ(alternativ).map((a) => {
      const tl = typeof tidslinje === 'function' ? tidslinje(a.id) : null;
      if (!tl) return null;
      const v = typeof val === 'function' ? val(a.id) : val;
      const tot = Number.isFinite(tl.total) && tl.total > 0 ? tl.total : 0;
      const tid = a.ruta === spelad && Number.isFinite(t) && t > 0 ? Math.min(tot, t) : 0;
      return { tl, t: tid, val: Object.assign({}, v || {}) };
    });
  }

  /** enGangKlar(t, total) -> true när tecknet har spelats färdigt en gång (slingan kan stanna). */
  function enGangKlar(t, total) {
    if (!(Number.isFinite(total) && total > 0)) return true;
    return Number.isFinite(t) && t >= total;
  }

  /** svarsMarkering(alternativ, valtId, rattId) -> [{ ruta, bokstav, markering }] efter svaret:
   *  'ratt' (grön) på rätt ruta, 'fel' (röd) på den valda rutan om den var fel, annars null. */
  function svarsMarkering(alternativ, valtId, rattId) {
    return rutnatsAlternativ(alternativ).map((a) => ({
      ruta: a.ruta, bokstav: a.bokstav,
      markering: a.id === rattId ? 'ratt' : a.id === valtId ? 'fel' : null,
    }));
  }

  // --- L6: recepten hämtas per ämne. Sidan hämtar inte data/tecken.json vid start. ---
  const RECEPT_ALLA = 'tecken.json';
  const RECEPT_KATEGORI = 'kategorier/';
  const ORDFREKVENS = 'ordfrekvens.json';
  const ettObjekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

  /** Filen (relativt datamappen) som hör till ämnet, eller null för ett ogiltigt id. */
  function kategoriFil(id) {
    return typeof id === 'string' && /^[a-z0-9-]+$/.test(id) ? RECEPT_KATEGORI + id + '.json' : null;
  }

  /**
   * skapaLaddare({ hamta, bas }) -> { recept, laddaKategori(id), laddaAlla(), laddad(id), hamtade }
   * hamta(url) ger en tolkad JSON eller kastar. recept är ett och samma objekt som fylls på.
   * Går ämnets fil inte att hämta (offline, saknas, trasigt svar) hämtas data/tecken.json i
   * stället och då räknas alla ämnen som laddade. Kastar bara när även reservvägen misslyckas.
   */
  function skapaLaddare({ hamta, bas = '../data/' } = {}) {
    const recept = {};
    const hamtade = [];
    const lofte = new Map();
    const klara = new Set();
    let allt = false;
    const hamtaJson = async (fil) => {
      hamtade.push(bas + fil);
      const j = await hamta(bas + fil);
      if (!ettObjekt(j)) throw new Error('Oväntat innehåll i ' + fil);
      return j;
    };
    async function hamtaAlla() {
      Object.assign(recept, await hamtaJson(RECEPT_ALLA));
      allt = true;
    }
    async function las(id) {
      const fil = kategoriFil(id);
      if (fil) {
        try { Object.assign(recept, await hamtaJson(fil)); klara.add(id); return; } catch (e) { /* reservväg */ }
      }
      await hamtaAlla();
    }
    function laddaKategori(id) {
      if (allt) return Promise.resolve(recept);
      if (!lofte.has(id)) {
        lofte.set(id, las(id).then(() => recept, (e) => { lofte.delete(id); throw e; }));
      }
      return lofte.get(id);
    }
    function laddaAlla() {
      if (allt) return Promise.resolve(recept);
      if (!lofte.has(null)) lofte.set(null, hamtaAlla().then(() => recept, (e) => { lofte.delete(null); throw e; }));
      return lofte.get(null);
    }
    const laddad = (id) => allt || klara.has(id);
    return { recept, laddaKategori, laddaAlla, laddad, hamtade };
  }

  /**
   * starta({ hamta, bas, text }) -> Promise<{ omfang, granskning, recept, tecken, amnen, kategorier,
   *     sparat, forsta, valda, laddare, laddad(id), valj(id), laddaAktiva() }>
   * Hämtar bara omfang.json och granskning.json, bygger ämneslistan ur omfang.json
   * (kategorier[].tecken) och hämtar sedan receptfilerna för de valda ämnena.
   * text är det sparade värdet under NYCKEL (null = första besöket: alla ämnen valda).
   * Lådorna rörs inte: sparat.lador är exakt det som lästes, även för tecken i ämnen som
   * inte är laddade (L9). Utan kategorier i omfang.json hämtas data/tecken.json i stället.
   * valj(id) lägger ämnet bland de valda och hämtar dess recept; laddaAktiva() hämtar de
   * valda ämnen som ännu inte är laddade. I smart läge (sparat.smart) gäller det alla ämnen, och då hämtas
   * också pl.frekvens ur ordfrekvens.json. Går den inte att hämta blir ordningen bara lätt till svår.
   */
  async function starta({ hamta, bas = '../data/', text = null } = {}) {
    const lasa = async (fil, reserv) => { try { return await hamta(bas + fil); } catch (e) { return reserv; } };
    const [omfangRå, granskning] = await Promise.all([lasa('omfang.json', {}), lasa('granskning.json', null)]);
    const omfang = ettObjekt(omfangRå) ? omfangRå : {};
    const laddare = skapaLaddare({ hamta, bas });
    const recept = laddare.recept;
    const sparat = tolkaSparat(text);
    const forsta = text === null || text === undefined;

    const ur = {};
    for (const k of Array.isArray(omfang.kategorier) ? omfang.kategorier : []) {
      if (k && Array.isArray(k.tecken)) for (const t of k.tecken) if (typeof t === 'string') ur[t] = {};
    }
    let teckenKarta = ur; // id -> {}: tecknen ur omfang.json, utan recept
    if (!Object.keys(ur).length) { await laddare.laddaAlla(); teckenKarta = recept; }
    const tecken = teckenMedNiva(teckenKarta, omfang);

    const lista = amnen(tecken, omfang);
    const kategorier = lista.map((a) => a.id);
    const valda = new Set(forsta ? kategorier : sparat.valda);
    sparat.valda = kategorier.filter((k) => valda.has(k));

    const att = () => kategorier.filter((k) => (sparat.smart || valda.has(k)) && !laddare.laddad(k));
    async function laddaFrekvens() {
      if (!sparat.smart || pl.frekvens) return;
      const d = await lasa(ORDFREKVENS, null);
      if (d && ettObjekt(d.zipf)) pl.frekvens = d.zipf;
    }
    const laddaAktiva = () => Promise.all([laddaFrekvens(), ...att().map((k) => laddare.laddaKategori(k))]).then(() => recept);
    const pl = {
      omfang, granskning, recept, tecken, teckenKarta, amnen: lista, kategorier, sparat, forsta, valda, laddare,
      laddad: (id) => laddare.laddad(id),
      valj: (id) => { valda.add(id); return laddare.laddaKategori(id); },
      laddaAktiva, frekvens: null,
    };
    await laddaAktiva();
    return pl;
  }

  const PluggSkarm = {
    kategoriFil, skapaLaddare, starta,
    MINSKAD_RORELSE, minskadRorelse, rutnatsListaStilla, enGangKlar, svarsMarkering,
    LANGSAM_FART, forstoringsEtikett, forstoringsKnappar, prickarSyns,
    RUTNAT_BOKSTAVER, RUTNAT_PAUS, RUTNAT_FORSKJUTNING, rutnatsAlternativ, loopTid, rutnatsLista,
    feedbackIndata, feedbackMal, sparaTeckenFeedback,
    receptMedKategori, riktningUtanWebGL,
    arIgnoreradNyckel, tolkaKortnyckel, riktningIOmgang, ordSvar,
    NIVANAMN, nivaGrupp, teckenMedNiva, lattaForst,
    NYCKEL, OVRIGT, OMGANG, teckenMedKategori, amnen, raknaPerKategori, omgangText, kortRaknare, tolkaSparat, sparatTillText,
    kortForTecken, omgang, svagaste, behoverPaus, uppdateraLador, kandaKort, vilandeKort,
    antalKan, VANTA_FEL, VANTA_NYTT, VANTA_VISAT, MAX_INLARNING, nyttPass, nastaKort, visaIPass, svaraIPass, riktningIPass,
  };
  root.PluggSkarm = PluggSkarm;
  if (typeof module !== 'undefined' && module.exports) module.exports = PluggSkarm;
})(typeof window !== 'undefined' ? window : globalThis);
