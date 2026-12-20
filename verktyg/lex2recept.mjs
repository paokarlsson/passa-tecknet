// Omvandlaren (B28): lexikonrad -> receptutkast.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Alla recept härifrån är ogranskade utkast (maskinomvandlade) tills
// döva granskare godkänt dem. De skrivs inte till data/tecken.json.
//
// lex2recept(rad, symboler) tar en lexikonrad, antingen dumpens fältlista
// [id, transkription, ord, ...] eller ett objekt { id, transkription, ord }, och
// symboler.json (läses bara som data). Transkriptionen tolkas med tolka() ur
// verktyg/transkription.mjs (ägs av Lexikonkontroll och ändras inte här).
//
// Resultat:
//   - ett recept { ord, lex, form, rikt, vrid, [V], start, steg } för enkla rörelser
//     (för, kontakt, båge, cirkel). Mun är neutral (inget mun-fält), inga varianter.
//   - { lucka: 'Bxx', etikett: 'kräver Bxx' } om transkriptionen har en lucksymbol,
//     en okänd symbol eller en rörelse som omvandlaren inte klarar än.
// Funktionen är deterministisk: ingen slump, inget datum, fast nyckelordning.
import { tolka, LAGEFAMILJ } from './transkription.mjs';

// Standardtider och storlekar för utkast (sekunder och meter).
const TID_FOR = 0.3;
const TID_CIRKEL = 0.6;
const TID_BAGE = 0.4;
const TID_HALL = 0.1;
const LANGD_FOR = 0.12;
const RADIE_CIRKEL = 0.03;

const ENKLA = new Set(['för', 'kontakt', 'båge', 'cirkel']);

function lasRad(rad) {
  if (Array.isArray(rad)) return { id: String(rad[0] ?? ''), transkription: rad[1] ?? '', ord: rad[2] ?? '' };
  const r = rad ?? {};
  return { id: String(r.id ?? r.lex ?? ''), transkription: r.transkription ?? '', ord: r.ord ?? '' };
}

const lucka = (kod, varfor) => {
  const ut = { lucka: kod, etikett: 'kräver ' + kod };
  if (varfor) ut.orsak = varfor;
  return ut;
};

// Lexikonets läge (t.ex. 'panna') -> motorns kontaktpunkt (första i familjen).
const motorLage = (lage) => (LAGEFAMILJ[lage] ?? [lage])[0];

// En lista med ett håll blir en sträng, annars en kopia av listan.
const hallVarde = (h) => (h.length === 1 ? h[0] : [...h]);

function steg(r) {
  if (r.typ === 'för') {
    if (!r.hall.length) return null;
    return { typ: 'för', hall: hallVarde(r.hall), langd: LANGD_FOR, tid: TID_FOR };
  }
  if (r.typ === 'cirkel') {
    if (r.u === undefined || r.w === undefined) return null;
    return { typ: 'cirkel', u: r.u, w: r.w, radie: RADIE_CIRKEL, tid: TID_CIRKEL };
  }
  if (r.typ === 'båge') {
    if (!r.hall.length) return null;
    return { typ: 'båge', hall: hallVarde(r.hall), bukt: r.bukt ?? 'upp', langd: LANGD_FOR, tid: TID_BAGE };
  }
  return null;
}

function hand(h) {
  const ut = { form: h.form };
  if (h.rikt !== undefined) ut.rikt = h.rikt;
  if (h.vrid !== undefined) ut.vrid = h.vrid;
  return ut;
}

export function lex2recept(rad, symboler) {
  const { id, transkription, ord } = lasRad(rad);
  const t = tolka(transkription, symboler);
  if (t.luckor.length) return lucka(t.luckor[0].lucka, t.luckor[0].namn);
  if (t.okanda.length) return lucka('B28', 'okänd symbol ' + t.okanda[0]);
  if (!t.H || t.H.form === undefined) return lucka('B28', 'ingen handform');
  if (t.V && t.V.form === undefined) return lucka('B28', 'passiva handen saknar handform');
  const rorelser = [];
  for (const r of t.rorelse) {
    if (!ENKLA.has(r.typ)) return lucka('B28', 'rörelsen ' + (r.typ ?? 'utan typ'));
    const s = steg(r);
    if (!s) return lucka('B28', 'ofullständig rörelse ' + r.typ);
    rorelser.push(s);
  }

  const h = hand(t.H);
  const recept = { ord, lex: id, form: h.form };
  if (h.rikt !== undefined) recept.rikt = h.rikt;
  if (h.vrid !== undefined) recept.vrid = h.vrid;
  if (t.V) recept.V = { ...hand(t.V), start: { lage: 'neutralmitt' }, steg: [] };
  const plats = t.V ? 'andra' : motorLage(t.lage);
  recept.start = t.kontakt ? { kontakt: plats } : { lage: plats };
  recept.steg = [{ typ: 'håll', tid: TID_HALL }, ...rorelser, { typ: 'håll', tid: TID_HALL }];
  return recept;
}

export default lex2recept;
