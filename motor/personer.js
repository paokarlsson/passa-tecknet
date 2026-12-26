/* Tio återkommande personer med namn.
 *
 * Spelet och pluggläget ska kännas som att man träffar samma personer igen, inte en ny
 * främling för varje tecken. Varje person bygger på en förvald tecknare i TeckenUtseende.FORVAL
 * (samma mått och ansikte) och har egna kläder som ingen annan har: egen tröjfärg och egen
 * kombination av plagg, mönster och huvudbonad. Kläderna är desamma i alla situationer, så att
 * personen går att känna igen och så att fyra personer bredvid varandra aldrig är likadant klädda.
 * Teckenets kategori styr bakgrunden och rekvisitan.
 *
 * Färgregler (R7): tröjan, mönstret och hängslena når alla minst 3:1 mot duken och händerna når
 * minst 2,6:1 mot dem. Det testas i test/k8-personer.test.js. Med hudton 4 klarar bara svart och
 * färgerna i TeckenUtseende.MORKTYG kravet.
 *
 * Kofi: den mörkaste hudtonen (HUD[5]) kan inte nå 2,6:1 mot någon tröjfärg som samtidigt
 * når 3:1 mot den ljusa duken (det finns ingen luminans som klarar båda). Teamets val
 * 2026-12-20, kan ändras av produktägaren: personen Kofi får hudton 4, fortfarande den
 * mörkaste i gruppen. Förvalet Kofi i utseende.js är oförändrat. */
import * as U from './utseende.js';

/** Dukens två färger (ljust och mörkt läge), samma som test/r7-kontrast.test.js. */
export const DUKAR = ['#eef1f4', '#e3e8ec'];

/** Personerna. namn är också namnet på förvalet i FORVAL, andring det som skiljer personen från
 *  förvalet: kläderna, och Kofis hudton (se ovan). */
export const PERSONER = [
  { namn: 'Alma', alder: 34, aldersgrupp: 'vuxen', gillar: 'att sticka och dricka te',
    presentation: 'Alma är 34 år, jobbar som sjuksköterska och stickar mössor till hela släkten.',
    andring: { overdel: 'tröja', overdelFarg: 'rosa', monster: 'ränder', monsterFarg: 'vinröd', underdel: 'byxor', underdelFarg: 'jeans' } },
  { namn: 'Samir', alder: 41, aldersgrupp: 'vuxen', gillar: 'att laga mat åt många',
    presentation: 'Samir är 41 år, har tre barn och lagar gärna middag åt hela gården.',
    andring: { overdel: 'skjorta', overdelFarg: 'vinröd', monster: 'rutor', monsterFarg: 'grafit', underdel: 'byxor', underdelFarg: 'beige' } },
  { namn: 'Ingrid', alder: 72, aldersgrupp: 'äldre', gillar: 'korsord och långa promenader',
    presentation: 'Ingrid är 72 år, pensionerad lärare och går en lång promenad varje morgon.',
    andring: { overdel: 'skjorta', overdelFarg: 'gul', monster: 'prickar', monsterFarg: 'brun', underdel: 'kjol', underdelFarg: 'grafit' } },
  { namn: 'Kofi', alder: 28, aldersgrupp: 'vuxen', gillar: 'fotboll och att resa',
    presentation: 'Kofi är 28 år, tränar ett fotbollslag och planerar alltid nästa resa.',
    andring: { hud: 4, overdel: 't-shirt', overdelFarg: 'svart', monster: 'lodräta', monsterFarg: 'skog', underdel: 'shorts', underdelFarg: 'vit' } },
  { namn: 'Tage', alder: 9, aldersgrupp: 'barn', gillar: 'djur, mest av allt hundar',
    presentation: 'Tage är 9 år, går i trean och vill ha en egen hund.',
    andring: { overdel: 't-shirt', overdelFarg: 'röd', monster: 'ränder', monsterFarg: 'marin', underdel: 'shorts', underdelFarg: 'jeans' } },
  { namn: 'Nora', alder: 30, aldersgrupp: 'vuxen', gillar: 'basket och att fika',
    presentation: 'Nora är 30 år, kör rullstol, spelar basket och bjuder gärna på fika.',
    andring: { overdel: 'huvtröja', overdelFarg: 'grön', underdel: 'byxor', underdelFarg: 'marin', huvudbonad: 'pannband', huvudbonadFarg: 'gul' } },
  { namn: 'Mei', alder: 26, aldersgrupp: 'vuxen', gillar: 'att odla och att måla',
    presentation: 'Mei är 26 år, sköter en kolonilott och målar tavlor av grönsakerna.',
    andring: { overdel: 'tröja', overdelFarg: 'brun', hangslen: 'hängselbyxor', underdel: 'byxor', underdelFarg: 'jeans' } },
  { namn: 'Olle', alder: 68, aldersgrupp: 'äldre', gillar: 'att fiska och snickra',
    presentation: 'Olle är 68 år, bygger fågelholkar och fiskar abborre varje sommar.',
    andring: { overdel: 'skjorta', overdelFarg: 'jeans', hangslen: 'hängslen', hangslenFarg: 'vinröd', underdel: 'byxor', underdelFarg: 'grafit' } },
  { namn: 'Lea', alder: 37, aldersgrupp: 'vuxen', gillar: 'att läsa deckare och baka',
    presentation: 'Lea är 37 år, jobbar på bibliotek och bakar bröd varje helg.',
    andring: { overdel: 'tröja', overdelFarg: 'plommon', underdel: 'kjol', underdelFarg: 'grafit' } },
  { namn: 'Ravi', alder: 45, aldersgrupp: 'vuxen', gillar: 'schack och att cykla',
    presentation: 'Ravi är 45 år, kör buss och cyklar till jobbet året runt.',
    andring: { overdel: 'huvtröja', overdelFarg: 'natt', underdel: 'byxor', underdelFarg: 'beige' } },
];
for (const p of PERSONER) {
  p.forval = U.FORVAL.find((f) => f.namn === p.namn);
  if (!p.forval) throw new Error('personer.js: förvalet ' + p.namn + ' saknas i FORVAL');
}

