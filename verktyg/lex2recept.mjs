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
import { tolka, LAGEFAMILJ, kodpunkt } from './transkription.mjs';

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

// B7/B35 (sprint 44): token steg.fingrar och steg.tvahand följer med till steget,
// så att en upplåst symbol inte tappas tyst ur receptet.
function medExtra(ut, r) {
  if (r.fingrar !== undefined) ut.fingrar = r.fingrar;
  if (r.tvahand !== undefined && ut.typ === 'för') ut.tvahand = r.tvahand;
  return ut;
}

function steg(r) {
  if (r.tvahand !== undefined && r.typ !== 'för') return null;
  if (r.typ === 'för') {
    if (!r.hall.length) return null;
    return medExtra({ typ: 'för', hall: hallVarde(r.hall), langd: LANGD_FOR, tid: TID_FOR }, r);
  }
  if (r.typ === 'cirkel') {
    if (r.u === undefined || r.w === undefined) return null;
    return medExtra({ typ: 'cirkel', u: r.u, w: r.w, radie: RADIE_CIRKEL, tid: TID_CIRKEL }, r);
  }
  if (r.typ === 'båge') {
    if (!r.hall.length) return null;
    return medExtra({ typ: 'båge', hall: hallVarde(r.hall), bukt: r.bukt ?? 'upp', langd: LANGD_FOR, tid: TID_BAGE }, r);
  }
  return null;
}

function hand(h) {
  const ut = { form: h.form };
  if (h.rikt !== undefined) ut.rikt = h.rikt;
  if (h.vrid !== undefined) ut.vrid = h.vrid;
  return ut;
}

// B36 (sprint 47): avgränsarna (token { avgr: true } i symboler.json, annars U+10C97C och
// U+10C960) delar transkriptionen i segment. Tomma segment hoppas över.
const AVGR_STANDARD = ['U+10C97C', 'U+10C960'];
function avgransare(symboler) {
  const koder = (symboler?.rader ?? []).filter((r) => r?.token?.avgr).map((r) => String(r.kod).toUpperCase());
  return new Set(koder.length ? koder : AVGR_STANDARD);
}

export function delaSegment(transkription, symboler) {
  const avgr = avgransare(symboler);
  const segment = [''];
  for (const c of [...String(transkription ?? '')]) {
    if (avgr.has(kodpunkt(c))) segment.push('');
    else segment[segment.length - 1] += c;
  }
  return segment.filter((x) => x.trim() !== '');
}

// Tolkar ett segment och omvandlar dess rörelser. Ger { t, rorelser } eller en lucka.
function tolkaSegment(text, symboler) {
  const t = tolka(text, symboler);
  if (t.luckor.length) return lucka(t.luckor[0].lucka, t.luckor[0].namn);
  if (t.okanda.length) return lucka('B28', 'okänd symbol ' + t.okanda[0]);
  if (t.V && t.V.form === undefined) return lucka('B28', 'passiva handen saknar handform');
  const rorelser = [];
  for (const r of t.rorelse) {
    if (!ENKLA.has(r.typ)) return lucka('B28', 'rörelsen ' + (r.typ ?? 'utan typ'));
    const s = steg(r);
    if (!s) return lucka('B28', 'ofullständig rörelse ' + r.typ);
    rorelser.push(s);
  }
  return { t, rorelser };
}

// Segment 2 och framåt blir steg efter föregående segment: formbyte ('form'), ny riktning
// eller vridning (på formbytet eller ett kort 'håll'), kontakt med ett nytt läge och sedan
// segmentets rörelser. Passiv hand i ett senare segment väntar på B36:s andra del.
function senareSegment(seg, nr, nu) {
  const { t, rorelser } = seg;
  const varfor = (x) => x + ' i segment ' + nr;
  if (t.V) return lucka('B36', varfor('passiv hand'));
  const ut = [];
  const h = t.H ? hand(t.H) : {};
  const byt = {};
  if (h.rikt !== undefined && h.rikt !== nu.rikt) byt.rikt = h.rikt;
  if (h.vrid !== undefined && h.vrid !== nu.vrid) byt.vrid = h.vrid;
  if (h.form !== undefined && h.form !== nu.form) ut.push({ typ: 'form', till: h.form, ...byt, tid: TID_HALL });
  else if (Object.keys(byt).length) ut.push({ typ: 'håll', ...byt, tid: TID_HALL });
  Object.assign(nu, h);
  if (t.kontakt) ut.push({ typ: 'kontakt', kontakt: motorLage(t.lage), tid: TID_FOR });
  else if (t.lage !== 'neutral') return lucka('B36', varfor('nytt läge utan kontakt'));
  if (!nu.tva && rorelser.some((s) => s.tvahand !== undefined)) return lucka('B28', 'tvåhandsrörelse utan passiv hand');
  ut.push(...rorelser);
  return ut;
}

// { segment: false } ger beteendet före B36 (hela transkriptionen som ett segment), för
// jämförelsen före/efter i npm run tecken.
export function lex2recept(rad, symboler, { segment: dela = true } = {}) {
  const { id, transkription, ord } = lasRad(rad);
  const delar = dela ? delaSegment(transkription, symboler) : [String(transkription ?? '')].filter((x) => x.trim() !== '');
  if (!delar.length) return lucka('B28', 'ingen handform');
  const segment = [];
  for (const d of delar) {
    const s = tolkaSegment(d, symboler);
    if (s.lucka) return s; // ett otolkbart segment gör hela tecknet otolkat
    segment.push(s);
  }
  const { t, rorelser } = segment[0];
  if (!t.H || t.H.form === undefined) return lucka('B28', 'ingen handform');
  if (!t.V && rorelser.some((s) => s.tvahand !== undefined)) return lucka('B28', 'tvåhandsrörelse utan passiv hand');

  const h = hand(t.H);
  const recept = { ord, lex: id, form: h.form };
  if (h.rikt !== undefined) recept.rikt = h.rikt;
  if (h.vrid !== undefined) recept.vrid = h.vrid;
  if (t.V) recept.V = { ...hand(t.V), start: { lage: 'neutralmitt' }, steg: [] };
  const plats = t.V ? 'andra' : motorLage(t.lage);
  recept.start = t.kontakt ? { kontakt: plats } : { lage: plats };
  const alla = [...rorelser];
  const nu = { ...h, tva: Boolean(t.V) };
  for (let i = 1; i < segment.length; i++) {
    const s = senareSegment(segment[i], i + 1, nu);
    if (s.lucka) return s;
    alla.push(...s);
  }
  recept.steg = [{ typ: 'håll', tid: TID_HALL }, ...alla, { typ: 'håll', tid: TID_HALL }];
  return recept;
}

export default lex2recept;
