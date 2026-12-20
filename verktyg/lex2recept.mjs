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

const ENKLA = new Set(['för', 'kontakt', 'båge', 'cirkel', 'slå', 'vrid', 'upprepa', 'form']);

// B42 (sprint 50): slå, vrid och upprepa.
// - slå (U+10C971) blir motorns steg 'slå' (handen slås kring handleden) åt modifikatorns
//   håll. 'i sidled' (u/w, t.ex. nej) blir slag åt w och tillbaka, upprepat en gång.
// - vrid (U+10C972) blir motorns steg 'vrid' med till = modifikatorns håll, samma fält som
//   formbytet mellan segmenten sätter (vrid).
// - upprepa (U+10C97B) lägger stegen före symbolen i ett steg { typ: 'upprepa', n: 2 }.
//   Står upprepa ensamt (t.ex. äta: 'upprepade kontakter') lyfts handen kort och tar
//   kontakt med startläget igen, två gånger.
// B42: tecken utan transkription (t.ex. döv 09448) får en egen lucka-kod. F1 (hitta
// granskare): tecknet måste beskrivas av en människa, omvandlaren har inget att läsa.
export const LUCKA_UTAN_HANDFORM = 'F1';
const TID_SLA = 0.22;
const TID_VRID = 0.25;
const GRADER_SLA = 40;
// E5 (sprint 58): regler för pilottecken som föll i kontrolleraTecken (motor/kontroll.js).
// - Handleden (GRANS.handled 51°): när handen vrids eller slås kring handleden (vrid, slå)
//   direkt efter en för-rörelse tar vridningen handledens marginal, så den för-rörelsen
//   kortas till LANGD_FOR_VRID, halva LANGD_FOR (teckenspråk 05382: 51,4° -> under 51° för alla förvalda tecknare), även över en segmentgräns.
// - Farten (GRANS.fart 2,2 m/s): en kontakt i ett senare segment flyttar handen till ett nytt
//   ställe och får TID_KONTAKT_NY i stället för TID_FOR. Ett upprepat formbyte (vem 00123)
//   får TID_FORM_UPPREPAD per byte.
// - Ett senare segment med kontakt men utan eget läge (lage 'neutral') tar kontakt där
//   föregående segment var, t.ex. mot den passiva handen ('andra'), inte i neutralrummet.
// - Kroppen: en startkontakt mot hakan eller bålen lyfts LYFT_KROPP framåt (motorns lyft,
//   lyftHall 'fram' = längs kroppens normal), så att handen slutar vid ytan i stället för
//   inne i bålen (vem 00123: 29 mm in i bålen).
const LANGD_FOR_VRID = 0.06;
const TID_KONTAKT_NY = 0.45;
const TID_FORM_UPPREPAD = 0.4;
const LYFT_KROPP = 0.04;
const LYFT_LAGEN = new Set(['haka', 'hals', 'axel', 'bröst', 'bröstsida', 'mage']);
// E5 (sprint 59): hörande (02664) och förstå (02570).
// - Sidhuvudet: en startkontakt mot örat eller tinningen lyfts LYFT_SIDHUVUD utåt i sidled och
//   framåt (lyftHall ['höger', 'fram'], speglas för vänsterhanden). Pekfingret i hörande pekar in
//   mot huvudet, så hakans och bålens 0,04 m räcker inte: fingret gick 79 mm in i huvudet. Lyftet
//   är minst 0,05 m från huvudytan längs normalen; 0,09 m ger 0 fel för alla förvalda tecknare
//   (0,07 m gav 13-20 mm in i huvudet).
// - Pannan och huvudet: ett tecken som börjar i ett läge (utan kontakt) vid pannan eller hjässan
//   och sedan förs uppåt eller vrids får startläget sänkt (flytt ned) med KLAM_PANNA plus
//   uppåtrörelsens amplitud och flyttat FRAM_PANNA framåt (bort från pannan), så att handen plus
//   rörelsen håller sig inom bildrutan (förstå: 99 mm över bildrutans överkant -> 0 fel). Ett
//   uppåtriktat pekfinger vid pannan står redan ca 50 mm över rutan, därav KLAM_PANNA 0,08 m;
//   utan framflyttet går fingret in i pannan (1-7 mm).
const LYFT_SIDHUVUD = 0.09;
const SIDHUVUD = new Set(['öra', 'tinning']);
const KLAM_PANNA = 0.08;
const FRAM_PANNA = 0.04;
const HUVUD_TOPP = new Set(['panna', 'hjässa', 'pannsida']);
// E4 (sprint 61): korta rörelser. 'förs kort framåt' (U+10C975) och 'förs kort nedåt' (U+10C978)
// har token steg.langd LANGD_KORT i symboler.json: en kort rörelse på 0,06 m och 0,3 s, samma
// längd som halva för-rörelsen före vrid eller slå (sprint 58). du (02817), din (00275), barn (00257).
// jag (02798) parkerades i sprint 61 och får en egen regel i sprint 62 (pekning mot kroppen, nedan).
export const LANGD_KORT = 0.06;
// E4 (sprint 62): pekning mot den egna kroppen (jag 02798: 'Pekfingret, inåtriktat och högervänt,
// förs inåt till kontakt med bröstet'). Ett pekfinger som pekar rakt inåt (rikt 'in') mot bålen
// bröt handleden (52-64°) och gick in i bålen. Regeln: när pekfingret är inåtriktat och tecknet
// börjar vid bålen (bröst, mage m.fl., med eller utan kontakt) och förs inåt till kontakt där,
// - pekar fingret inåt och lite mot kroppens mitt (RIKT_PEK_KROPP, vänster för högerhanden,
//   speglas av motorn för vänsterhanden), som när man pekar på sig själv med handleden rak,
// - börjar handen LYFT_PEK_START framför läget (startkontakt med lyft, läge 'bröst') och
// - rörelsen 'förs inåt till kontakt' blir ett kontaktsteg till samma läge med lyftet
//   LYFT_KROPP (handen slutar vid ytan, samma lyft som bålens startkontakter).
// 0 fel i kontrolleraTecken för alla förvalda tecknare (sprint 62).
// E4 (sprint 62): fram och tillbaka. Rörelserna i sidled (U+10C964), i djupled (U+10C965) och i
// höjdled (U+10C968) har token steg.tur true i symboler.json: handen förs åt tokenens håll och
// tillbaka, ett par gånger (upprepa n 2), halva LANGD_FOR och halva TID_FOR per sträcka, som i
// växelvis (bil). Före sprint 62 blev de bara en sträcka åt första hållet (bror 03563 'förs fram
// och in ett par gånger', syster 03513 'förs åt vänster och höger ett par gånger', vatten 05627
// 'förs upp och ner ett par gånger').
function turOchRetur(s) {
  if (s.typ !== 'för' || !s.tur) return s;
  const { tur, ...fram } = s;
  if (typeof fram.hall !== 'string' || !SIDLED[fram.hall]) return fram;
  const del = { ...fram, langd: LANGD_FOR / 2, tid: TID_FOR / 2 };
  return { typ: 'upprepa', n: 2, steg: [del, { ...del, hall: SIDLED[fram.hall] }] };
}
export const RIKT_PEK_KROPP = Object.freeze(['in', 'in', 'vänster']);
export const LYFT_PEK_START = 0.12;
const SIDLED = { vänster: 'höger', höger: 'vänster', upp: 'ned', ned: 'upp', fram: 'in', in: 'fram' };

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
    // Sprint 50: ett för-steg med tvahand får sakna håll (motorns expanderaTvahand väljer det).
    if (!r.hall.length && r.tvahand === undefined) return null;
    const ut = { typ: 'för', langd: typeof r.langd === 'number' ? r.langd : LANGD_FOR, tid: TID_FOR };
    if (r.hall.length) ut.hall = hallVarde(r.hall);
    if (r.tur === true) ut.tur = true;
    return medExtra(ut, r);
  }
  if (r.typ === 'cirkel') {
    if (r.u === undefined || r.w === undefined) return null;
    return medExtra({ typ: 'cirkel', u: r.u, w: r.w, radie: RADIE_CIRKEL, tid: TID_CIRKEL }, r);
  }
  if (r.typ === 'slå') {
    const hall = r.hall.length ? r.hall[r.hall.length - 1] : r.w;
    if (hall === undefined) return null;
    const sla = { typ: 'slå', hall, grader: GRADER_SLA, tid: TID_SLA };
    if (r.hall.length || !SIDLED[hall]) return sla;
    return { typ: 'upprepa', n: 2, steg: [sla, { ...sla, hall: SIDLED[hall] }] };
  }
  if (r.typ === 'vrid') {
    const till = r.hall.length ? r.hall[r.hall.length - 1] : r.w;
    if (till === undefined) return null;
    return { typ: 'vrid', till, tid: TID_VRID };
  }
  if (r.typ === 'upprepa') return { upprepa: true };
  if (r.typ === 'form') return r.till === undefined ? null : { typ: 'form', till: r.till, tid: TID_HALL * 2 };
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
// U+10C960) delar transkriptionen i segment. Tomma segment hoppas över. E4 (sprint 72):
// standardavgränsarna gäller alltid, även när symboler.json har egna avgr-rader (union).
const AVGR_STANDARD = ['U+10C97C', 'U+10C960'];
function avgransare(symboler) {
  const koder = (symboler?.rader ?? []).filter((r) => r?.token?.avgr).map((r) => String(r.kod).toUpperCase());
  return new Set([...AVGR_STANDARD, ...koder]);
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
  // B42 (sprint 51): en passiv hand i ett senare segment (förlåt: kontakt ovanpå flata handen
  // i segment 2) läses som i segment 1: en stilla vänsterhand (V) som står i neutralrummet
  // hela tecknet. Finns redan en passiv hand måste den vara densamma.
  if (t.V) {
    const v = hand(t.V);
    if (nu.V && JSON.stringify(nu.V) !== JSON.stringify(v)) return lucka('B36', varfor('ny passiv hand'));
    if (t.vaxelvis) return lucka('B42', varfor('växelvis'));
    nu.V = v;
    nu.tva = true;
  }
  const ut = [];
  const h = t.H ? hand(t.H) : {};
  if (t.V && !t.H) return lucka('B36', varfor('passiv hand utan aktiv hand'));
  const byt = {};
  if (h.rikt !== undefined && h.rikt !== nu.rikt) byt.rikt = h.rikt;
  if (h.vrid !== undefined && h.vrid !== nu.vrid) byt.vrid = h.vrid;
  if (h.form !== undefined && h.form !== nu.form) ut.push({ typ: 'form', till: h.form, ...byt, tid: TID_HALL });
  else if (Object.keys(byt).length) ut.push({ typ: 'håll', ...byt, tid: TID_HALL });
  Object.assign(nu, h);
  if (t.kontakt) {
    const mal = t.lage === 'neutral' && nu.lage ? nu.lage : motorLage(t.lage);
    ut.push({ typ: 'kontakt', kontakt: mal, tid: TID_KONTAKT_NY });
    nu.lage = mal;
  } else if (t.lage !== 'neutral') return lucka('B36', varfor('nytt läge utan kontakt'));
  if (!nu.tva && rorelser.some((s) => s.tvahand !== undefined)) return lucka('B28', 'tvåhandsrörelse utan passiv hand');
  ut.push(...rorelser);
  return ut;
}