/** Situationerna: bakgrund och rekvisita. */
export const SITUATIONER = {
  hemma: {
    bakgrund: { namn: 'vardagsrum', farg: '#f4efe6' }, rekvisita: { namn: 'soffkudde' },
  },
  'skola-jobb': {
    bakgrund: { namn: 'klassrum', farg: '#eef2f7' }, rekvisita: { namn: 'bok' },
  },
  'mat-fika': {
    bakgrund: { namn: 'kök', farg: '#f7efe4' }, rekvisita: { namn: 'kaffekopp' },
  },
  'ute-väder': {
    bakgrund: { namn: 'park', farg: '#e9f1f6' }, rekvisita: { namn: 'paraply' },
  },
  resa: {
    bakgrund: { namn: 'perrong', farg: '#f1eef6' }, rekvisita: { namn: 'resväska' },
  },
  djur: {
    bakgrund: { namn: 'hage', farg: '#eef5ea' }, rekvisita: { namn: 'hund' },
  },
  standard: {
    bakgrund: { namn: 'duk', farg: '#eef1f4' }, rekvisita: { namn: 'ingen' },
  },
};

/** Teckenkategori (id i data/omfang.json) -> situation. Övriga kategorier ger standard. */
export const KATEGORI_SITUATION = {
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
export const RESA_TECKEN = ['bil', 'resa', 'buss', 'tåg', 'cykel', 'väg', 'semester', 'biljett', 'hamn', 'tunnelbana', 'utomlands', 'bro', 'åka'];

/** Den situation som en kategori (eller ett situationsnamn) ger. Med ett tecken-id kan tecknet
 *  styra situationen inom resa-vader; utan tecken-id (eller i andra kategorier) gäller kategorin. */
export function situationFor(kategoriId, teckenId) {
  if (Object.prototype.hasOwnProperty.call(SITUATIONER, kategoriId)) return kategoriId;
  if (kategoriId === 'resa-vader' && teckenId !== undefined && teckenId !== null) {
    return RESA_TECKEN.includes(teckenId) ? 'resa' : 'ute-väder';
  }
  return KATEGORI_SITUATION[kategoriId] || 'standard';
}

/** Ett komplett utseende för personen i kategorins situation, redo för TeckenUtseende.los.
 *  Okänt namn ger null. */
export function personISituation(namn, kategoriId, teckenId) {
  const p = PERSONER.find((x) => x.namn === namn);
  if (!p) return null;
  const sit = situationFor(kategoriId, teckenId);
  const s = SITUATIONER[sit];
  return Object.assign({ id: p.namn }, p.forval, p.andring, {
    situation: sit,
    bakgrund: Object.assign({}, s.bakgrund),
    rekvisita: Object.assign({}, s.rekvisita),
  });
}

/** Nästa person, aldrig samma som forraNamn. Returnerar namnet. */
export function nastaPerson(forraNamn, slump) {
  slump = slump || Math.random;
  const kvar = PERSONER.filter((p) => p.namn !== forraNamn);
  const i = Math.min(kvar.length - 1, Math.floor(slump() * kvar.length));
  return kvar[i].namn;
}

/**
 * Personen som ska teckna en mening, så att det som sägs stämmer med vem som säger det.
 * "Jag heter Alma" (jag, namn, ALMA) tecknas alltid av Alma. En mening om Kofi eller till Tage tecknas
 * av någon annan än den personen. Annars, och utan mening, som nastaPerson. Returnerar namnet.
 */
export function tecknareFor(mening, forraNamn, slump) {
  slump = slump || Math.random;
  const tecken = (mening && mening.tecken) || [];
  const namnVid = (t) => {
    const p = t && typeof t.bokstavera === 'string' && PERSONER.find((x) => x.namn.toUpperCase() === t.bokstavera.toUpperCase());
    return p ? p.namn : null;
  };
  const namnda = tecken.map(namnVid);
  const egen = namnda.find((n, i) => n && tecken[i - 1] === 'namn' && tecken[i - 2] === 'jag');
  if (egen) return egen;
  const kvar = PERSONER.filter((p) => p.namn !== forraNamn && !namnda.includes(p.namn));
  return kvar[Math.min(kvar.length - 1, Math.floor(slump() * kvar.length))].namn;
}

/** antal olika personer i slumpad ordning (högst alla). Returnerar namnen. */
export function olikaPersoner(antal, slump) {
  slump = slump || Math.random;
  const kvar = PERSONER.map((p) => p.namn), ut = [];
  while (ut.length < antal && kvar.length) {
    ut.push(kvar.splice(Math.min(kvar.length - 1, Math.floor(slump() * kvar.length)), 1)[0]);
  }
  return ut;
}

/** Personens presentation (utan utseende), för sidan Möt tecknarna. */
export function person(namn) {
  const p = PERSONER.find((x) => x.namn === namn);
  return p ? { namn: p.namn, alder: p.alder, aldersgrupp: p.aldersgrupp, gillar: p.gillar, presentation: p.presentation } : null;
}

/** Situationens rekvisita som en liten inline-SVG (viewBox 0 0 48 48, 2–4 enkla former,
 *  inga externa resurser). Visas i dukens nedre vänstra hörn, aria-hidden (ren dekor). */
const SVG_START = '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false">';
export const REKVISITA_SVG = {
  soffkudde: SVG_START + '<rect x="6" y="14" width="36" height="22" rx="8" fill="#c8553d"/><rect x="12" y="19" width="24" height="12" rx="5" fill="#e08e6d"/><circle cx="24" cy="25" r="2" fill="#7a2e22"/></svg>',
  bok: SVG_START + '<path d="M24 12 L6 9 V37 L24 40 Z" fill="#2f6f9f"/><path d="M24 12 L42 9 V37 L24 40 Z" fill="#4a90c2"/><path d="M24 12 V40" stroke="#1d3f5c" stroke-width="2"/></svg>',
  kaffekopp: SVG_START + '<path d="M18 6 q-3 4 0 8 M25 6 q-3 4 0 8" fill="none" stroke="#8a8f98" stroke-width="2" stroke-linecap="round"/><rect x="10" y="18" width="24" height="22" rx="4" fill="#ffffff" stroke="#6b4a3a" stroke-width="2"/><path d="M34 23 h4 a5 5 0 0 1 0 10 h-4" fill="none" stroke="#6b4a3a" stroke-width="3"/><rect x="13" y="21" width="18" height="5" fill="#6b4a3a"/></svg>',
  paraply: SVG_START + '<path d="M4 24 A20 18 0 0 1 44 24 Z" fill="#d6336c"/><path d="M24 24 V38 a4 4 0 0 1 -8 0" fill="none" stroke="#3b3f46" stroke-width="3" stroke-linecap="round"/><path d="M24 6 V9" stroke="#3b3f46" stroke-width="3" stroke-linecap="round"/></svg>',
  resväska: SVG_START + '<path d="M18 14 V9 h12 v5" fill="none" stroke="#3b3f46" stroke-width="3"/><rect x="6" y="14" width="36" height="26" rx="4" fill="#2b8a6e"/><rect x="6" y="24" width="36" height="3" fill="#1d5e4b"/></svg>',
  hund: SVG_START + '<ellipse cx="22" cy="30" rx="13" ry="7" fill="#8b5a2b"/><circle cx="36" cy="22" r="6" fill="#8b5a2b"/><path d="M12 36 V43 M18 36 V43 M26 36 V43 M32 36 V43 M9 28 L4 22" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="21" r="1.3" fill="#1d2430"/></svg>',
};

/** SVG-strängen för rekvisitan, eller '' för 'ingen' och okända namn. */
export function rekvisitaSvg(namn) {
  return Object.prototype.hasOwnProperty.call(REKVISITA_SVG, namn) ? REKVISITA_SVG[namn] : '';
}

/** Personernas namn, i samma ordning som PERSONER. */
export const NAMN = PERSONER.map((p) => p.namn);
