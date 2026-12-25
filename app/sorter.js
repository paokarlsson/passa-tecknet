/**
 * Sorter som ändrar visningen (H4, grunden).
 * Ett gemensamt ramverk för sorter i spelet: varje sort har {id, namn, beskrivning, visning(t, slump)},
 * där t är sekunder sedan tecknet började visas och slump är en funktion med värden i [0,1)
 * (t.ex. PassaSpel.skapaSlump(fro) från app/spel.js). visning returnerar {spegel, vinkel, fart}:
 *   spegel – true visar tecknet spegelvänt (vänsterhänt tecknare),
 *   vinkel – kamerans vinkel i grader runt tecknaren (0 = framifrån, 90 = från sidan),
 *   fart   – uppspelningsfart (1 = normal fart).
 * Sorter: 'vanlig' (neutral visning), 'spegeln' (vänsterhänt eller från sidan, lottas en gång per runda)
 * och 'snabbare' (Snabbare och snabbare: farten börjar i kvarts fart och fördubblas var 4:e sekund
 * upp till normal fart; tecknet spelas om tills det har spelats klart en gång i normal fart, se spelaOm).
 * H4: app/index.html har sorterna som brickor (#sort) i upplägget och använder visningFor i ritslingan:
 * spegel och vinkel går till render-valen och farten multipliceras med nivåns fart.
 * Ren logik utan DOM, så att den går att testa i Node.
 * Sätter root.Sorter i webbläsaren och module.exports i Node.
 */
