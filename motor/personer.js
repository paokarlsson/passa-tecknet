/* K8 (sprint 78, första delen): sex återkommande personer med namn.
 *
 * Spelet och pluggläget ska kännas som att man träffar samma sex personer igen, inte en ny
 * främling för varje tecken. Varje person bygger på en förvald tecknare i TeckenUtseende.FORVAL
 * (samma mått och ansikte), men får kläder, huvudbonad, bakgrund och rekvisita efter teckenets
 * kategori: mössa ute, skjorta i skolan och på jobbet, tröja i köket och så vidare.
 *
 * Filen läser root.TeckenUtseende och måste laddas efter motor/utseende.js (i Node:
 * require('../motor/utseende.js') först). Den ändrar inget i utseende.js. Den laddas inte i
 * någon sida ännu; spelet och pluggläget kopplas in i en senare K8-del.
 *
 * Färgregler (R7): tröjan väljs bara ur TeckenUtseende.TROJTYG, som alla når minst 3:1 mot
 * duken. Händerna ska nå minst 2,6:1 mot tröjan; ger situationens färg mindre faller valet
 * tillbaka till autoFarg (samma logik som 'auto' i utseende.js), och i sista hand till den
 * tröjfärg som ger händerna mest kontrast.
 *
 * Kofi: den mörkaste hudtonen (HUD[5]) kan inte nå 2,6:1 mot någon tröjfärg som samtidigt
 * når 3:1 mot den ljusa duken (det finns ingen luminans som klarar båda). Teamets val
 * 2026-12-20, kan ändras av produktägaren: personen Kofi får hudton 4, fortfarande den
 * mörkaste i gruppen. Förvalet Kofi i utseende.js är oförändrat. */
