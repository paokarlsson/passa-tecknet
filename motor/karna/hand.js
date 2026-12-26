/* Handen: måtten, handformerna och ledernas lägen i rummet.
 *
 * En handform är { f, t }: f har fyra fingrar (pek, lång, ring, lill) med
 * [knoge, mellanled, ytterled, spretning] i grader, t är tummen [ut, mot, led1, led2]. */
import { V, rad, lerpN } from './matte.js';
import { GRUNDFIGUR } from './figur.js';

// Mått i meter före handskalan. Ordning: pek-, lång-, ring- och lillfinger.
export const HAND = {
  knogeL: [0.09, 0.094, 0.089, 0.08],            // handled -> knoge längs handen
  knogeO: [0.031, 0.0105, -0.0105, -0.03],       // i sidled, + mot tumsidan
  fingerL: [[0.043, 0.026, 0.022], [0.048, 0.03, 0.023], [0.044, 0.028, 0.022], [0.034, 0.02, 0.02]],
  fingerR: [0.0101, 0.0104, 0.0098, 0.0089],     // radie vid knogen
  avsmalning: [1, 0.92, 0.85, 0.78],             // radie vid varje led utåt
  tumL: [0.046, 0.034, 0.028],
  tumR: [0.0132, 0.0118, 0.0104, 0.0092],
  tumRot: [0.012, 0.016, 0.007],                 // längs handen, mot tumsidan, mot handflatan
};