(function (root) {
  'use strict';

  /** Farten i Snabbare och snabbare när tecknet börjar visas. */
  const START_FART = 0.25;
  /** Sekunder tills farten fördubblas i Snabbare och snabbare. */
  const FORDUBBLING = 4;

  /** S7: snett från sidan. Med nivåns vinkel blir det högst omkring 70 grader, så ansiktet och båda händerna syns. */
  const SIDVINKEL = 50;

  /** De två vyerna i Spegeln. */
  const SPEGEL_VYER = Object.freeze([
    Object.freeze({ namn: 'vänsterhänt', spegel: true, vinkel: 0 }),
    Object.freeze({ namn: 'från sidan', spegel: false, vinkel: SIDVINKEL }),
  ]);

  function neutral() {
    return { spegel: false, vinkel: 0, fart: 1 };
  }

  function standardSlump(slump) {
    return typeof slump === 'function' ? slump : Math.random;
  }

  /**
   * Väljer Spegelns vy med slump(): vänsterhänt eller från sidan.
   * Anropas en gång per runda; samma frö ger samma vy.
   */
  function valjSpegelVy(slump) {
    const r = standardSlump(slump)();
    const vy = r < 0.5 ? SPEGEL_VYER[0] : SPEGEL_VYER[1];
    return { namn: vy.namn, spegel: vy.spegel, vinkel: vy.vinkel };
  }

  /** Fartkurvan i Snabbare och snabbare: min(1, START_FART * 2^(t / FORDUBBLING)). */
  function snabbareFart(t) {
    const sek = Number.isFinite(t) && t > 0 ? t : 0;
    return Math.min(1, START_FART * Math.pow(2, sek / FORDUBBLING));
  }

  /**
   * K-0059: ska tecknet spelas om när det har spelats klart? startFart är sortens fart när
   * uppspelningen började. Snabbare och snabbare spelar om tills en hel uppspelning har gått
   * i normal fart (startFart >= 1); övriga sorter spelar en gång och står sedan still (L5).
   */
  function spelaOm(id, startFart) {
    return id === 'snabbare' && !(startFart >= 1);
  }

  const SORTER = Object.freeze({
    vanlig: Object.freeze({
      id: 'vanlig',
      namn: 'Vanlig',
      kort: 'Vilket ord är tecknet?',
      uppgift: 'Vilket ord är tecknet?',
      visa: 'tecknet',
      beskrivning: 'Tecknet visas framifrån i normal fart, omväxlande höger- och vänsterhänt.',
      visning: function () {
        return neutral();
      },
    }),
    spegeln: Object.freeze({
      id: 'spegeln',
      namn: 'Spegeln',
      kort: 'Vänsterhänt eller från sidan',
      uppgift: 'Vilket ord är tecknet?',
      visa: 'tecknet',
      beskrivning: 'Tecknet visas vänsterhänt eller från sidan. Vyn lottas en gång per runda.',
      visning: function (t, slump) {
        const vy = valjSpegelVy(slump);
        return { spegel: vy.spegel, vinkel: vy.vinkel, fart: 1 };
      },
    }),
    snabbare: Object.freeze({
      id: 'snabbare',
      namn: 'Snabbare och snabbare',
      kort: 'Börjar långsamt, går allt fortare',
      uppgift: 'Vilket ord är tecknet?',
      visa: 'tecknet',
      lang: true,
      beskrivning: 'Tecknet börjar i kvarts fart och spelas om allt snabbare, tills det går i normal fart.',
      visning: function (t) {
        return { spegel: false, vinkel: 0, fart: snabbareFart(t) };
      },
    }),
  });

  /** Hämtar en sort med ID. Kastar ett fel för okänd sort. */
  function hamtaSort(id) {
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(SORTER, id)) {
      throw new Error('Okänd sort: ' + String(id) + '. Kända sorter: ' + Object.keys(SORTER).join(', ') + '.');
    }
    return SORTER[id];
  }

  /**
   * Visningen för sorten id vid tiden t (sekunder). slump används av sorter som lottar
   * (Spegeln) och ska anropas en gång per runda; spara resultatet för rundan.
   */
  function visningFor(id, t, slump) {
    return hamtaSort(id).visning(t, slump);
  }

  // ---- H3: Udda fågeln ----

  /** Handformen i ett recept (fältet form). */
  function receptForm(r) {
    return r && typeof r.form === 'string' && r.form ? r.form : null;
  }

  /** Startläget i ett recept: start.lage, annars start.kontakt. */
  function receptLage(r) {
    const s = r && r.start;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    if (typeof s.lage === 'string' && s.lage) return s.lage;
    if (typeof s.kontakt === 'string' && s.kontakt) return s.kontakt;
    return null;
  }

  const EGENSKAPER = Object.freeze([
    Object.freeze({ namn: 'handform', hamta: receptForm }),
    Object.freeze({ namn: 'läge', hamta: receptLage }),
  ]);

  function valjIndex(slump, n) {
    const i = Math.floor(slump() * n);
    return Math.min(Math.max(i, 0), n - 1);
  }

  /** Fisher–Yates med slump; returnerar en ny lista. */
  function blanda(lista, slump) {
    const ut = lista.slice();
    for (let i = ut.length - 1; i > 0; i--) {
      const j = valjIndex(slump, i + 1);
      const tmp = ut[i]; ut[i] = ut[j]; ut[j] = tmp;
    }
    return ut;
  }

  /**
   * Udda fågeln: väljer fyra tecken ur recept (objekt id -> recept, som data/tecken.json)
   * där tre delar handform och ett har en annan. Går det inte används startläget i stället.
   * Returnerar {tecken: [fyra id i blandad ordning], udda: id, uddaIndex, egenskap: 'handform'|'läge',
   * varde: det gemensamma värdet, uddaVarde: det udda tecknets värde}, eller null när det inte
   * finns tre tecken med samma värde och ett med ett annat. Samma slump ger samma val.
   */
  function uddaFageln(recept, slump) {
    const s = standardSlump(slump);
    if (!recept || typeof recept !== 'object') return null;
    const ids = Object.keys(recept).sort();
    for (const eg of EGENSKAPER) {
      const grupper = new Map();
      const medVarde = [];
      for (const id of ids) {
        const v = eg.hamta(recept[id]);
        if (v === null) continue;
        medVarde.push(id);
        if (!grupper.has(v)) grupper.set(v, []);
        grupper.get(v).push(id);
      }
      const kandidater = [...grupper.keys()].sort()
        .filter((v) => grupper.get(v).length >= 3 && grupper.get(v).length < medVarde.length);
      if (kandidater.length === 0) continue;
      const varde = kandidater[valjIndex(s, kandidater.length)];
      const tre = blanda(grupper.get(varde), s).slice(0, 3);
      const andra = medVarde.filter((id) => eg.hamta(recept[id]) !== varde);
      const udda = andra[valjIndex(s, andra.length)];
      const tecken = blanda(tre.concat([udda]), s);
      return {
        tecken, udda, uddaIndex: tecken.indexOf(udda),
        egenskap: eg.namn, varde, uddaVarde: eg.hamta(recept[udda]),
      };
    }
    return null;
  }

  // ---- H8: Vad säger tecknaren? ----

  /** VadSager (app/vadsager.js): root.VadSager i webbläsaren, require i Node. */
  function hamtaVadSager() {
    if (root.VadSager) return root.VadSager;
    if (typeof require === 'function') {
      try { return require('./vadsager.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Vad säger tecknaren?: väljer en mening ur meningar (data/meningar.json, lista eller
   * {meningar}) och fyra svenska översättningar med VadSager.skapaFraga. Returnerar
   * {mening, alternativ: [fyra strängar], ratt: index} eller null när det inte går
   * (för få meningar eller app/vadsager.js saknas).
   */
  function vadSagerTecknaren(meningar, slump) {
    const VS = hamtaVadSager();
    if (!VS || !meningar) return null;
    try { return VS.skapaFraga(meningar, standardSlump(slump)); } catch (e) { return null; }
  }

  // ---- H10: Pussla meningen ----

  /** Pussla (app/pussla.js): root.Pussla i webbläsaren, require i Node. */
  function hamtaPussla() {
    if (root.Pussla) return root.Pussla;
    if (typeof require === 'function') {
      try { return require('./pussla.js'); } catch (e) { return null; }
    }
    return null;
  }

  /** Tecknets id: strängen själv eller fältet id i ett teckenobjekt. */
  function teckenId(x) {
    if (typeof x === 'string') return x;
    return x && typeof x === 'object' && typeof x.id === 'string' ? x.id : String(x);
  }

  /**
   * Pussla meningen: väljer en mening ur meningar (data/meningar.json, lista eller {meningar})
   * med minst två olika tecken och blandar tecknen med Pussla.blanda. Returnerar
   * {mening, blandad: [tecken i blandad ordning]} eller null när det inte går
   * (inga lämpliga meningar eller app/pussla.js saknas). Samma slump ger samma val.
   */
  function pusslaMeningen(meningar, slump) {
    const P = hamtaPussla();
    if (!P || !meningar) return null;
    const lista = Array.isArray(meningar) ? meningar : Array.isArray(meningar.meningar) ? meningar.meningar : [];
    const lampliga = lista.filter((m) => m && Array.isArray(m.tecken)
      && new Set(m.tecken.map((x) => JSON.stringify(x))).size >= 2);
    if (lampliga.length === 0) return null;
    const s = standardSlump(slump);
    const mening = lampliga[valjIndex(s, lampliga.length)];
    const fro = Math.floor(s() * 4294967296);
    return { mening, blandad: P.blanda(mening, fro) };
  }

  // ---- H9: Fråga eller inte? ----

  /** FragaEllerInte (app/fragaellerinte.js): root.FragaEllerInte i webbläsaren, require i Node. */
  function hamtaFragaEllerInte() {
    if (root.FragaEllerInte) return root.FragaEllerInte;
    if (typeof require === 'function') {
      try { return require('./fragaellerinte.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Ja/nej-frågorna i meningar: meningar med frågeansiktet (lyfta ögonbryn) vars svenska slutar med
   * frågetecken. L10: lyfta ögonbryn räcker inte, de finns också i påståenden ("Jag är glad.").
   */
  function fragemeningar(meningar, lage) {
    const lista = Array.isArray(meningar) ? meningar : meningar && Array.isArray(meningar.meningar) ? meningar.meningar : [];
    return lista.filter((m) => m && typeof m.id === 'string' && Array.isArray(m.tecken) && m.tecken.length > 0
      && Array.isArray(m.ansikte) && m.ansikte.some((s) => s && s.lage === lage)
      && /\?\s*$/.test(String(m.svenska || '')));
  }

  /**
   * Fråga eller inte?: väljer en ja/nej-fråga ur meningar (data/meningar.json, lista eller
   * {meningar}) och lottar med FragaEllerInte.skapa om den tecknas som fråga (frågeansiktet kvar)
   * eller utan frågemarkering (neutralt ansikte, inget frågande huvud). Returnerar
   * {mening, original, fraga}, där mening har ett eget id per variant och kan ges till
   * motor/mening.js, eller null när det inte går. Samma slump ger samma val.
   */
  function fragaEllerInte(meningar, slump) {
    const F = hamtaFragaEllerInte();
    if (!F || !meningar) return null;
    const lampliga = fragemeningar(meningar, F.FRAGELAGE);
    if (lampliga.length === 0) return null;
    const s = standardSlump(slump);
    const original = lampliga[valjIndex(s, lampliga.length)];
    let runda;
    try { runda = F.skapa(original.id, s); } catch (e) { return null; }
    const mening = JSON.parse(JSON.stringify(original));
    mening.id = original.id + (runda.fraga ? '--fraga' : '--inte-fraga');
    if (!runda.fraga) {
      mening.ansikte = original.ansikte.map((sp) => Object.assign({}, sp, { lage: F.NEUTRALLAGE }));
      delete mening.huvud;
    }
    return { mening, original: original.id, fraga: runda.fraga };
  }

  // ---- H12: Svara i tecken ----

  /** SvaraITecken (app/svaraitecken.js): root.SvaraITecken i webbläsaren, require i Node. */
  function hamtaSvaraITecken() {
    if (root.SvaraITecken) return root.SvaraITecken;
    if (typeof require === 'function') {
      try { return require('./svaraitecken.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Svara i tecken: väljer en ja/nej-fråga ur meningar (data/meningar.json, lista eller
   * {meningar}) med SvaraITecken.fragor och SvaraITecken.nyRunda. senaste är id för förra
   * rundans fråga, som då inte väljs igen (om det finns fler). Returnerar {mening} eller null
   * när det inte går (inga frågor eller app/svaraitecken.js saknas). Samma slump ger samma val.
   */
  function svaraITecken(meningar, slump, senaste) {
    const SV = hamtaSvaraITecken();
    if (!SV || !meningar) return null;
    const lista = SV.fragor(meningar);
    if (lista.length === 0) return null;
    try {
      const spel = Object.assign(SV.nyttSpel(['svarare', 'domare']), { senaste: senaste == null ? null : senaste });
      return { mening: SV.nyRunda(spel, lista, standardSlump(slump)).runda.fraga };
    } catch (e) { return null; }
  }

  // ---- B11: Bokstavera ----

  /** Bokstavera (app/bokstavera.js): root.Bokstavera i webbläsaren, require i Node. */
  function hamtaBokstavera() {
    if (root.Bokstavera) return root.Bokstavera;
    if (typeof require === 'function') {
      try { return require('./bokstavera.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Bokstavera: väljer ett ord som går att stava med handalfabetet (data/handalfabet.json) och
   * fyra alternativ med Bokstavera.skapaFraga. Returnerar {ord, bokstaver, alternativ, ratt} eller
   * null när det inte går (alfabetet eller app/bokstavera.js saknas). Valfri lista (K8: de sex
   * personernas namn) ersätter ordlistan.
   */
  function bokstavera(alfabet, slump, lista) {
    const B = hamtaBokstavera();
    if (!B || !alfabet) return null;
    // K8: med en namnlista (personernas namn) tas orden och felsvaren ur den i stället för ur ORD.
    try { return B.skapaFraga(alfabet, standardSlump(slump), Array.isArray(lista) ? lista : undefined); } catch (e) { return null; }
  }

  // ---- B12: Hur många? ----

  /** HurManga (app/hurmanga.js): root.HurManga i webbläsaren, require i Node. */
  function hamtaHurManga() {
    if (root.HurManga) return root.HurManga;
    if (typeof require === 'function') {
      try { return require('./hurmanga.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Hur många?: lottar ett tal och fyra tal som alternativ med HurManga.fragaHurManga. recept
   * (objekt glosa -> recept, som data/tecken.json) avgör om talets delar går att teckna.
   * Returnerar {tal, delar, alternativ: [fyra tal], ratt} eller null när det inte går
   * (någon del saknar recept, ingen fråga kan skapas eller app/hurmanga.js saknas).
   */
  function hurManga(recept, slump) {
    const H = hamtaHurManga();
    if (!H || !recept) return null;
    try {
      const f = H.fragaHurManga(standardSlump(slump), { recept });
      if (!f || f.parkerad || !Array.isArray(f.alternativ) || f.alternativ.length !== 4) return null;
      return f;
    } catch (e) { return null; }
  }

  // ---- H2: Bara munnen ----

  /** BaraMunnen (app/baramunnen.js): root.BaraMunnen i webbläsaren, require i Node. */
  function hamtaBaraMunnen() {
    if (root.BaraMunnen) return root.BaraMunnen;
    if (typeof require === 'function') {
      try { return require('./baramunnen.js'); } catch (e) { return null; }
    }
    return null;
  }

  /**
   * Bara munnen: väljer ett tecken med mun (facit) och fyra ordalternativ med BaraMunnen.kort ur
   * recept (objekt id -> recept, som data/tecken.json). Returnerar {facit: {id, ord},
   * alternativ: [{id, ord}]} eller null när sorten inte går att spela (BaraMunnen.garAttSpela är
   * false eller app/baramunnen.js saknas). Samma slump ger samma val.
   */
  function baraMunnen(recept, slump) {
    const B = hamtaBaraMunnen();
    if (!B || !recept || !B.garAttSpela(recept)) return null;
    try { return B.kort(recept, standardSlump(slump)); } catch (e) { return null; }
  }

  /** H2: går Bara munnen att spela med de här recepten? Index.html döljer valet annars. */
  function baraMunnenGarAttSpela(recept) {
    const B = hamtaBaraMunnen();
    return !!B && !!recept && B.garAttSpela(recept);
  }

  /** U4: går Hur många? att spela? Sant när alla tal som kan lottas har recept för sina delar. */
  function hurMangaGarAttSpela(recept) {
    for (let i = 0; i < 200; i++) if (!hurManga(recept, () => ((i * 0.6180339887) % 1))) return false;
    return true;
  }

  /**
   * Sorter som väljer rundans tecken i stället för att ändra visningen. Ligger utanför SORTER
   * eftersom de saknar visning(t, slump); visningen i spelet görs separat.
   * H3: app/index.html har 'udda' i sortvalet och använder valj för rundans fyra tecken (A–D);
   * ger valj null blir rundan vanlig.
   */
  const RUNDSORTER = Object.freeze({
    udda: Object.freeze({
      id: 'udda',
      namn: 'Udda fågeln',
      kort: 'Vilket av fyra tecken avviker?',
      uppgift: 'Vilket tecken har en annan handform?',
      visa: 'tecknen',
      lang: true,
      beskrivning: 'Fyra tecken visas. Tre har samma handform och ett avviker. Hitta det udda tecknet.',
      valj: uddaFageln,
    }),
    // H8: app/index.html har 'vadsager' i sortvalet. valj får meningarna (inte recepten);
    // tecknaren spelar hela meningen (motor/mening.js) och spelaren väljer bland fyra översättningar.
    vadsager: Object.freeze({
      id: 'vadsager',
      namn: 'Vad säger tecknaren?',
      kort: 'Översätt en hel mening',
      uppgift: 'Vad betyder meningen?',
      visa: 'meningen',
      lang: true,
      beskrivning: 'Tecknaren tecknar en hel mening. Välj rätt översättning bland fyra.',
      valj: vadSagerTecknaren,
    }),
    // H10: app/index.html har 'pussla' i sortvalet. valj får meningarna; tecknaren spelar hela
    // meningen och spelaren lägger tecknen i rätt ordning med knappar (rättas med Pussla.kontrollera).
    pussla: Object.freeze({
      id: 'pussla',
      namn: 'Pussla meningen',
      kort: 'Lägg tecknen i rätt ordning',
      uppgift: '',
      visa: 'meningen',
      lang: true,
      beskrivning: 'Tecknaren tecknar en hel mening. Lägg tecknen i rätt ordning.',
      valj: pusslaMeningen,
    }),
    // H9: app/index.html har 'fragaellerinte' i sortvalet. valj får meningarna; tecknaren spelar
    // en ja/nej-fråga med eller utan frågeansikte och spelaren svarar ja eller nej.
    fragaellerinte: Object.freeze({
      id: 'fragaellerinte',
      namn: 'Fråga eller inte?',
      kort: 'Titta på ansiktet: är det en fråga?',
      uppgift: 'Är det en fråga? Titta på ansiktet.',
      visa: 'meningen',
      lang: true,
      beskrivning: 'Titta på ansiktet. Svara ja om det är en fråga, annars nej. Rätt svar ger 1 poäng.',
      valj: fragaEllerInte,
    }),
    // H12: app/index.html har 'svaraitecken' i sortvalet. valj får meningarna; tecknaren ställer
    // en ja/nej-fråga, spelaren svarar med huvudet och nästa spelare dömer med Rätt eller Fel.
    svaraitecken: Object.freeze({
      id: 'svaraitecken',
      namn: 'Svara i tecken',
      kort: 'Svara med huvudet, nästa dömer',
      uppgift: '',
      visa: 'frågan',
      lang: true,
      beskrivning: 'Tecknaren ställer en ja/nej-fråga. Svara med huvudet. Nästa spelare dömer om svaret passade.',
      valj: svaraITecken,
    }),
    // B11: ännu inte i index.html. valj får handalfabetet (data/handalfabet.json), inte meningarna.
    bokstavera: Object.freeze({
      id: 'bokstavera',
      namn: 'Bokstavera',
      kort: 'Vilket ord stavas?',
      uppgift: 'Vilket ord stavas?',
      visa: 'ordet',
      lang: true,
      beskrivning: 'Tecknaren stavar ett ord med handalfabetet. Välj rätt ord bland fyra.',
      valj: bokstavera,
    }),
    // B12: app/index.html har 'hurmanga' i sortvalet. valj får recepten; tecknaren tecknar talets
    // delar efter varandra och spelaren väljer bland fyra tal.
    hurmanga: Object.freeze({
      id: 'hurmanga',
      namn: 'Hur många?',
      kort: 'Vilket tal tecknas?',
      uppgift: 'Vilket tal är det?',
      visa: 'talet',
      lang: true,
      beskrivning: 'Tecknaren tecknar ett tal. Välj rätt tal bland fyra.',
      valj: hurManga,
    }),
    // H2: app/index.html har 'baramunnen' i sortvalet (bara när BaraMunnen.garAttSpela). valj får recepten;
    // tecknaren visas i närbild på munnen utan händer och spelaren väljer bland fyra ord.
    baramunnen: Object.freeze({
      id: 'baramunnen',
      namn: 'Bara munnen',
      kort: 'Vilket ord säger munnen?',
      uppgift: 'Vilket ord säger munnen?',
      visa: 'munnen',
      beskrivning: 'Bara munnen visas i närbild, utan händer. Välj rätt ord bland fyra.',
      valj: baraMunnen,
    }),
  });

  /** Ordningen på brickorna i upplägget. */
  const ORDNING = Object.freeze(['vanlig', 'spegeln', 'snabbare', 'udda', 'vadsager', 'fragaellerinte', 'svaraitecken', 'bokstavera', 'hurmanga', 'baramunnen', 'pussla']);

  /**
   * S7: nästa sort när flera är valda. pase är sorterna som är kvar i påsen; när den är tom läggs alla valda
   * i igen, så att varje sort kommer lika ofta. forra (sorten i frågan innan) kommer inte direkt igen om det
   * går. Returnerar { id, pase }.
   */
  function nastaSort(valda, pase, forra, slump) {
    const s = standardSlump(slump);
    let kvar = (pase || []).filter((id) => valda.includes(id));
    if (!kvar.length) kvar = blanda(valda, s);
    let i = kvar.findIndex((id) => id !== forra);
    if (i < 0) i = 0;
    return { id: kvar[i], pase: kvar.filter((_, j) => j !== i) };
  }

  const Sorter = {
    ORDNING, nastaSort, SORTER, SPEGEL_VYER, START_FART, FORDUBBLING, RUNDSORTER,
    hamtaSort, visningFor, valjSpegelVy, snabbareFart, spelaOm,
    uddaFageln, receptForm, receptLage, vadSagerTecknaren,
    pusslaMeningen, teckenId, fragaEllerInte, svaraITecken, bokstavera,
    baraMunnen, baraMunnenGarAttSpela, hurManga, hurMangaGarAttSpela,
  };
  root.Sorter = Sorter;
  if (typeof module !== 'undefined' && module.exports) module.exports = Sorter;
})(typeof window !== 'undefined' ? window : globalThis);