// B42: ersätter markören { upprepa: true } med ett upprepa-steg runt stegen före den.
// Utan steg före (bara en startkontakt) lyfts handen och tar kontakt igen.
function upprepning(alla, start) {
  const ut = [];
  for (const s of alla) {
    if (!s.upprepa) { ut.push(s); continue; }
    // Sprint 50: tvahand gäller bara högerhandens steg på toppnivå (validera.js), så en
    // upprepad tvåhandsrörelse (vad: förs mot varandra, upprepas) skrivs ut: fram, tillbaka, fram.
    if (ut.length && ut.some((x) => x.tvahand !== undefined)) {
      if (!ut.every((x) => x.tvahand === 'konvergera' || x.tvahand === 'divergera')) return lucka('B28', 'upprepad tvåhandsrörelse');
      const tillbaka = ut.slice().reverse().map((x) => ({ ...x, tvahand: x.tvahand === 'konvergera' ? 'divergera' : 'konvergera' }));
      ut.push(...tillbaka, ...ut.map((x) => ({ ...x })));
      continue;
    }
    if (ut.length) {
      const inre = ut.every((x) => x.typ === 'form') ? ut.map((x) => ({ ...x, tid: TID_FORM_UPPREPAD })) : ut.slice();
      ut.splice(0, ut.length, { typ: 'upprepa', n: 2, steg: inre });
      continue;
    }
    if (start.kontakt === undefined) return lucka('B28', 'upprepa utan rörelse före');
    ut.push({ typ: 'upprepa', n: 2, steg: [
      { typ: 'för', hall: 'fram', langd: LANGD_FOR / 3, tid: 0.15 },
      { typ: 'kontakt', kontakt: start.kontakt, tid: 0.15 },
    ] });
  }
  return ut;
}

