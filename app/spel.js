/**
 * Spellogik för Passa tecknet (H1, läget Förstå), sällskapsspelet runt en mobil.
 * Läget Förstå är klart för de tecken som finns: tecknen dras ur en blandad kortlek (G3),
 * och felsvaren väljs efter likhet i handform, läge, riktning och kategori (G5).
 * J1: varje tecken får en nivå ur data/omfang.json (nivaer + kategorier), och kortleken i Förstå
 * börjar med de lägsta nivåerna. Kända begränsningar: alla recept är ogranskade utkast. Trappan i backloggen
 * (räddning, pekningar, ja/nej, munnen …) följer inte exakt nivaer i omfang.json; nivåerna är ett
 * utkast som produktägaren och döva granskare ska bekräfta.
 * J2: spelaren väljer nivå. Nivån styr fart, vinkel, tecknare och hur lika felsvaren är (SVARIGHET,
 * svarighetForNiva), och leken innehåller bara tecken upp till nivån (alla om färre än 4 matchar).
 * Svårighetsvärdena är utkast som ska justeras efter provspel (J5).
 * G1 (första delen): bomben. En dold stubin lottas inom nivåns intervall (SVARIGHET.stubinMin/Max, ms)
 * och tickar medan mobilen går runt, även på passa-skärmen. Tiden injiceras (nu i ms), så logiken är
 * testbar. Den som håller mobilen när bomben smäller förlorar ett liv (3 som standard); den som har
 * 0 liv är ute och hoppas över i turordningen. Spelet slutar när högst en spelare har liv kvar
 * (solo: när liven är slut) eller när rundorna är slut. bomb: false ger spelet utan bomb.
 * G1 (klar): frikort och sparad match. Varje spelare har frikort (1 som standard, 0 stänger av).
 * anvandFrikort hoppar över ett svårt tecken utan poäng och skickar mobilen vidare medan stubinen
 * tickar. sparaSpel ger ett rent JSON-objekt med bomben pausad, och laddaSpel bygger upp spelet igen
 * (G8 sparar det i mobilen). G2: pulsIntervall styr den synliga pulsen i kanten och vibrationen.
 * Felsvaren är bara spellogik; teckenrecepten är fortfarande ogranskade utkast.
 * Ren logik utan DOM, så att den går att testa i Node.
 * Sätter root.PassaSpel i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  /** Seedbar slumpgenerator (mulberry32). Returnerar en funktion med värden i [0,1). */
  function skapaSlump(fro) {
    let s = (fro >>> 0) || 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Hur lika två recept är: handform (+2), kontakt/läge (+1), riktning (+1),
   * och samma kategori (+1) om båda kategorierna är kända. Symmetrisk.
   */
  function likhet(a, b, ka, kb) {
    let p = 0;
    if (a.form === b.form) p += 2;
    const sa = a.start || {}, sb = b.start || {};
    if (sa.kontakt || sb.kontakt) {
      if (sa.kontakt === sb.kontakt) p += 1;
    } else if (sa.lage !== undefined && sa.lage === sb.lage) {
      p += 1;
    }
    if ((a.rikt !== undefined || b.rikt !== undefined) && JSON.stringify(a.rikt) === JSON.stringify(b.rikt)) p += 1;
    if (ka != null && kb != null && ka === kb) p += 1;
    return p;
  }

  /** Gör om data/omfang.json till {teckenId: kategoriId}. Kartan saknar prototyp. */
  function kategoriKarta(omfang) {
    const karta = Object.create(null);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    for (const k of kat) {
      if (!k || typeof k.id !== 'string' || !Array.isArray(k.tecken)) continue;
      for (const t of k.tecken) {
        if (typeof t === 'string' && !Object.prototype.hasOwnProperty.call(karta, t)) karta[t] = k.id;
      }
    }
    return karta;
  }

  /** Kategorin för ett tecken, eller null. Läser bara egna nycklar (så att t.ex. 'toString' inte slår igenom). */
  function kategoriFor(kategorier, id) {
    return kategorier && Object.prototype.hasOwnProperty.call(kategorier, id) ? kategorier[id] : null;
  }

  /** Nivåerna ur omfang.json i stigande ordning. Ogiltiga poster hoppas över. */
  function sorteradeNivaer(omfang) {
    const n = omfang && Array.isArray(omfang.nivaer) ? omfang.nivaer : [];
    return n.filter((x) => x && Number.isFinite(x.niva) && Array.isArray(x.kategorier))
      .slice().sort((a, b) => a.niva - b.niva);
  }

  /**
   * J1: lägsta nivå vars kategorier innehåller tecknet, som {niva, kategori, kategoriId}, annars null.
   * Kategoriordningen inom nivån följer omfang.json. Inget hårdkodas.
   */
  function nivaForTecken(omfang, id) {
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    const perId = Object.create(null);
    for (const k of kat) if (k && typeof k.id === 'string') perId[k.id] = k;
    for (const n of sorteradeNivaer(omfang)) {
      for (const kid of n.kategorier) {
        const k = Object.prototype.hasOwnProperty.call(perId, kid) ? perId[kid] : null;
        if (k && Array.isArray(k.tecken) && k.tecken.includes(id)) {
          return { niva: n.niva, kategori: typeof k.namn === 'string' ? k.namn : k.id, kategoriId: k.id };
        }
      }
    }
    return null;
  }

  /** J1: de id:n (i given ordning) som har en nivå <= maxNiva. Tecken utan nivå tas inte med. */
  function teckenTillNiva(omfang, idn, maxNiva) {
    return (Array.isArray(idn) ? idn : []).filter((id) => {
      const n = nivaForTecken(omfang, id);
      return n !== null && n.niva <= maxNiva;
    });
  }

  /** Text för facit/svarsvyn: 'Nivå N · Kategori' eller 'Nivå saknas'. */
  function nivaText(omfang, id) {
    const n = nivaForTecken(omfang, id);
    return n ? `Nivå ${n.niva} · ${n.kategori}` : 'Nivå saknas';
  }

  /** Stabil sortering på nivå (lägst först, tecken utan nivå sist). Returnerar en ny lista. */
  function sorteraPaNiva(omfang, idn) {
    return idn.map((id, i) => {
      const n = nivaForTecken(omfang, id);
      return { id, i, n: n ? n.niva : Infinity };
    }).sort((a, b) => a.n - b.n || a.i - b.i).map((x) => x.id);
  }

  /** Fisher–Yates med given slump. Ändrar listan och returnerar den. */
  function blanda(lista, slump) {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(slump() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }

  /** A11: receptets ord och synonymer i gemener (utan blanksteg i kanterna). Tom lista utan recept. */
  function ordOchSynonymer(r) {
    if (!r || typeof r !== 'object') return [];
    const lista = [r.ord].concat(Array.isArray(r.synonymer) ? r.synonymer : []);
    return lista.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().toLowerCase());
  }

  /** A11: sant när två recept delar ett ord eller en synonym (skiftläge spelar ingen roll). */
  function delarOrd(a, b) {
    const m = new Set(ordOchSynonymer(a));
    return ordOchSynonymer(b).some((x) => m.has(x));
  }

  /**
   * Alla felsvar sorterade efter likhet med rätt svar (sjunkande), lika likhet i slumpordning.
   * A11: ett felsvar som delar ord eller synonym med det rätta svaret tas inte med.
   */
  function rangordnaFelsvar(recept, ratt, slump, kategorier) {
    const kr = kategoriFor(kategorier, ratt);
    return Object.keys(recept).filter((id) => id !== ratt && !delarOrd(recept[ratt], recept[id]))
      .map((id) => ({ id, l: likhet(recept[ratt], recept[id], kr, kategoriFor(kategorier, id)), r: slump() }))
      .sort((x, y) => y.l - x.l || x.r - y.r);
  }

  /**
   * Väljer antal alternativ: rätt svar plus antal-1 felsvar, i blandad ordning.
   * J2: likhet (0–1) väljer ett fönster i listan med felsvar (mest lika först). likhet=1 ger de
   * mest lika, likhet=0 de minst lika.
   * L4: med kända kategorier kommer minst två av tre felsvar ur samma kategori som rätt svar, på alla
   * nivåer. Annars räcker det att ana vad tecknet handlar om, och med bara ett sådant felsvar skulle
   * orden själva peka ut svaret. Fönstret gäller då inom kategorin. Från halva likheten väljs det
   * sista felsvaret efter tecknets utseende: det mest lika som är kvar, oavsett kategori.
   */
  function valjAlternativ(recept, ratt, slump, antal = 4, kategorier = null, likhetsGrad = 1) {
    const rang = rangordnaFelsvar(recept, ratt, slump, kategorier);
    const k = Math.max(0, antal - 1);
    const l = Number.isFinite(likhetsGrad) ? Math.min(1, Math.max(0, likhetsGrad)) : 1;
    const fonster = (lista, n) => {
      const start = Math.round((1 - l) * Math.max(0, lista.length - n));
      return lista.slice(start, start + n);
    };
    const kr = kategoriFor(kategorier, ratt);
    const samma = kr === null ? [] : rang.filter((x) => kategoriFor(kategorier, x.id) === kr);
    const valda = fonster(samma, l < 0.5 ? k : Math.max(0, k - 1));
    const kvar = rang.filter((x) => !valda.includes(x));
    const fyll = k - valda.length;
    // Utan kategori gäller fönstret alla felsvar, som före L4.
    valda.push(...(samma.length && l >= 0.5 ? kvar.slice(0, fyll) : fonster(kvar, fyll)));
    return blanda(valda.map((x) => x.id).concat([ratt]), slump);
  }

  /**
   * J2: svårighet vid lägsta och högsta nivån. Mellan dem interpoleras över nivåns plats i
   * omfang.json, så att tabellen följer nivåerna utan att hårdkoda antalet. Utkast (J5).
   * tecknare: alltid 'blandad' (K3): tecknaren byts för varje tecken på alla nivåer.
   */
  // S4: stubinMin och stubinMax gäller första rundan. Sedan blir stubinen kortare (rundFaktor).
  const SVARIGHET_LAG = Object.freeze({ fart: 0.75, vinkel: 0, likhet: 0, stubinMin: 32000, stubinMax: 58000 });
  const SVARIGHET_HOG = Object.freeze({ fart: 1.25, vinkel: 35, likhet: 1, stubinMin: 20000, stubinMax: 39000 });
  const RUND_KORTARE = 0.85, RUND_MINST = 0.45;
  /** S4: hur lång stubinen är i runda n (1, 2 …) jämfört med första rundan. 15 procent kortare per runda, ner till 45 procent. */
  function rundFaktor(n) { return Math.max(RUND_MINST, RUND_KORTARE ** Math.max(0, (n | 0) - 1)); }
  /** S4: matchens runda. En runda slutar när bomben smäller. */
  function rundNr(spel) { return 1 + (spel && Number.isInteger(spel.smallar) && spel.smallar > 0 ? spel.smallar : 0); }
  const RESERV_NIVAER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const avrunda = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

  /** Tabell [{niva, fart, vinkel, tecknare, likhet}] sorterad på nivå, för nivåerna i omfang. */
  function svarighetTabell(omfang) {
    const sorterade = sorteradeNivaer(omfang).map((n) => n.niva);
    const nivaer = sorterade.length ? sorterade : RESERV_NIVAER;
    const n = nivaer.length;
    return Object.freeze(nivaer.map((niva, i) => {
      const a = n > 1 ? i / (n - 1) : 0;
      return Object.freeze({
        niva,
        fart: avrunda(SVARIGHET_LAG.fart + a * (SVARIGHET_HOG.fart - SVARIGHET_LAG.fart), 3),
        vinkel: Math.round(SVARIGHET_LAG.vinkel + a * (SVARIGHET_HOG.vinkel - SVARIGHET_LAG.vinkel)),
        tecknare: 'blandad', // K3: ny tecknare för varje tecken på alla nivåer
        likhet: avrunda(SVARIGHET_LAG.likhet + a * (SVARIGHET_HOG.likhet - SVARIGHET_LAG.likhet), 3),
        // G1: stubinens intervall i ms (utkast, J5).
        stubinMin: Math.round(SVARIGHET_LAG.stubinMin + a * (SVARIGHET_HOG.stubinMin - SVARIGHET_LAG.stubinMin)),
        stubinMax: Math.round(SVARIGHET_LAG.stubinMax + a * (SVARIGHET_HOG.stubinMax - SVARIGHET_LAG.stubinMax)),
      });
    }));
  }

  /** Standardtabellen, byggd ur data/omfang.json i Node (i webbläsaren reservnivåerna 1–10). */
  let SVARIGHET = svarighetTabell(null);
  try {
    if (typeof require === 'function' && typeof module !== 'undefined') {
      SVARIGHET = svarighetTabell(require('../data/omfang.json'));
    }
  } catch (e) { /* behåll reserven */ }

  /**
   * Svårigheten {fart, vinkel, tecknare, likhet} för en nivå. Saknas nivån i omfang används
   * närmaste nivå (lägre vid lika avstånd). Ogiltig nivå ger lägsta nivån. Fryst objekt.
   */
  function svarighetForNiva(niva, omfang) {
    const tabell = omfang ? svarighetTabell(omfang) : SVARIGHET;
    const n = Number(niva);
    let rad = tabell[0];
    if (niva !== null && niva !== '' && Number.isFinite(n)) {
      for (const r of tabell) if (Math.abs(r.niva - n) < Math.abs(rad.niva - n)) rad = r;
    }
    return Object.freeze({
      niva: rad.niva, fart: rad.fart, vinkel: rad.vinkel, tecknare: rad.tecknare, likhet: rad.likhet,
      stubinMin: rad.stubinMin, stubinMax: rad.stubinMax,
    });
  }

  /** Namnlista till spelare: trimmar, tar bort tomma, högst 8, dubletter får suffix. */
  function skapaSpelare(namn) {
    const rena = (Array.isArray(namn) ? namn : []).map((n) => String(n == null ? '' : n).trim()).filter((n) => n).slice(0, 8);
    if (!rena.length) rena.push('Spelare 1');
    const anvanda = new Set();
    return rena.map((n) => {
      let namnet = n, k = 2;
      while (anvanda.has(namnet)) namnet = `${n} ${k++}`;
      anvanda.add(namnet);
      return { namn: namnet, poang: 0, svit: 0, ratt: 0 };
    });
  }

  /** M6: tidsgränsens tre lägen. Ogiltigt värde (eller null) ger 'vanlig'. */
  const TIDSGRANSER = Object.freeze(['av', 'vanlig', 'mer']);
  const TIDSGRANS_NYCKEL = 'passa-tecknet-tidsgrans';
  function tolkaTidsgrans(v) { return TIDSGRANSER.includes(v) ? v : 'vanlig'; }
  /** M6: sparar valet (som sorten, i localStorage). Utan lagring gäller valet bara nu. */
  function sparaTidsgrans(lagring, v) {
    try { if (lagring) lagring.setItem(TIDSGRANS_NYCKEL, tolkaTidsgrans(v)); } catch (e) { /* ingen lagring */ }
  }
  function laddaTidsgrans(lagring) {
    try { return tolkaTidsgrans(lagring ? lagring.getItem(TIDSGRANS_NYCKEL) : null); } catch (e) { return 'vanlig'; }
  }

  /** Nytt spel. `rundor` är antal frågor per spelare. */
  function nyttSpel({ recept, slump = Math.random, rundor = 10, spelare, kategorier = null, omfang = null, niva = null, liv = 3, bomb = true, tidsgrans = null, frikort = 1, nivaPerSpelare = null, statistikLagring = undefined }) {
    // M6 (WCAG 2.2.1): tidsgränsen kan stängas av ('av' ger bomb: null) eller förlängas ('mer' = dubbel stubin).
    const grans = tolkaTidsgrans(tidsgrans);
    if (grans === 'av') bomb = false;
    const lista = skapaSpelare(spelare);
    // G7: nivågrupp per spelare (Lätt/Medel/Svår). Utan listan gäller den gemensamma nivån.
    const perSpelare = Array.isArray(nivaPerSpelare) && nivaPerSpelare.length > 0;
    if (perSpelare) lista.forEach((sp, i) => { sp.grupp = giltigGrupp(nivaPerSpelare[i]); });
    const startFrikort = tolkaFrikort(frikort);
    for (const sp of lista) sp.frikort = startFrikort;
    const startLiv = Number.isFinite(Number(liv)) && Number(liv) >= 1 ? Math.floor(Number(liv)) : 3;
    if (bomb) for (const sp of lista) { sp.liv = startLiv; sp.ute = false; }
    const harNiva = niva !== null && niva !== undefined && niva !== '' && Number.isFinite(Number(niva));
    const spel = {
      niva: harNiva ? Number(niva) : null,
      svarighet: harNiva ? svarighetForNiva(Number(niva), omfang) : null,
      recept, slump, kategorier: kategorier || null, omfang: omfang || null, lek: [], runda: 0, poang: 0, svit: 0, rundor, fraga: null, klart: false, forra: null,
      spelare: lista, tur: 0, totalt: rundor * lista.length,
      // G1: bomben. stubin = lottad längd (ms), startad = när den senast startades, kvar = ms kvar vid start.
      bomb: bomb ? { stubin: null, startad: null, kvar: null } : null,
      liv: bomb ? startLiv : null, haller: 0, frikort: startFrikort,
      tidsgrans: bomb ? grans : 'av',
      nivaPerSpelare: perSpelare,
      // N1: lagring för statistiken (undefined = localStorage om den finns, null = ingen lagring).
      statistikLagring,
    };
    if (perSpelare) sattNivaForTur(spel);
    return spel;
  }

  /** G7: sätter spel.niva och svårigheten från gruppen hos spelaren på tur. */
  function sattNivaForTur(spel) {
    if (!spel || !spel.nivaPerSpelare) return;
    const sp = spel.spelare[spel.tur];
    if (!sp) return;
    const nivaer = spel.omfang && Array.isArray(spel.omfang.nivaer) ? spel.omfang.nivaer : null;
    const niva = nivaForGrupp(sp.grupp, nivaer).start;
    spel.niva = niva;
    spel.svarighet = svarighetForNiva(niva, spel.omfang);
  }

  /** G1: antal frikort per spelare. 0 stänger av; ogiltigt eller negativt ger 1. */
  function tolkaFrikort(v) {
    const n = Number(v);
    return v !== null && v !== '' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1;
  }

  /**
   * G1: frikort. Hoppar över aktuell obesvarad fråga utan poäng; rätt, fel och svit ändras inte.
   * Turen går vidare som vid passa och bomben tickar vidare (stubinen nollställs inte).
   * Returnerar { hoppade: true, kvar } eller null (slut, inga frikort eller ingen öppen fråga).
   */
  function anvandFrikort(spel) {
    if (!spel || spel.klart || arSlut(spel)) return null;
    const f = spel.fraga;
    if (!f || f.svarat !== null) return null;
    const sp = spel.spelare[f.spelare];
    if (!sp || !(sp.frikort > 0)) return null;
    sp.frikort -= 1;
    f.svarat = '';
    f.hoppad = true;
    missat(spel);
    passa(spel);
    return { hoppade: true, kvar: sp.frikort };
  }

  /** G1/G8: versionen på sparat data. Höjs när formatet ändras. */
  const SPARVERSION = 1;

  const arTal = (x) => typeof x === 'number' && Number.isFinite(x);

  /**
   * G1/G8: sparar spelet som ett rent JSON-objekt. Bomben sparas pausad (kvar räknas vid tiden nu).
   * Recept, slump, kategorier och funktioner tas inte med.
   */
  function sparaSpel(spel, nu) {
    const f = spel.fraga;
    const b = spel.bomb;
    const kvar = b ? bombKvar(spel, nu) : null;
    return {
      version: SPARVERSION,
      spelare: spel.spelare.map((s) => ({
        namn: s.namn, poang: s.poang, svit: s.svit, ratt: s.ratt,
        liv: s.liv === undefined ? null : s.liv, ute: !!s.ute, frikort: s.frikort | 0, turer: s.turer | 0,
        ...(spel.nivaPerSpelare && s.grupp ? { grupp: s.grupp } : {}),
        // L1: spelarens lek sparas så att trappan fortsätter där matchen pausades.
        ...(spel.nivaPerSpelare && Array.isArray(s.lek) ? { lek: s.lek.slice() } : {}),
      })),
      tur: spel.tur, haller: spel.haller, runda: spel.runda, rundor: spel.rundor, niva: spel.niva,
      liv: spel.liv, frikort: spel.frikort === undefined ? 1 : spel.frikort, klart: !!spel.klart,
      lek: Array.isArray(spel.lek) ? spel.lek.slice() : [],
      ...(Array.isArray(spel.missade) && spel.missade.length ? { missade: spel.missade.slice() } : {}),
      fraga: f ? {
        tecken: f.tecken, alternativ: f.alternativ.slice(), spelare: f.spelare,
        svarat: f.svarat, seIgen: !!f.seIgen,
      } : null,
      bomb: b ? { stubin: b.stubin, kvar: b.stubin === null ? null : kvar, startad: null } : null,
      tidsgrans: b ? tolkaTidsgrans(spel.tidsgrans) : 'av',
      ...(b && spel.smallar ? { smallar: spel.smallar } : {}),
      ...(!f && Number.isInteger(spel.forraSpelare) ? { forraSpelare: spel.forraSpelare } : {}),
    };
  }

  /**
   * G1/G8: bygger upp ett sparat spel. ctx = { recept, slump, kategorier, omfang }.
   * Ger null om versionen är fel eller datat trasigt. Saknas frågans tecken eller alternativ i recepten
   * (rundsorter med ord eller påhittade id:n) släpps frågan (fraga = null) men matchen behålls.
   * Bomben är pausad; den startar med startaBomb. Slumpen tas ur ctx, så nya frågor får vara nya.
   */
  function laddaSpel(data, ctx = {}) {
    try {
      const recept = ctx && ctx.recept;
      if (!recept || typeof recept !== 'object') return null;
      if (!data || typeof data !== 'object' || data.version !== SPARVERSION) return null;
      const sl = data.spelare;
      if (!Array.isArray(sl) || !sl.length || sl.length > 8) return null;
      const harBomb = !!data.bomb;
      for (const s of sl) {
        if (!s || typeof s.namn !== 'string' || !s.namn) return null;
        if (![s.poang, s.svit, s.ratt, s.frikort].every((x) => arTal(x) && x >= 0)) return null;
        if (harBomb && !(arTal(s.liv) && s.liv >= 0)) return null;
      }
      const n = sl.length;
      if (!Number.isInteger(data.tur) || data.tur < 0 || data.tur >= n) return null;
      if (!arTal(data.runda) || data.runda < 0 || !arTal(data.rundor) || data.rundor < 1) return null;
      const har = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(recept, id);
      let f = data.fraga;
      if (f !== null && f !== undefined) {
        if (typeof f !== 'object') return null;
        if (!Number.isInteger(f.spelare) || f.spelare < 0 || f.spelare >= n) return null;
        // Rundsorterna (Bokstavera, Vad säger, Pussla m.fl.) har ord eller påhittade id:n som tecken.
        // En fråga som inte går att bygga upp släpps; Fortsätt drar då en ny fråga.
        if (!har(f.tecken) || !Array.isArray(f.alternativ) || !f.alternativ.every(har)) f = null;
      } else {
        f = null;
      }
      if (harBomb) {
        const b = data.bomb;
        if (typeof b !== 'object' || !(b.stubin === null || (arTal(b.stubin) && b.stubin > 0))) return null;
        if (b.stubin !== null && !(arTal(b.kvar) && b.kvar >= 0)) return null;
      }
      const spel = nyttSpel({
        recept, slump: (ctx && ctx.slump) || Math.random, rundor: data.rundor, spelare: sl.map((s) => s.namn),
        kategorier: ctx.kategorier || null, omfang: ctx.omfang || null, niva: data.niva,
        liv: arTal(data.liv) ? data.liv : 3, bomb: harBomb, tidsgrans: data.tidsgrans, frikort: arTal(data.frikort) ? data.frikort : 1,
        nivaPerSpelare: sl.every((s) => typeof s.grupp === 'string') ? sl.map((s) => s.grupp) : null,
      });
      spel.spelare = sl.map((s) => {
        const sp = { namn: s.namn, poang: s.poang, svit: s.svit, ratt: s.ratt, frikort: Math.floor(s.frikort) };
        if (Number.isInteger(s.turer) && s.turer > 0) sp.turer = s.turer;
        if (harBomb) { sp.liv = Math.floor(s.liv); sp.ute = !!s.ute || sp.liv === 0; }
        if (spel.nivaPerSpelare) {
          sp.grupp = giltigGrupp(s.grupp);
          if (Array.isArray(s.lek)) sp.lek = s.lek.filter(har);
        }
        return sp;
      });
      spel.tur = data.tur;
      sattNivaForTur(spel);
      spel.haller = Number.isInteger(data.haller) && data.haller >= 0 && data.haller < n ? data.haller : data.tur;
      spel.runda = data.runda;
      if (harBomb && Number.isInteger(data.smallar) && data.smallar > 0) spel.smallar = data.smallar;
      spel.klart = !!data.klart;
      spel.lek = Array.isArray(data.lek) ? data.lek.filter(har) : [];
      if (Array.isArray(data.missade)) spel.missade = data.missade.filter(har);
      if (!f) {
        const g = data.fraga;
        if (g && g.svarat === null) {
          // Frågan var öppen: samma spelare får en ny, och den räknas inte två gånger.
          spel.forraSpelare = (g.spelare + n - 1) % n;
          spel.runda = Math.max(0, spel.runda - 1);
          const sp = spel.spelare[g.spelare];
          if (sp.turer > 0) sp.turer -= 1;
        } else if (g) spel.forraSpelare = g.spelare;
        else if (Number.isInteger(data.forraSpelare) && data.forraSpelare >= 0 && data.forraSpelare < n) spel.forraSpelare = data.forraSpelare;
      }
      spel.poang = spel.spelare.reduce((s, x) => s + x.poang, 0);
      spel.svit = spel.spelare[spel.tur].svit;
      spel.fraga = f ? {
        tecken: f.tecken, alternativ: f.alternativ.slice(), spelare: f.spelare,
        svarat: typeof f.svarat === 'string' ? f.svarat : null, seIgen: !!f.seIgen, svarighet: spel.svarighet,
      } : null;
      if (harBomb) spel.bomb = { stubin: data.bomb.stubin, kvar: data.bomb.stubin === null ? null : data.bomb.kvar, startad: null };
      return spel;
    } catch (e) {
      return null;
    }
  }

  /**
   * Ny fråga: nästa tecken ur en blandad kortlek. Alla tecken visas en gång innan något upprepas.
   * När en ny lek blandas och förra tecknet hamnar först flyttas det sist, så att samma tecken
   * aldrig kommer två gånger i rad (om det finns fler än ett tecken).
   * J1: med omfang sorteras den blandade leken stabilt på nivå (blandat inom samma nivå, utan nivå sist).
   * L1: med nivå per spelare gäller i stället lekForGrupp och trappa.
   * J2: med niva innehåller leken bara tecken med nivå <= niva (alla om färre än 4 matchar).
   * Felsvaren tas fortfarande ur alla recept.
   */
  function nastaFraga(spel) {
    if (arSlut(spel)) { spel.klart = true; return null; }
    spel.tur = nastaTur(spel);
    spel.haller = spel.tur;
    sattNivaForTur(spel);
    const forra = spel.fraga ? spel.fraga.tecken : null;
    // G7: med nivå per spelare har varje spelare en egen kortlek för sin nivå.
    const agare = spel.nivaPerSpelare ? spel.spelare[spel.tur] : spel;
    if (!Array.isArray(agare.lek)) agare.lek = [];
    if (!agare.lek.length) {
      let lek = spel.nivaPerSpelare ? lekForGrupp(spel, agare.grupp) : lekForNiva(spel);
      blanda(lek, spel.slump);
      if (spel.omfang) {
        lek = spel.nivaPerSpelare ? trappa(spel.omfang, lek, spel.rundor) : sorteraPaNiva(spel.omfang, lek);
        // Byt plats med nästa tecken så att nivåordningen störs så lite som möjligt.
        if (lek.length > 1 && lek[0] === forra) [lek[0], lek[1]] = [lek[1], lek[0]];
      } else if (lek.length > 1 && lek[0] === forra) lek.push(lek.shift());
      agare.lek = lek;
    }
    let tecken = agare.lek.shift();
    // Samma tecken två gånger i rad undviks även när en annan spelares lek gav förra tecknet.
    if (tecken === forra && agare.lek.length) { agare.lek.push(tecken); tecken = agare.lek.shift(); }
    const svarighet = spel.svarighet || null;
    spel.fraga = {
      tecken, alternativ: valjAlternativ(spel.recept, tecken, spel.slump, 4, spel.kategorier, svarighet ? svarighet.likhet : 1),
      svarat: null, spelare: spel.tur, seIgen: false, svarighet,
    };
    spel.svit = spel.spelare[spel.tur].svit;
    spel.runda += 1;
    const sp = spel.spelare[spel.tur];
    sp.turer = (sp.turer || 0) + 1;
    return spel.fraga;
  }

  /**
   * Ska tecknaren vara vänsterhänt i den här frågan? Handen växlar för varje spelare för sig, så att
   * alla ser båda även när antalet spelare är jämnt. Spelarna börjar på varsin hand: första höger.
   */
  function vansterhantFraga(spel) {
    const f = spel && spel.fraga;
    const sp = f && spel.spelare[f.spelare];
    if (!sp) return false;
    return (Math.max(1, sp.turer || 0) - 1 + f.spelare) % 2 === 1;
  }

  /** J2: tecknen som får vara med i leken för spelets nivå. */
  function lekForNiva(spel) {
    const alla = Object.keys(spel.recept);
    if (spel.niva === null || spel.niva === undefined || !spel.omfang) return alla;
    const valda = teckenTillNiva(spel.omfang, alla, spel.niva);
    return valda.length >= 4 ? valda : alla;
  }

  /**
   * L1/S5: tecknen för en spelares nivågrupp: från lägsta nivån upp till gruppens tak
   * (Lätt 1–3, Medel 1–6, Svår 1–10). Alla tecken om färre än 4 matchar.
   */
  function lekForGrupp(spel, grupp) {
    const alla = Object.keys(spel.recept);
    if (!spel.omfang) return alla;
    const valda = teckenTillNiva(spel.omfang, alla, nivaForGrupp(grupp, spel.omfang.nivaer).max);
    return valda.length >= 4 ? valda : alla;
  }

  /**
   * L1/S5: delar en blandad lek i matchlånga bitar (steg frågor) och sorterar varje bit på nivå.
   * Varje match är då ett urval ur hela spannet som börjar lätt och blir svårare.
   */
  function trappa(omfang, lek, steg) {
    const n = Math.max(1, Math.floor(steg) || 1);
    const ut = [];
    for (let i = 0; i < lek.length; i += n) ut.push(...sorteraPaNiva(omfang, lek.slice(i, i + n)));
    return ut;
  }

  /** "Se igen i halv fart": en gång per obesvarad fråga. Returnerar {fart:0.5} eller null. */
  function seIgen(spel) {
    const f = spel.fraga;
    if (!f || f.svarat !== null || f.seIgen) return null;
    f.seIgen = true;
    return { fart: 0.5 };
  }

  /**
   * Prövar frågan om man känner igen ett enskilt tecken? En udda-runda gäller handform eller läge, och
   * i meningsrundorna, Bokstavera och Hur många? är f.tecken inte ett tecken-id.
   */
  function provarTecken(f) {
    return !f.udda && !f.vadsager && !f.pussla && !f.fragaellerinte && !f.svaraitecken && !f.bokstavera && !f.hurmanga;
  }

  const MISSAT_OM = 2; // egna frågor emellan innan ett missat tecken kommer tillbaka
  const MISSAT_MAX = 2; // gånger det kan komma tillbaka per spelare och match

  /**
   * L5: ett tecken som blev fel, hoppades över eller avbröts av bomben kommer tillbaka till samma spelare
   * två frågor senare (tidigare om matchen snart är slut). Det hamnar också i spel.missade, som
   * slutskärmen visar, och bland dem som Pluggkort tar först.
   */
  function missat(spel) {
    const f = spel.fraga;
    if (!provarTecken(f)) return;
    if (!Array.isArray(spel.missade)) spel.missade = [];
    if (!spel.missade.includes(f.tecken)) spel.missade.push(f.tecken);
    const St = root.Statistik;
    if (St && typeof St.missa === 'function') { try { St.missa(spel.statistikLagring, f.tecken); } catch (e) { /* frivilligt */ } }
    if (!spel.nivaPerSpelare) return; // utan egen lek går det inte att styra vem som får tecknet
    const sp = spel.spelare[f.spelare];
    const kvar = spel.rundor - (sp.turer || 0);
    if (!Array.isArray(sp.lek) || kvar < 1) return;
    if (!sp.igen) sp.igen = {};
    if ((sp.igen[f.tecken] || 0) >= MISSAT_MAX) return;
    sp.igen[f.tecken] = (sp.igen[f.tecken] || 0) + 1;
    sp.lek.splice(Math.min(MISSAT_OM, kvar - 1), 0, f.tecken);
  }

  /**
   * L12: varje svar loggas lokalt med tid, sort, facit och valt svar, även i meningssorterna. f.sort sätts av
   * sidan; utan den gäller 'vanlig'. Inga namn sparas.
   */
  function loggaSvar(spel, f, valt, ratt) {
    const Lo = root.Larlogg;
    if (!Lo || typeof Lo.lagg !== 'function') return;
    const m = f.vadsager || f.pussla || f.svaraitecken || (f.fragaellerinte && f.fragaellerinte.mening && { mening: f.fragaellerinte.mening.id });
    const id = m ? m.mening : f.bokstavera ? f.bokstavera.ord : f.hurmanga ? f.hurmanga.tal : f.tecken;
    try { Lo.lagg(spel.statistikLagring, { var: 'spel', typ: f.sort || 'vanlig', id: String(id), valt: String(valt), ratt }); } catch (e) { /* loggen är frivillig */ }
  }

  /** Svara på aktuell fråga. Ett andra svar på samma fråga ignoreras (returnerar null). */
  function svara(spel, id) {
    const f = spel.fraga;
    if (!f || f.svarat !== null) return null;
    f.svarat = id;
    const ratt = id === f.tecken;
    const sp = spel.spelare[f.spelare];
    // S7: med två alternativ (Fråga eller inte?) är hälften rätt på en chansning, så rätt svar ger 1 poäng.
    const poang = ratt ? (f.seIgen || f.fragaellerinte ? 1 : 2) : 0;
    if (ratt) { sp.poang += poang; sp.svit += 1; sp.ratt += 1; } else sp.svit = 0;
    spel.poang = spel.spelare.reduce((s, x) => s + x.poang, 0);
    spel.svit = sp.svit;
    if (spel.runda >= spel.totalt) spel.klart = true;
    // N1: rätt/fel per tecken. Utan spel.statistikLagring används localStorage om den finns.
    const St = root.Statistik;
    if (provarTecken(f) && St && typeof St.registrera === 'function') {
      try { St.registrera(spel.statistikLagring, f.tecken, ratt); } catch (e) { /* statistik är frivillig */ }
    }
    loggaSvar(spel, f, id, ratt);
    if (!ratt) missat(spel);
    return { ratt, facit: f.tecken, poang };
  }

  function aktuellSpelare(spel) { return spel.spelare[spel.tur]; }

  /** Namnet på den som står på tur för nästa fråga, eller null om spelet är klart. */
  function nastaSpelare(spel) {
    if (arSlut(spel)) return null;
    return spel.spelare[nastaTur(spel)].namn;
  }

  /**
   * G1: index för nästa spelare i turordningen. Utan utslagna blir det 0,1,2,0,1,2 …
   * Spelare som är ute hoppas över. Är alla ute ges förra spelaren.
   * U8: forraSpelare gäller när en sparad fråga inte gick att bygga upp (laddaSpel), så att turen inte
   * börjar om hos den första spelaren.
   */
  function nastaTur(spel) {
    const n = spel.spelare.length;
    const forra = spel.fraga ? spel.fraga.spelare : Number.isInteger(spel.forraSpelare) ? spel.forraSpelare : -1;
    for (let k = 1; k <= n; k++) {
      const i = (((forra + k) % n) + n) % n;
      if (!spel.spelare[i].ute) return i;
    }
    return Math.max(0, forra);
  }

  /** G1: antal spelare som har liv kvar (alla om spelet saknar bomb). */
  function medLiv(spel) { return spel.spelare.filter((s) => !s.ute).length; }

  /**
   * G1: sant när spelet är slut: markerat klart, rundorna slut, eller (med bomb) högst en spelare
   * med liv kvar i flerspel och inga liv kvar i solospel.
   */
  function arSlut(spel) {
    if (spel.klart || spel.runda >= spel.totalt) return true;
    if (!spel.bomb) return false;
    const kvar = medLiv(spel);
    return spel.spelare.length > 1 ? kvar <= 1 : kvar === 0;
  }

  /** G1: lottar en ny stubin inom nivåns intervall med spelets slump. Returnerar längden i ms. */
  function lottaStubin(spel) {
    const s = spel.svarighet || svarighetForNiva(spel.niva, spel.omfang);
    // M6: Mer tid = dubbel stubin. S4: kortare för varje runda.
    const faktor = (spel.tidsgrans === 'mer' ? 2 : 1) * rundFaktor(rundNr(spel));
    const min = s.stubinMin * faktor, max = Math.max(s.stubinMin, s.stubinMax) * faktor;
    return Math.round(min + spel.slump() * (max - min));
  }

  /**
   * U22: byter tidsgräns mitt i en match (pausrutan). Mer tid förlänger också den stubin som redan
   * brinner, och Vanlig kortar den. Bomb av tar bort bomben och liven: alla är med igen och flest
   * poäng vinner. Slås bomben på igen får alla nya liv. Returnerar det valda läget.
   */
  function bytTidsgrans(spel, val, nu) {
    const ny = tolkaTidsgrans(val), forra = spel.bomb ? tolkaTidsgrans(spel.tidsgrans) : 'av';
    if (ny === forra) return ny;
    if (ny === 'av') {
      spel.bomb = null; spel.liv = null;
      for (const s of spel.spelare) { delete s.liv; delete s.ute; }
    } else if (forra === 'av') {
      spel.liv = 3;
      spel.bomb = { stubin: null, startad: null, kvar: null };
      for (const s of spel.spelare) { s.liv = spel.liv; s.ute = false; }
    } else if (spel.bomb.stubin !== null) {
      const b = spel.bomb, faktor = ny === 'mer' ? 2 : 0.5;
      b.kvar = Math.round(bombKvar(spel, nu) * faktor);
      b.stubin = Math.round(b.stubin * faktor);
      if (b.startad !== null) b.startad = nu;
    }
    spel.tidsgrans = ny;
    return ny;
  }

  /**
   * G1: startar bomben vid tiden nu (ms). Saknas stubin lottas en ny; finns en pausad tickar den
   * vidare med den tid som var kvar. En bomb som redan går påverkas inte. Returnerar bomben eller null.
   */
  function startaBomb(spel, nu) {
    const b = spel.bomb;
    if (!b || arSlut(spel)) return null;
    if (b.stubin === null) { b.stubin = lottaStubin(spel); b.kvar = b.stubin; }
    if (b.startad === null) b.startad = nu;
    return b;
  }

  /** G1: pausar bomben (t.ex. dold flik eller slutskärm). Kvarvarande tid sparas i kvar. */
  function pausaBomb(spel, nu) {
    const b = spel.bomb;
    if (!b || b.startad === null) return null;
    b.kvar = Math.max(0, b.kvar - Math.max(0, nu - b.startad));
    b.startad = null;
    return b;
  }

  /** G1: millisekunder kvar på stubinen vid tiden nu, eller null om ingen stubin är lottad. */
  function bombKvar(spel, nu) {
    const b = spel.bomb;
    if (!b || b.stubin === null) return null;
    return b.startad === null ? b.kvar : Math.max(0, b.kvar - Math.max(0, nu - b.startad));
  }

  /** G1: mobilen passas vidare. Den som står på tur håller nu mobilen (och bomben). */
  function passa(spel) {
    if (!arSlut(spel)) spel.haller = nastaTur(spel);
    return spel.haller;
  }

  /**
   * G1: kör bomben fram till tiden nu. Returnerar null om den inte smäller, annars
   * { small: true, spelare, namn, livKvar, ute, klart }. Vid smäll förlorar den som håller mobilen
   * ett liv, en obesvarad fråga hos den spelaren avbryts, och stubinen nollställs.
   */
  function tickaBomb(spel, nu) {
    const b = spel.bomb;
    if (!b || b.startad === null || arSlut(spel)) return null;
    if (bombKvar(spel, nu) > 0) return null;
    const idx = Math.min(Math.max(0, spel.haller | 0), spel.spelare.length - 1);
    const sp = spel.spelare[idx];
    sp.liv = Math.max(0, (sp.liv || 0) - 1);
    if (sp.liv === 0) sp.ute = true;
    sp.svit = 0;
    const f = spel.fraga;
    if (f && f.svarat === null && f.spelare === idx) { f.svarat = ''; f.small = true; missat(spel); }
    b.stubin = null; b.startad = null; b.kvar = null;
    spel.smallar = rundNr(spel); // S4: nästa runda
    if (arSlut(spel)) spel.klart = true;
    return { small: true, spelare: idx, namn: sp.namn, livKvar: sp.liv, ute: !!sp.ute, klart: spel.klart };
  }

  /** G1: livet som text för poängraden och topplistan: '3 liv' eller 'ute'. */
  function livText(sp) {
    if (!sp || sp.liv === undefined || sp.liv === null) return '';
    return sp.ute ? 'ute' : `${sp.liv} liv`;
  }

  /**
   * Topplista: kopia sorterad på poäng och sedan antal rätt. Lika resultat delar placering.
   * G1: med bomb sorteras utslagna sist, sedan på liv, poäng och rätt.
   */
  function topplista(spel) {
    const liv = (s) => (s.liv === undefined ? 0 : s.liv);
    const l = spel.spelare.map((s) => ({ ...s })).sort((a, b) =>
      (a.ute ? 1 : 0) - (b.ute ? 1 : 0) || liv(b) - liv(a) || b.poang - a.poang || b.ratt - a.ratt);
    l.forEach((s, i) => {
      const f = l[i - 1];
      const lika = f && !!f.ute === !!s.ute && liv(f) === liv(s) && f.poang === s.poang && f.ratt === s.ratt;
      s.placering = lika ? f.placering : i + 1;
    });
    return l;
  }

  /** U14: varför vinnaren vann, med samma ordning som i topplista: liv, poäng, rätt. Tom text för en ensam spelare. */
  function vinstskal(lista) {
    if (!Array.isArray(lista) || lista.length < 2) return '';
    const v = lista[0], tvaan = lista.find((s) => s.placering > 1);
    const harLiv = v.liv !== undefined;
    if (!tvaan) return `Ni fick lika många ${harLiv ? 'liv, poäng' : 'poäng'} och rätt.`;
    if (harLiv && tvaan.ute && !v.ute) return `Sist kvar i spelet, med ${livText(v)}.`;
    if (harLiv && v.liv !== tvaan.liv) return `Flest liv kvar: ${v.liv}.`;
    const lika = harLiv ? 'Lika många liv, men flest' : 'Flest';
    if (v.poang !== tvaan.poang) return `${lika} poäng: ${v.poang}.`;
    return `Lika många poäng, men flest rätt: ${v.ratt}.`;
  }

  /**
   * S9: kvällens ställning. Räknar upp vinnarna och ger [{ namn, vinster }] för spelarna i matchen, flest först.
   * Sparas bara i den här webbläsaren och börjar om när det har gått tolv timmar sedan förra matchen.
   */
  const KVALLNYCKEL = 'passa-tecknet-kvall';
  const KVALL_MS = 12 * 3600 * 1000;
  function kvallsstallning(lagring, namn, vinnare, nu) {
    let vinster = new Map();
    try {
      const d = JSON.parse(lagring.getItem(KVALLNYCKEL));
      if (d && arTal(d.tid) && nu >= d.tid && nu - d.tid < KVALL_MS && Array.isArray(d.vinster)) {
        vinster = new Map(d.vinster.filter((r) => Array.isArray(r) && typeof r[0] === 'string' && Number.isInteger(r[1]) && r[1] > 0));
      }
    } catch (e) { /* ingen lagring eller trasigt innehåll: börja om */ }
    for (const n of vinnare) vinster.set(n, (vinster.get(n) || 0) + 1);
    try { lagring.setItem(KVALLNYCKEL, JSON.stringify({ tid: nu, vinster: [...vinster] })); } catch (e) { /* ingen lagring */ }
    return namn.map((n) => ({ namn: n, vinster: vinster.get(n) || 0 })).sort((a, b) => b.vinster - a.vinster);
  }

  /** S9: i en revansch fortsätter varje spelares lek där den slutade, så att nya tecken kommer. */
  function fortsattLekar(spel, forra) {
    if (!spel.nivaPerSpelare || !forra || !forra.nivaPerSpelare) return;
    for (const sp of spel.spelare) {
      const f = forra.spelare.find((x) => x.namn === sp.namn && x.grupp === sp.grupp);
      if (f && Array.isArray(f.lek)) sp.lek = f.lek.filter((id) => Object.prototype.hasOwnProperty.call(spel.recept, id));
    }
  }

  /**
   * R3: rader för slutskärmens topplista. Plats 1 (även delad) får forst=true och en
   * textmarkering, så vinnaren syns utan färg. Delad placering får texten "delad".
   */
  function topplisteRader(lista) {
    const antal = {};
    for (const s of lista) antal[s.placering] = (antal[s.placering] || 0) + 1;
    return lista.map((s) => {
      const delad = antal[s.placering] > 1;
      const forst = s.placering === 1 && lista.length > 1;
      return {
        placering: s.placering, namn: s.namn, poang: s.poang, ratt: s.ratt, forst, delad,
        liv: s.liv === undefined ? null : s.liv, ute: !!s.ute, livText: livText(s),
        markering: forst ? (delad ? 'Vinnare (delad)' : 'Vinnare') : (delad ? 'Delad placering' : ''),
        platsText: `Plats ${s.placering}${delad ? ' (delad)' : ''}`,
      };
    });
  }

  /**
   * R2: kort förklaring av en nivå för startskärmen, byggd av svårigheten och omfang.
   * Ger alltid en sträng (reservtext om nivån saknas).
   */
  function nivaHint(niva, omfang) {
    const s = svarighetForNiva(niva, omfang || null);
    if (!s) return 'Lägre nivåer har vanligare tecken i lugnare fart.';
    const rad = omfang && Array.isArray(omfang.nivaer) ? omfang.nivaer.find((n) => n.niva === s.niva) : null;
    const delar = [];
    if (rad && Number.isFinite(rad.tecken)) delar.push(`${rad.tecken} tecken`);
    delar.push(s.fart >= 1 ? 'full fart' : `${Math.round(s.fart * 100)} % fart`);
    delar.push(s.vinkel ? 'tecknaren lite från sidan' : 'tecknaren rakt framifrån');
    delar.push(s.tecknare === 'blandad' ? 'ny tecknare för varje tecken' : 'samma tecknare');
    return `Nivå ${s.niva}: ${delar.join(', ')}.`;
  }

  // F4: utkastläge. Ett tecken är utkast om granskning saknas, posten saknas eller status är utkast/okänd.
  // Pluggvyn (Pluggkort) finns inte än (pausad); när den byggs ska den använda samma hjälpare.
  const LEXIKON_BAS = 'https://teckensprakslexikon.su.se/ord/';
  function arUtkast(granskning, id) {
    const t = granskning && granskning.tecken;
    const p = t && Object.prototype.hasOwnProperty.call(t, id) ? t[id] : null;
    return !p || (p.status !== 'granskat' && p.status !== 'godkant');
  }
  /** Länk till tecknet i Svenskt teckenspråkslexikon (lex-fältet, B22), eller null. Bara siffror godtas. */
  function lexikonLank(lex) {
    return typeof lex === 'string' && /^\d{1,6}$/.test(lex) ? LEXIKON_BAS + lex : null;
  }
  /**
   * 'Dölj utkast': filtrerar bort utkast ur ordlistan. Blir listan för kort för spelet (färre än 2)
   * visas alla och notis sätts.
   */
  function filtreraUtkast(recept, granskning, dolj) {
    if (!dolj || !recept) return { recept, notis: null };
    const ut = {};
    for (const id of Object.keys(recept)) if (!arUtkast(granskning, id)) ut[id] = recept[id];
    if (Object.keys(ut).length < 2) return { recept, notis: 'Alla tecken är utkast än, så alla visas.' };
    return { recept: ut, notis: null };
  }

  /**
   * G12 (grund, 30 %): nivå per spelare. Tre grupper delar nivåtrappan (J1/J2, omfang.json) i tre
   * lika delar. Inget UI ännu: rullistan per spelarrad kommer i nästa sprint.
   */
  const NIVAGRUPPER = ['Lätt', 'Medel', 'Svår'];
  const NIVAGRUPP_RESERV = 'Medel';
  const NIVANYCKEL = 'passa-tecknet-niva:';
  function giltigGrupp(grupp) {
    return NIVAGRUPPER.includes(grupp) ? grupp : NIVAGRUPP_RESERV;
  }
  /**
   * Mappar en grupp till ett nivåintervall {min, max, start}. nivaer är nivånummer (eller
   * omfang.json-poster med .niva); saknas de används 1–10. Okänd grupp ger Medel.
   */
  function nivaForGrupp(grupp, nivaer) {
    let lista = Array.isArray(nivaer)
      ? nivaer.map((n) => (n && typeof n === 'object' ? n.niva : n)).map(Number).filter((n) => Number.isFinite(n))
      : [];
    lista = [...new Set(lista)].sort((a, b) => a - b);
    if (!lista.length) lista = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const i = NIVAGRUPPER.indexOf(giltigGrupp(grupp));
    const n = lista.length;
    const fran = Math.floor((i * n) / 3);
    const till = Math.max(fran, Math.floor(((i + 1) * n) / 3) - 1);
    const del = lista.slice(fran, Math.min(till, n - 1) + 1);
    return { min: del[0], max: del[del.length - 1], start: del[0] };
  }
  /** Sparar spelarens nivågrupp i lagring (localStorage eller låtsasobjekt). Fel ignoreras. */
  function sparaSpelarniva(lagring, alias, grupp) {
    try {
      if (!lagring || !alias) return false;
      lagring.setItem(NIVANYCKEL + alias, giltigGrupp(grupp));
      return true;
    } catch (e) { return false; }
  }
  /** Läser spelarens nivågrupp. Saknas den, är den okänd eller blir det fel ges Medel. */
  function lasSpelarniva(lagring, alias) {
    try {
      if (!lagring || !alias) return NIVAGRUPP_RESERV;
      return giltigGrupp(lagring.getItem(NIVANYCKEL + alias));
    } catch (e) { return NIVAGRUPP_RESERV; }
  }

  /** G7: korta namn för spara/läsa nivågrupp per spelare (samma som sparaSpelarniva/lasSpelarniva). */
  const sparaGrupp = sparaSpelarniva;
  const laddaGrupp = lasSpelarniva;

  /** Tar bort åldrar som äldre versioner sparade per spelare. Fältet finns inte längre. Fel ignoreras. */
  const GAMMAL_ALDERNYCKEL = 'passa-tecknet-alder:';
  function rensaAldrar(lagring) {
    try {
      const nycklar = [];
      for (let i = 0; i < lagring.length; i++) nycklar.push(lagring.key(i));
      for (const k of nycklar) if (k.startsWith(GAMMAL_ALDERNYCKEL)) lagring.removeItem(k);
    } catch (e) { /* ingen lagring */ }
  }

  /**
   * G2: bombens puls. Intervallet mellan två slag (ms) går linjärt från 1000 ms när hela tiden är
   * kvar till 400 ms när tiden är slut, och blir aldrig kortare än 400 ms. Ogiltiga värden ger 1000.
   * 400 ms ger högst 2,5 slag i sekunden: skärmens kant blinkar, och WCAG 2.3.1 tillåter högst tre.
   */
  const PULS_LANGSAM = 1000, PULS_SNABB = 400;
  function pulsIntervall(kvarMs, totalMs) {
    const kvar = Number(kvarMs), total = Number(totalMs);
    if (!Number.isFinite(kvar) || !Number.isFinite(total) || total <= 0) return PULS_LANGSAM;
    const andel = Math.min(1, Math.max(0, kvar / total));
    return Math.max(PULS_SNABB, Math.round(PULS_SNABB + (PULS_LANGSAM - PULS_SNABB) * andel));
  }
  /** G2: vibrerar kort om navigator.vibrate finns. Saknas den eller blir det fel hoppas den över. */
  function vibrera(nav, ms = 40) {
    try {
      if (nav && typeof nav.vibrate === 'function') { nav.vibrate(ms); return true; }
    } catch (e) { /* ingen vibration */ }
    return false;
  }

  /**
   * R6 (sprint 73): antal tecken att lära på startskärmens pluggkort, med samma urval som plugg.html.
   * plugg.html tar alla recept i tecken.json, ger dem kategori ur omfang.json (receptets eget fält
   * kategori som reserv, annars ovrigt) och visar bara de ämnen som är ikryssade. Saknas det sparade
   * valet (sparatText null, första besöket) är alla ämnen ikryssade. Ren funktion, inga sidoeffekter.
   */
  const PLUGGNYCKEL = 'pluggkort-v1';
  function antalAttLara(recept, omfang, sparatText) {
    if (!recept || typeof recept !== 'object') return 0;
    const karta = Object.create(null);
    const kat = omfang && Array.isArray(omfang.kategorier) ? omfang.kategorier : [];
    for (const k of kat) {
      if (!k || typeof k.id !== 'string' || !Array.isArray(k.tecken)) continue;
      for (const t of k.tecken) if (typeof t === 'string' && !(t in karta)) karta[t] = k.id;
    }
    let valda = null; // null: alla ämnen
    if (sparatText !== null && sparatText !== undefined) {
      let d = null;
      try { d = JSON.parse(sparatText); } catch (e) { d = null; }
      valda = new Set(d && Array.isArray(d.valda) ? d.valda.filter((v) => typeof v === 'string') : []);
    }
    let antal = 0;
    for (const id of Object.keys(recept)) {
      const egen = recept[id] && typeof recept[id].kategori === 'string' && recept[id].kategori;
      if (!valda || valda.has(karta[id] || egen || 'ovrigt')) antal++;
    }
    return antal;
  }

  const PassaSpel = {
    antalAttLara, PLUGGNYCKEL,
    NIVAGRUPPER, nivaForGrupp, sparaSpelarniva, lasSpelarniva, sparaGrupp, laddaGrupp, NIVANYCKEL, sattNivaForTur,
    arUtkast, lexikonLank, filtreraUtkast, LEXIKON_BAS,
    SVARIGHET, svarighetTabell, svarighetForNiva, lekForNiva, lekForGrupp, nivaHint,
    skapaSlump, likhet, kategoriKarta, nivaForTecken, teckenTillNiva, nivaText, sorteraPaNiva, rangordnaFelsvar, blanda, valjAlternativ, skapaSpelare, nyttSpel, nastaFraga, vansterhantFraga, seIgen, svara,
    aktuellSpelare, nastaSpelare, topplista, topplisteRader, vinstskal, kvallsstallning, KVALLNYCKEL, fortsattLekar,
    anvandFrikort, sparaSpel, laddaSpel, SPARVERSION,
    TIDSGRANSER, TIDSGRANS_NYCKEL, tolkaTidsgrans, sparaTidsgrans, laddaTidsgrans,
    nastaTur, arSlut, rundFaktor, rundNr, lottaStubin, startaBomb, pausaBomb, bytTidsgrans, bombKvar, passa, tickaBomb, livText,
    rensaAldrar, pulsIntervall, vibrera, PULS_LANGSAM, PULS_SNABB,
  };
  root.PassaSpel = PassaSpel;
  if (typeof module !== 'undefined' && module.exports) module.exports = PassaSpel;
})(typeof window !== 'undefined' ? window : globalThis);
