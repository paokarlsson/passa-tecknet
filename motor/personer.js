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

  /** Tecknen i resa-vader som handlar om att resa (listan i data/omfang.json). Övriga tecken i
   *  kategorin (väder och natur) ger ute-väder. */
  const RESA_TECKEN = ['bil', 'resa', 'buss', 'tåg', 'cykel', 'väg', 'semester', 'biljett', 'hamn', 'tunnelbana', 'utomlands', 'bro', 'åka'];

  /** Den situation som en kategori (eller ett situationsnamn) ger. Med ett tecken-id kan tecknet
   *  styra situationen inom resa-vader; utan tecken-id (eller i andra kategorier) gäller kategorin. */
  function situationFor(kategoriId, teckenId) {
    if (Object.prototype.hasOwnProperty.call(SITUATIONER, kategoriId)) return kategoriId;
    if (kategoriId === 'resa-vader' && teckenId !== undefined && teckenId !== null) {
      return RESA_TECKEN.includes(teckenId) ? 'resa' : 'ute-väder';
    }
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
  function personISituation(namn, kategoriId, teckenId) {
    const p = PERSONER.find((x) => x.namn === namn);
    if (!p) return null;
    const sit = situationFor(kategoriId, teckenId);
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

  /** K8: situationens rekvisita som en liten inline-SVG (viewBox 0 0 48 48, 2–4 enkla former,
   *  inga externa resurser). Visas i dukens nedre vänstra hörn, aria-hidden (ren dekor). */
  const SVG_START = '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">';
  const REKVISITA_SVG = {
    soffkudde: SVG_START + '<rect x="6" y="14" width="36" height="22" rx="8" fill="#c8553d"/><rect x="12" y="19" width="24" height="12" rx="5" fill="#e08e6d"/><circle cx="24" cy="25" r="2" fill="#7a2e22"/></svg>',
    bok: SVG_START + '<path d="M24 12 L6 9 V37 L24 40 Z" fill="#2f6f9f"/><path d="M24 12 L42 9 V37 L24 40 Z" fill="#4a90c2"/><path d="M24 12 V40" stroke="#1d3f5c" stroke-width="2"/></svg>',
    kaffekopp: SVG_START + '<path d="M18 6 q-3 4 0 8 M25 6 q-3 4 0 8" fill="none" stroke="#8a8f98" stroke-width="2" stroke-linecap="round"/><rect x="10" y="18" width="24" height="22" rx="4" fill="#ffffff" stroke="#6b4a3a" stroke-width="2"/><path d="M34 23 h4 a5 5 0 0 1 0 10 h-4" fill="none" stroke="#6b4a3a" stroke-width="3"/><rect x="13" y="21" width="18" height="5" fill="#6b4a3a"/></svg>',
    paraply: SVG_START + '<path d="M4 24 A20 18 0 0 1 44 24 Z" fill="#d6336c"/><path d="M24 24 V38 a4 4 0 0 1 -8 0" fill="none" stroke="#3b3f46" stroke-width="3" stroke-linecap="round"/><path d="M24 6 V9" stroke="#3b3f46" stroke-width="3" stroke-linecap="round"/></svg>',
    resväska: SVG_START + '<path d="M18 14 V9 h12 v5" fill="none" stroke="#3b3f46" stroke-width="3"/><rect x="6" y="14" width="36" height="26" rx="4" fill="#2b8a6e"/><rect x="6" y="24" width="36" height="3" fill="#1d5e4b"/></svg>',
    hund: SVG_START + '<ellipse cx="22" cy="30" rx="13" ry="7" fill="#8b5a2b"/><circle cx="36" cy="22" r="6" fill="#8b5a2b"/><path d="M12 36 V43 M18 36 V43 M26 36 V43 M32 36 V43 M9 28 L4 22" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="21" r="1.3" fill="#1d2430"/></svg>',
  };

  /** K8: SVG-strängen för rekvisitan, eller '' för 'ingen' och okända namn. */
  function rekvisitaSvg(namn) {
    return Object.prototype.hasOwnProperty.call(REKVISITA_SVG, namn) ? REKVISITA_SVG[namn] : '';
  }

  root.TeckenPersoner = {
    PERSONER, SITUATIONER, KATEGORI_SITUATION, RESA_TECKEN, DUKAR, REKVISITA_SVG,
    NAMN: PERSONER.map((p) => p.namn),
    person, personISituation, situationFor, nastaInomSex, rekvisitaSvg,
  };
})(typeof window !== 'undefined' ? window : globalThis);