// Handformer. Fingrar: [knoge, mellanled, ytterled, spretning] i grader.
// Tumme: [ut, mot, led1, led2]. «ut» = bort från pekfingret i handens plan,
// «mot» = in framför handflatan, led1/led2 = böjning.
const F = {
  rak: [0, 0, 0, 0], knuten: [86, 98, 64, 0], krok: [8, 88, 55, 0],
  vinkel: [84, 4, 2, 0], los: [22, 28, 16, 0],
};
const sp = (f, s) => [f[0], f[1], f[2], s];
export const HANDFORM = {
  flat: { f: [sp(F.rak, 1), F.rak, sp(F.rak, -1), sp(F.rak, -3)], t: [14, 14, 6, 6] },
  flattum: { f: [sp(F.rak, 1), F.rak, sp(F.rak, -1), sp(F.rak, -3)], t: [68, 6, 0, 0] },
  spret: { f: [sp(F.rak, 13), sp(F.rak, 3), sp(F.rak, -9), sp(F.rak, -21)], t: [70, 6, 0, 0] },
  knuten: { f: [F.knuten, F.knuten, F.knuten, F.knuten], t: [47, 55, 47, 54] },
  vinkel: { f: [F.vinkel, F.vinkel, F.vinkel, F.vinkel], t: [16, 20, 8, 6] },
  klo: { f: [sp([18, 62, 44, 0], 12), sp([18, 62, 44, 0], 3), sp([18, 62, 44, 0], -9), sp([18, 62, 44, 0], -20)], t: [60, 34, 26, 30] },
  // A-handen: böjd i enbart den inre knogen, fingrarna samlade, tummen motställd och i kontakt med fingertopparna
  A: { f: [[80, 4, 2, 0], [82, 4, 2, 0], [82, 4, 2, 0], [80, 6, 2, 0]], t: [42, 87, 8, 8] },
  // S-handen: rak i de inre knogarna men böjd i de yttre, fingrarna samlade, tummen motställd utan kontakt
  S: { f: [[6, 52, 38, 0], [6, 54, 38, 0], [8, 54, 38, 0], [10, 54, 38, 0]], t: [50, 55, 4, 4] },
  O: { f: [[48, 58, 34, 0], [50, 60, 34, 0], [52, 60, 34, 0], [54, 58, 34, 0]], t: [30, 84, 20, 30] },
  pek: { f: [F.rak, F.knuten, F.knuten, F.knuten], t: [47, 55, 47, 54] },
  krokfinger: { f: [F.krok, F.knuten, F.knuten, F.knuten], t: [47, 55, 47, 54] },
  L: { f: [F.rak, F.knuten, F.knuten, F.knuten], t: [72, 4, 0, 0] },
  tum: { f: [F.knuten, F.knuten, F.knuten, F.knuten], t: [62, 6, 0, 0] },
  V: { f: [sp(F.rak, 11), sp(F.rak, -9), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // K-0148 (B6/B41): pek- och långfinger lutar lätt mot varandra så att topparna möts (samlade, inte isär som V)
  N: { f: [sp(F.rak, -4), sp(F.rak, 3), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  lill: { f: [F.knuten, F.knuten, F.knuten, sp(F.rak, -6)], t: [47, 55, 47, 54] },
  // T-handen (handalfabetets T): pekfingret böjt i inre knogen, tummen rak intill
  T: { f: [[84, 4, 2, 0], F.knuten, F.knuten, F.knuten], t: [70, 4, 0, 0] },
  nyp: { f: [[52, 58, 28, 0], F.knuten, F.knuten, F.knuten], t: [34, 70, 12, 22] },
  avslappnad: { f: [F.los, [26, 32, 18, 0], [30, 36, 20, 0], [34, 38, 22, 0]], t: [30, 40, 12, 14] },
  // Tre handformer som är bland lexikonets vanligaste som saknar token i
  // data/lexikon/symboler.json (räknat på den lokala dumpen 2026-12-20). Siffran 2 är V och
  // siffran 5 är spret, så bara siffran 3 saknades. Formerna ligger före B31/B32-blocket eftersom
  // test/handform.test.js kräver att B31/B32 ligger sist. Mappningen i symboler.json och
  // närbildskontrollen (regelark) återstår; tills dess är formerna ogranskade utkast.
  // W-handen (U+10C930, «tre gånger», «klockan tre»): siffran 3 och handalfabetets W.
  // Pek-, lång- och ringfinger raka och isär, lillfingret knutet, tummen över lillfingret
  tre: { f: [sp(F.rak, 12), sp(F.rak, 1), sp(F.rak, -11), F.knuten], t: [47, 55, 47, 54] },
  // D-handen (U+10C9AB, «taxi», «måne»): handalfabetets D. Pekfingret rakt, de andra
  // fingrarna rundade som i O med topparna mot tummen
  D: { f: [F.rak, [50, 60, 34, 0], [52, 60, 34, 0], [54, 58, 34, 0]], t: [30, 84, 20, 30] },
  // Böjda tupphanden (U+10C92F, «dinosaurie»): fingrarna samlade och raka men böjda i den inre
  // knogen, topparna mot den motställda tummen som en näbb
  bojdTupp: { f: [[62, 14, 8, 2], [64, 14, 8, 0], [64, 14, 8, -2], [62, 16, 8, -4]], t: [34, 80, 6, 8] },
  // Två handformer till bland lexikonets vanligaste som saknar egen form i motorn
  // (räknat på den lokala dumpen 2026-12-20): tumvinkelhanden (387 tecken) och tupphanden (281).
  // I data/lexikon/symboler.json pekar de i dag på närmaste befintliga form (L respektive nyp).
  // Mappningen dit och närbildskontrollen görs i en senare sprint; tills dess är formerna ogranskade utkast.
  // Tumvinkelhanden (U+10C944): som vinkelhanden, fingrarna samlade och böjda i den inre knogen,
  // men med tummen utsträckt från handen som i L
  tumvinkel: { f: [[84, 4, 2, 1], [84, 4, 2, 0], [84, 4, 2, -1], [84, 4, 2, -2]], t: [72, 4, 0, 0] },
  // Tupphanden (U+10C92E): fingrarna samlade och jämnt böjda i alla leder så att topparna samlas mot
  // den motställda tummen som en spetsig näbb (mindre böjd i den inre knogen än böjda tupphanden)
  tupp: { f: [[52, 24, 8, 2], [54, 24, 8, 0], [54, 24, 8, -2], [52, 26, 8, -4]], t: [38, 84, 4, 4] },
  // Tre handformer till ur handalfabetet (B11), de vanligaste handformssymbolerna
  // som saknade både form i motorn och rad i data/lexikon/symboler.json (räknat på den lokala
  // dumpen 2026-12-20): E-handen (77 tecken), K-handen (46) och M-handen (44). De är kopplade i
  // symboler.json med en öppen fråga; närbildskontrollen återstår, formerna är ogranskade utkast.
  // E-handen (U+10C947, «mejl»): fingrarna samlade och krökta i mellan- och ytterleden så att
  // topparna pekar ned mot tummen, som ligger inböjd tvärs över handflatan
  // K-0148: knogen böjd mer och mellan-/ytterleden hårdare så att topparna når ned över tummen
  E: { f: [[28, 96, 64, 1], [28, 98, 64, 0], [28, 98, 64, -1], [28, 96, 64, -2]], t: [16, 86, 36, 26] },
  // K-handen (U+10C94E, «Krämaren»): pekfingret rakt, långfingret lätt framåtböjt i knogen och
  // isär från pekfingret, ring- och lillfinger knutna, tummen rak och uppåt mellan dem.
  // K-0148: tummen pekar uppåt framför handflatan (mot nära 90) så att toppen hamnar mellan pek- och långfingret
  K: { f: [sp(F.rak, 12), [24, 0, 0, -10], F.knuten, F.knuten], t: [22, 86, 0, 0] },
  // M-handen (U+10C93F, «mission», «måndag»): pek-, lång- och ringfinger raka och samlade
  // (till skillnad från W-handen/tre där de är isär), lillfingret knutet, tummen över lillfingret
  M: { f: [sp(F.rak, 2), F.rak, sp(F.rak, -2), F.knuten], t: [47, 55, 47, 54] },
  // De två sista av lexikonets fyra vanligaste handformer som symboler.json pekar på en
  // närmaste form för. Tupphanden (tupp) och tumvinkelhanden (tumvinkel) fanns redan från sprint 65.
  // Kopplingen i data/lexikon/symboler.json görs i en senare sprint; formerna är ogranskade utkast.
  // Flyghanden (tsplex «flyghanden», 254 tecken, «flyga»): lillfingret och tummen utsträckta och isär,
  // de andra fingrarna knutna. Skiljer sig från lill genom att tummen står ut i stället för att ligga över fingrarna
  flyg: { f: [F.knuten, F.knuten, F.knuten, sp(F.rak, -14)], t: [74, 4, 0, 0] },
  // Raka måtthanden (tsplex «raka måtthanden», 388 tecken, «lite»): pekfingret rakt men böjt i den inre
  // knogen och tummen rak, parallella med ett mellanrum, de andra knutna. Skiljer sig från matt
  // (måtthanden) genom att pekfingret och tummen är raka i stället för rundade mot varandra
  mattRak: { f: [[46, 2, 0, 0], F.knuten, F.knuten, F.knuten], t: [40, 78, 0, 0] },
  // K-0147 (B6): rakMatt är namnet som data/lexikon/symboler.json använder för raka måtthanden (U+10C949).
  // Samma värden som mattRak men ett eget objekt, som Y och flyg, så att formerna kan justeras var för sig
  rakMatt: { f: [[46, 2, 0, 0], F.knuten, F.knuten, F.knuten], t: [40, 78, 0, 0] },
  // Elva statiska handformer ur handalfabetet som saknades i data/handalfabet.json.
  // Ligger före B31/B32-blocket eftersom test/handform.test.js kräver att det ligger sist. Formerna är
  // ogranskade utkast; närbildsgranskningen (M-038) görs av människa. Bokstäver som kräver rörelse (J, Z)
  // och Å/Ä/Ö är inte gjorda. Formerna H, I, U, X och Y har samma fingervärden som befintliga former
  // (N, lill, krokfinger, flyg) men egna namn, så att granskningen kan ändra en bokstav utan de andra.
  // B-handen: fyra raka samlade fingrar, tummen böjd in över handflatan
  B: { f: [sp(F.rak, 0), F.rak, sp(F.rak, 0), sp(F.rak, 0)], t: [26, 80, 8, 8] },
  // C-handen: fingrar och tumme jämnt böjda som en öppen båge, tummen mittemot fingrarna
  C: { f: [[34, 30, 18, 0], [36, 30, 18, 0], [38, 30, 18, 0], [40, 30, 18, 0]], t: [50, 46, 10, 10] },
  // F-handen: pekfinger och tumme bildar en ring, de andra tre fingrarna raka och lite isär
  F: { f: [[56, 66, 30, 0], sp(F.rak, 6), sp(F.rak, -2), sp(F.rak, -10)], t: [34, 80, 16, 22] },
  // Ringhanden (lexikonets stora nyphand i handalfabetets H och P): pekfingrets och tummens toppar möts i en
  // stor rund ring, de andra tre fingrarna raka och samlade. I F är ringen liten och tummen går förbi pekfingret
  ring: { f: [[40, 52, 26, 0], sp(F.rak, 2), sp(F.rak, -1), sp(F.rak, -4)], t: [44, 70, 4, 14] },
  // Handalfabetets D i lexikonet: fyra raka samlade fingrar och tummen böjd framför handflatan
  tumInne: { f: [sp(F.rak, 1), F.rak, sp(F.rak, -1), sp(F.rak, -3)], t: [20, 78, 46, 54] },
  // G-handen: pekfingret rakt och tummen rak parallellt med det, de andra fingrarna knutna
  G: { f: [F.rak, F.knuten, F.knuten, F.knuten], t: [38, 60, 4, 4] },
  // H-handen: pek- och långfinger raka och samlade, de andra knutna, tummen över dem
  H: { f: [sp(F.rak, 1), sp(F.rak, -1), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // I-handen: lillfingret rakt, de andra knutna, tummen över dem
  I: { f: [F.knuten, F.knuten, F.knuten, sp(F.rak, -6)], t: [47, 55, 47, 54] },
  // P-handen: som K, pek- och långfinger isär med tummen mellan dem, men långfingret mer böjt (handen pekar nedåt)
  P: { f: [sp(F.rak, 8), [30, 10, 4, -4], F.knuten, F.knuten], t: [34, 40, 0, 0] },
  // R-handen: pek- och långfinger raka och korsade (böjda mot varandra), de andra knutna
  R: { f: [sp(F.rak, -5), sp(F.rak, 7), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // U-handen: pek- och långfinger raka och samlade, de andra knutna, tummen över dem
  U: { f: [sp(F.rak, 1), sp(F.rak, -1), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // X-handen: pekfingret krokigt, de andra knutna
  X: { f: [F.krok, F.knuten, F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // Y-handen: lillfingret och tummen utsträckta och isär, de andra knutna
  Y: { f: [F.knuten, F.knuten, F.knuten, sp(F.rak, -14)], t: [74, 4, 0, 0] },
  // Dubbelkroken (U+10C93D, B31): pek- och långfinger i krok och lite isär, ring- och lillfinger knutna, tummen som i V
  dubbelkrok: { f: [sp(F.krok, 9), sp(F.krok, -7), F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // Stora nyphanden (932, B31): pekfingret och tummen bildar en stor öppen nyp med glipa, rundare än nyp, de andra knutna
  storNyp: { f: [[34, 44, 22, 0], [16, 18, 10, 0], sp([12, 14, 8, 0], -8), sp([8, 12, 8, 0], -17)], t: [46, 58, 8, 12] },
  // 4-handen (9AA, B31): fyra raka fingrar som spretar lite, tummen inböjd mot handflatan
  fyra: { f: [sp(F.rak, 8), sp(F.rak, 2), sp(F.rak, -6), sp(F.rak, -14)], t: [60, 40, 20, 20] },
  // Långfingret (U+10C92C, B32): långfingret rakt, de andra knutna, tummen som i pek
  lang: { f: [F.knuten, F.rak, F.knuten, F.knuten], t: [47, 55, 47, 54] },
  // Måtthanden (U+10C94B, B32, kodpunkten trolig ur lexikonets transkription): pekfingret och tummen
  // sträckta mot varandra och lätt böjda som när man visar ett mått, de andra knutna
  matt: { f: [[14, 30, 18, 0], F.knuten, F.knuten, F.knuten], t: [24, 66, 6, 8] },
  // Hållhanden (U+10C92B, B32, kodpunkten trolig ur lexikonets transkription): alla fingrar böjda som
  // runt en mugg, öppnare än O, tummen motställd med glipa
  hallhand: { f: [sp([30, 40, 22, 0], 3), [30, 42, 22, 0], sp([32, 42, 22, 0], -3), sp([34, 42, 22, 0], -6)], t: [36, 62, 8, 10] },
};
export function handform(namn) {
  if (typeof namn === 'object') return namn;
  const h = HANDFORM[namn];
  if (!h) throw new Error('Okänd handform: ' + namn);
  return h;
}
export function blandaForm(a, b, t) {
  if (a === b || t <= 0) return a;
  if (t >= 1) return b;
  return {
    f: a.f.map((fa, i) => fa.map((x, j) => lerpN(x, b.f[i][j], t))),
    t: a.t.map((x, j) => lerpN(x, b.t[j], t)),
  };
}

// Handintern rörelse under förflyttning (fältet fingrar på för, båge och cirkel).
// Fingrarnas vinklar är i grader: f[i] = [grundled, mellanled, ytterled, spretning], i = pek..lill.
export const FINGERARTER = ['spela', 'strö', 'vinka'];
const SVING_AMP = 20;             // grader, ca 0,35 rad i grundleden
// strö: slutet läge (fingrarna samlade, tummen mot fingertopparna) och öppet, spretat läge.
const STRO_SLUTEN = { f: [[48, 58, 34, 0], [50, 60, 34, 0], [52, 60, 34, 0], [54, 58, 34, 0]], t: [30, 84, 20, 30] };
const STRO_OPPEN = { f: [[4, 2, 0, 14], [2, 2, 0, 4], [4, 2, 0, -9], [6, 2, 0, -22]], t: [68, 6, 0, 0] };
/**
 * En kopia av handformen form med fingrarna i rörelse enligt art vid andelen u (0–1)
 * av stegets tid. takt = antal svängningar. Kuvertet sin(π·u) gör start och slut oförändrade.
 */
export function fingerSving(form, art, u, takt) {
  const h = handform(form);
  if (!art || !(u > 0) || !(u < 1)) return h;
  const tk = Number.isFinite(takt) && takt > 0 ? takt : 3;
  const kuv = Math.sin(Math.PI * u);
  if (art === 'spela' || art === 'vinka') {
    return {
      f: h.f.map((fi, i) => {
        const fas = art === 'spela' ? i * 0.6 : 0;
        // Testaren (sprint 41): svängen går bara mot böjning, b ligger i [0, SVING_AMP], så att
        // grundleden aldrig blir lägre än formens egen vinkel (aldrig bakåtböjd förbi raka).
        const b = SVING_AMP * kuv * (1 - Math.cos(2 * Math.PI * tk * u - fas)) / 2;
        return [Math.max(fi[0], Math.min(fi[0] + b, 95)), fi[1], fi[2], fi[3]];
      }),
      t: h.t.slice(),
    };
  }
  if (art === 'strö') {
    const oppen = Math.abs(Math.sin(Math.PI * tk * u));
    const mal = blandaForm(STRO_SLUTEN, STRO_OPPEN, oppen);
    const ut = blandaForm(h, mal, kuv);
    return { f: ut.f.map((fi) => fi.slice()), t: ut.t.slice() };
  }
  throw new Error('Okänd fingerrörelse: ' + art);
}

/**
 * Handens leder i världen.
 * W handled, d handens riktning (handled -> knogar), n dit handflatan är
 * vänd, sida +1 höger hand och -1 vänster. Handens storlek kommer från figuren.
 */
export function handGeom(W, d, n, sida, form, figur = GRUNDFIGUR) {
  const S = figur.handskala;
  const t = V.mul(V.cross(d, n), sida);              // mot tumsidan
  const fingrar = [], knogar = [];
  for (let i = 0; i < 4; i++) {
    const k = V.mad(V.mad(W, d, HAND.knogeL[i] * S), t, HAND.knogeO[i] * S);
    const [a1, a2, a3, s] = form.f[i].map(rad);
    const b = V.norm(V.mad(V.mul(d, Math.cos(s)), t, Math.sin(s)));
    const pts = [k], rikt = [], nrm = [];
    let cur = k, th = 0;
    [a1, a2, a3].forEach((a, j) => {
      th += a;
      const dir = V.mad(V.mul(b, Math.cos(th)), n, Math.sin(th));
      rikt.push(dir);
      nrm.push(V.mad(V.mul(n, Math.cos(th)), b, -Math.sin(th)));   // ledens insida
      cur = V.mad(cur, dir, HAND.fingerL[i][j] * S);
      pts.push(cur);
    });
    knogar.push(k);
    fingrar.push({ pts, rikt, nrm });
  }
  // tummen
  const [ut, mot, l1, l2] = form.t.map(rad);
  const B = V.mad(V.mad(V.mad(W, d, HAND.tumRot[0] * S), t, HAND.tumRot[1] * S), n, HAND.tumRot[2] * S);
  const sidan = V.norm(V.mad(V.mul(t, Math.cos(mot)), n, Math.sin(mot)));
  const m = V.norm(V.mad(V.mul(d, Math.cos(ut)), sidan, Math.sin(ut)));
  const mal = V.norm(V.add(V.add(V.mul(t, -0.86), V.mul(n, 0.42)), V.mul(d, 0.28)));
  const inat = (dir) => {                             // åt vilket håll tummen böjer sig
    let p = V.sub(mal, V.mul(dir, V.dot(mal, dir)));
    if (V.len(p) < 1e-4) p = n;
    return V.norm(p);
  };
  const boj = (dir, ang) => V.norm(V.mad(V.mul(dir, Math.cos(ang)), inat(dir), Math.sin(ang)));
  const s2 = boj(m, l1), s3 = boj(s2, l2);
  const T1 = V.mad(B, m, HAND.tumL[0] * S), T2 = V.mad(T1, s2, HAND.tumL[1] * S), T3 = V.mad(T2, s3, HAND.tumL[2] * S);
  const tumme = { pts: [B, T1, T2, T3], rikt: [m, s2, s3], nrm: [inat(m), inat(s2), inat(s3)] };
  const veck = V.mad(V.mad(V.mad(W, d, 0.056 * S), t, 0.02 * S), n, 0.003 * S);

  const mitt = V.mad(W, d, 0.05 * S);
  const delar = {
    handled: W,
    flata: V.mad(mitt, n, 0.014 * S),
    rygg: V.mad(mitt, n, -0.014 * S),
    toppar: fingrar[1].pts[3],
    pektopp: fingrar[0].pts[3],
    tumtopp: T3,
    grepp: V.lerp(T3, fingrar[0].pts[3], 0.5),      // mitt i greppet mellan tumme och pekfinger
    knogar: knogar[1],
    peksida: V.mad(V.mad(W, d, 0.08 * S), t, 0.044 * S),
    lillsida: V.mad(V.mad(W, d, 0.055 * S), t, -0.042 * S),
    knytfram: V.lerp(fingrar[1].pts[1], fingrar[1].pts[2], 0.5),
  };
  return { W, d, n, t, fingrar, tumme, veck, knogar, delar, mitt };
}

/** Handledens läge så att handdelen «del» hamnar i punkten mal. */
export function handledFor(mal, del, d, n, sida, form, figur = GRUNDFIGUR) {
  const p = handGeom([0, 0, 0], d, n, sida, form, figur).delar[del];
  if (!p) throw new Error('Okänd handdel: ' + del);
  return V.sub(mal, p);
}