(function (root) {
  'use strict';
  const U = root.TeckenUtseende;
  if (!U) throw new Error('personer.js: TeckenUtseende saknas, ladda motor/utseende.js först');

  /** Dukens två färger (ljust och mörkt läge), samma som test/r7-kontrast.test.js. */
  const DUKAR = ['#eef1f4', '#e3e8ec'];

  /** De sex personerna. bas är namnet på förvalet i FORVAL, andring det som skiljer personen
   *  från förvalet (bara Kofis hudton, se ovan). */
  const PERSONER = [
    { namn: 'Alma', alder: 34, aldersgrupp: 'vuxen', gillar: 'att sticka och dricka te',
      presentation: 'Alma är 34 år, jobbar som sjuksköterska och stickar mössor till hela släkten.' },
    { namn: 'Samir', alder: 41, aldersgrupp: 'vuxen', gillar: 'att laga mat åt många',
      presentation: 'Samir är 41 år, har tre barn och lagar gärna middag åt hela gården.' },
    { namn: 'Ingrid', alder: 72, aldersgrupp: 'äldre', gillar: 'korsord och långa promenader',
      presentation: 'Ingrid är 72 år, pensionerad lärare och går en lång promenad varje morgon.' },
    { namn: 'Kofi', alder: 28, aldersgrupp: 'vuxen', gillar: 'fotboll och att resa',
      presentation: 'Kofi är 28 år, tränar ett fotbollslag och planerar alltid nästa resa.',
      andring: { hud: 4 } },
    { namn: 'Tage', alder: 9, aldersgrupp: 'barn', gillar: 'djur, mest av allt hundar',
      presentation: 'Tage är 9 år, går i trean och vill ha en egen hund.' },
    { namn: 'Nora', alder: 30, aldersgrupp: 'vuxen', gillar: 'basket och att fika',
      presentation: 'Nora är 30 år, kör rullstol, spelar basket och bjuder gärna på fika.' },
  ];
  for (const p of PERSONER) {
    p.forval = U.FORVAL.find((f) => f.namn === p.namn);
    if (!p.forval) throw new Error('personer.js: förvalet ' + p.namn + ' saknas i FORVAL');
  }

  /** Situationerna. farger är en önskelista ur TROJTYG (första som klarar kontrasten väljs).
   *  overdel null betyder att förvalets egen överdel och färg behålls. */
  const SITUATIONER = {
    hemma: {
      bakgrund: { namn: 'vardagsrum', farg: '#f4efe6' }, rekvisita: { namn: 'soffkudde' },
      overdel: 'huvtröja', farger: ['grön', 'mint', 'marin'], huvudbonad: 'ingen',
    },
    'skola-jobb': {
      bakgrund: { namn: 'klassrum', farg: '#eef2f7' }, rekvisita: { namn: 'bok' },
      overdel: 'skjorta', farger: ['jeans', 'marin', 'grafit'], huvudbonad: 'ingen',
    },
    'mat-fika': {
      bakgrund: { namn: 'kök', farg: '#f7efe4' }, rekvisita: { namn: 'kaffekopp' },
      overdel: 'tröja', farger: ['vinröd', 'rosa', 'brun'], huvudbonad: 'ingen',
    },
    'ute-väder': {
      bakgrund: { namn: 'park', farg: '#e9f1f6' }, rekvisita: { namn: 'paraply' },
      overdel: 'huvtröja', farger: ['röd', 'marin', 'grafit'], huvudbonad: 'mössa', huvudbonadFarg: 'gul',
    },
    resa: {
      bakgrund: { namn: 'perrong', farg: '#f1eef6' }, rekvisita: { namn: 'resväska' },
      overdel: 'skjorta', farger: ['ljusblå', 'marin', 'jeans'], huvudbonad: 'keps', huvudbonadFarg: 'marin',
    },
    djur: {
      bakgrund: { namn: 'hage', farg: '#eef5ea' }, rekvisita: { namn: 'hund' },
      overdel: 't-shirt', farger: ['grön', 'beige', 'brun'], huvudbonad: 'ingen',
    },
    standard: {
      bakgrund: { namn: 'duk', farg: '#eef1f4' }, rekvisita: { namn: 'ingen' },
      overdel: null, farger: [], huvudbonad: null,
    },
  };

  /** Teckenkategori (id i data/omfang.json) -> situation. Övriga kategorier ger standard. */
  const KATEGORI_SITUATION = {
    familj: 'hemma',
    'hemma-skola-jobb': 'hemma',
    vardagsverb: 'skola-jobb',
    siffror: 'skola-jobb',
    tid: 'skola-jobb',
    'mat-fika': 'mat-fika',
    'resa-vader': 'ute-väder',
    djur: 'djur',
  };

  /** Den situation som en kategori (eller ett situationsnamn) ger. */
  function situationFor(kategoriId) {
    if (Object.prototype.hasOwnProperty.call(SITUATIONER, kategoriId)) return kategoriId;
    return KATEGORI_SITUATION[kategoriId] || 'standard';
  }

  const hudFarg = (hud) => (U.HUD[hud] || U.HUD[1]).hud;
  /** Klarar färgen (namn i TYG) både händerna (2,6:1) och duken (3:1)? */
  function godFarg(namn, hud) {
    const tyg = U.TYG[namn];
    return !!tyg && U.TROJTYG.includes(namn) && U.kontrast(hudFarg(hud), tyg) >= 2.6 &&
      DUKAR.every((d) => U.kontrast(tyg, d) >= 3);
  }
  /** Första färgen i önskelistan som klarar kontrasten, annars autoFarg, annars den tröjfärg
   *  som ger händerna mest kontrast. */
  function valjFarg(farger, hud) {
    for (const f of farger) if (godFarg(f, hud)) return f;
    const auto = U.autoFarg(hud);
    if (godFarg(auto, hud)) return auto;
    return U.TROJTYG.slice().sort((a, b) => U.kontrast(hudFarg(hud), U.TYG[b]) - U.kontrast(hudFarg(hud), U.TYG[a]))[0];
  }

  /** Personens grund: förvalet plus personens egna ändringar. */
  function grund(p) { return Object.assign({}, p.forval, p.andring || {}); }

  /** Kläderna som situationen ger personen: overdel, overdelFarg och huvudbonad. */
  function klader(p, sitNamn) {
    const s = SITUATIONER[sitNamn], b = Object.assign({}, U.STANDARD, grund(p));
    // En sjal är en del av personen, inte av situationen: den behålls alltid.
    const behallBonad = b.huvudbonad === 'sjal' || s.huvudbonad === null;
    const ut = {
      overdel: s.overdel || b.overdel,
      overdelFarg: valjFarg(s.overdel ? s.farger : [b.overdelFarg], b.hud),
    };
    if (!behallBonad) {
      ut.huvudbonad = s.huvudbonad;
      if (s.huvudbonadFarg) ut.huvudbonadFarg = s.huvudbonadFarg;
    }
    return ut;
  }

  /** Ett komplett utseende för personen i kategorins situation, redo för TeckenUtseende.los.
   *  Okänt namn ger null. */
  function personISituation(namn, kategoriId) {
    const p = PERSONER.find((x) => x.namn === namn);
    if (!p) return null;
    const sit = situationFor(kategoriId);
    const s = SITUATIONER[sit];
    return Object.assign({ id: p.namn }, grund(p), klader(p, sit), {
      situation: sit,
      bakgrund: Object.assign({}, s.bakgrund),
      rekvisita: Object.assign({}, s.rekvisita),
    });
  }

  /** K3: nästa person, aldrig samma som forraNamn. Returnerar namnet. */
  function nastaInomSex(forraNamn, slump) {
    slump = slump || Math.random;
    const kvar = PERSONER.filter((p) => p.namn !== forraNamn);
    const i = Math.min(kvar.length - 1, Math.floor(slump() * kvar.length));
    return kvar[i].namn;
  }

  /** Personens presentation (utan utseende), för en framtida personsida. */
  function person(namn) {
    const p = PERSONER.find((x) => x.namn === namn);
    return p ? { namn: p.namn, alder: p.alder, aldersgrupp: p.aldersgrupp, gillar: p.gillar, presentation: p.presentation } : null;
  }

  root.TeckenPersoner = {
    PERSONER, SITUATIONER, KATEGORI_SITUATION, DUKAR,
    NAMN: PERSONER.map((p) => p.namn),
    person, personISituation, situationFor, nastaInomSex,
  };
})(typeof window !== 'undefined' ? window : globalThis);