// E4 (sprint 62): pekning mot den egna kroppen. Ger de nya rörelsestegen (och skriver om
// riktningen och startläget i recept) eller null om regeln inte gäller. Gäller en hand med
// inåtriktat pekfinger vid bålen, där rörelsen är 'förs inåt' följt av kontakt med samma läge
// (eller bara kontakten).
function pekningMotKroppen(recept, alla) {
  if (recept.V || recept.hander || recept.form !== 'pek' || recept.rikt !== 'in') return null;
  const lage = recept.start.kontakt ?? recept.start.lage;
  if (!LYFT_LAGEN.has(lage)) return null;
  const inat = (x) => x.typ === 'för' && [].concat(x.hall ?? []).every((h) => h === 'in');
  const rest = alla.length && inat(alla[0]) ? alla.slice(1) : alla;
  if (rest.length !== 1 || rest[0].typ !== 'kontakt' || rest[0].kontakt !== lage) return null;
  recept.rikt = [...RIKT_PEK_KROPP];
  recept.start = { kontakt: lage, lyft: LYFT_PEK_START };
  return [{ typ: 'kontakt', kontakt: lage, lyft: LYFT_KROPP, tid: TID_FOR }];
}

// { segment: false } ger beteendet före B36 (hela transkriptionen som ett segment), för
// jämförelsen före/efter i npm run tecken.
export function lex2recept(rad, symboler, { segment: dela = true } = {}) {
  const { id, transkription, ord } = lasRad(rad);
  const delar = dela ? delaSegment(transkription, symboler) : [String(transkription ?? '')].filter((x) => x.trim() !== '');
  if (!delar.length) return lucka(LUCKA_UTAN_HANDFORM, 'ingen transkription och ingen handform');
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
  const recept = { ord, lex: id };
  // B42 (sprint 51): växelvis med två händer (bil: knutna händer förs upp och ned växelvis).
  // Båda händerna rör sig (hander 'båda') i motfas (vaxelvis, motorn speglar vänsterhandens
  // höjd och djup). Varje rörelse går fram och tillbaka, upprepat en gång. Startläget är
  // neutralrummet, inte 'andra', eftersom ingen hand är stilla.
  if (t.vaxelvis) {
    if (!t.V) return lucka('B42', 'växelvis utan två händer');
    if (segment.length > 1) return lucka('B42', 'växelvis i flera segment');
    if (t.kontakt || t.medial) return lucka('B42', 'växelvis med kontakt');
    if (!rorelser.length || rorelser.some((s) => s.typ !== 'för' || s.tvahand !== undefined || typeof s.hall !== 'string' || !SIDLED[s.hall])) {
      return lucka('B42', 'växelvis med annan rörelse än för');
    }
    Object.assign(recept, { hander: 'båda', vaxelvis: true, form: h.form });
    if (h.rikt !== undefined) recept.rikt = h.rikt;
    if (h.vrid !== undefined) recept.vrid = h.vrid;
    recept.start = { lage: 'neutral' };
    // Växelvis går redan fram och tillbaka, så steg.tur (sprint 62) behövs inte här.
    const fram = rorelser.map(({ tur, ...s }) => s).flatMap((s) => [{ ...s, langd: LANGD_FOR / 2, tid: TID_FOR / 2 }, { ...s, hall: SIDLED[s.hall], langd: LANGD_FOR / 2, tid: TID_FOR / 2 }]);
    recept.steg = [{ typ: 'håll', tid: TID_HALL }, { typ: 'upprepa', n: 2, steg: fram }, { typ: 'håll', tid: TID_HALL }];
    return recept;
  }
  recept.form = h.form;
  if (h.rikt !== undefined) recept.rikt = h.rikt;
  if (h.vrid !== undefined) recept.vrid = h.vrid;
  if (t.V) recept.V = { ...hand(t.V), start: { lage: 'neutralmitt' }, steg: [] };
  // Sprint 57 (E5): 'andra' finns bara som kontaktmål i motorn. Tvåhandstecken med
  // startkontakt börjar i kontakt mot den passiva handen, utan startkontakt i neutralrummet
  // där den passiva handen står (lage 'andra' fanns inte och fällde hjälp, inte, vad, teckenspråk).
  if (t.V) recept.start = t.kontakt ? { kontakt: 'andra' } : { lage: 'neutralmitt' };
  else recept.start = t.kontakt ? { kontakt: motorLage(t.lage) } : { lage: motorLage(t.lage) };
  if (recept.start.kontakt && LYFT_LAGEN.has(recept.start.kontakt)) recept.start.lyft = LYFT_KROPP;
  if (recept.start.kontakt && SIDHUVUD.has(recept.start.kontakt)) Object.assign(recept.start, { lyft: LYFT_SIDHUVUD, lyftHall: ['höger', 'fram'] });
  const alla = [...rorelser];
  const nu = { ...h, tva: Boolean(t.V), V: t.V ? hand(t.V) : undefined, lage: t.V ? 'andra' : motorLage(t.lage) };
  for (let i = 1; i < segment.length; i++) {
    const s = senareSegment(segment[i], i + 1, nu);
    if (s.lucka) return s;
    alla.push(...s);
  }
  alla.splice(0, alla.length, ...alla.map(turOchRetur));
  for (let i = 0; i + 1 < alla.length; i++) {
    if (alla[i].typ === 'för' && (alla[i + 1].typ === 'vrid' || alla[i + 1].typ === 'slå')) alla[i] = { ...alla[i], langd: LANGD_FOR_VRID };
  }
  if (recept.start.lage && HUVUD_TOPP.has(recept.start.lage)) {
    const uppat = (x) => x.typ === 'för' && [].concat(x.hall ?? []).includes('upp');
    const amp = alla.filter(uppat).reduce((s, x) => s + x.langd, 0);
    if (amp > 0 || alla.some((x) => x.typ === 'vrid' || x.typ === 'slå')) {
      recept.start.flytt = [0, -Math.round((KLAM_PANNA + amp) * 1000) / 1000, FRAM_PANNA];
    }
  }
  if (nu.V && !recept.V) recept.V = { ...nu.V, start: { lage: 'neutralmitt' }, steg: [] };
  const pek = pekningMotKroppen(recept, alla);
  if (pek) alla.splice(0, alla.length, ...pek);
  const ut = upprepning(alla, recept.start);
  if (ut.lucka) return ut;
  recept.steg = [{ typ: 'håll', tid: TID_HALL }, ...ut, { typ: 'håll', tid: TID_HALL }];
  return recept;
}

export default lex2recept;
