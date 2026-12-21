/* Teckenmotorn – räknar ut hur ett tecken ur svenskt teckenspråk rör sig, från ett kort recept.
 *
 * Ett recept säger det som en formbeskrivning säger: handform, riktning,
 * vridning, läge och rörelse. Motorn gör resten: fingrarnas leder, armarna
 * (omvänd kinematik), en bekväm handled och tidslinjen. Teckningen görs av
 * render3d.js.
 *
 * Koordinater: x åt betraktarens höger, y uppåt, z mot betraktaren.
 * Figuren tittar mot betraktaren, så tecknarens högra hand syns till vänster.
 * Riktningar i recepten anges ur TECKNARENS synvinkel: «vänster» är
 * tecknarens vänster.
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ vektorer
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  const rad = (d) => d * Math.PI / 180;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerpN = (a, b, t) => a + (b - a) * t;

  /** Vrid vektorn v vinkeln ang (radianer) runt enhetsaxeln k. */
  function rot(v, k, ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    return V.add(V.add(V.mul(v, c), V.mul(V.cross(k, v), s)), V.mul(k, V.dot(k, v) * (1 - c)));
  }
  /** Sfärisk interpolation mellan två enhetsvektorer. */
  function slerp(a, b, t) {
    const ang = Math.acos(clamp(V.dot(a, b), -1, 1));
    if (ang < 1e-4) return a.slice();
    if (ang > Math.PI - 1e-3) {
      let k = V.cross(a, [0, 1, 0]);
      if (V.len(k) < 1e-3) k = V.cross(a, [1, 0, 0]);
      return V.norm(rot(a, V.norm(k), ang * t));
    }
    const s = Math.sin(ang);
    return V.norm(V.add(V.mul(a, Math.sin((1 - t) * ang) / s), V.mul(b, Math.sin(t * ang) / s)));
  }
  /** Gör n vinkelrät mot d. Returnerar [d, n] som enhetsvektorer. */
  function ortho(d, n) {
    d = V.norm(d);
    let m = V.sub(n, V.mul(d, V.dot(n, d)));
    if (V.len(m) < 1e-4) m = Math.abs(d[1]) < 0.9 ? V.cross(d, [0, 1, 0]) : V.cross(d, [1, 0, 0]);
    return [d, V.norm(m)];
  }

  // ------------------------------------------------------------------ riktningar (tecknarens)
  const HALL = {
    upp: [0, 1, 0], ned: [0, -1, 0],
    fram: [0, 0, 1], in: [0, 0, -1],
    vänster: [1, 0, 0], höger: [-1, 0, 0],
  };
  /** 'upp' | ['fram','höger'] (summan) | [x,y,z] */
  function hall(h) {
    if (Array.isArray(h) && typeof h[0] === 'number') return V.norm(h);
    if (Array.isArray(h)) return V.norm(h.reduce((s, x) => V.add(s, hall(x)), [0, 0, 0]));
    const v = HALL[h];
    if (!v) throw new Error('Okänt håll: ' + h);
    return v;
  }
  const spegla = (v) => [-v[0], v[1], v[2]];

  // ------------------------------------------------------------------ figuren
  const FIG = {
    axel: { H: [-0.185, 0.165, 0.0], V: [0.185, 0.165, 0.0] },
    overarm: 0.275, underarm: 0.25,
    huvud: [0, 0.385, 0.02], huvudR: [0.094, 0.112, 0.1], huvudSkala: 1,
    handskala: 1.18, balBredd: 0.2,
  };
  // Lägen. Sidobundna lägen gäller höger hand och speglas för vänster.
  const LAGE = {
    hjässa: [0, 0.497, 0.03],
    panna: [0, 0.445, 0.108],
    pannsida: [-0.066, 0.446, 0.088],
    tinning: [-0.09, 0.415, 0.055],
    öga: [-0.036, 0.4, 0.118],
    näsa: [0, 0.368, 0.135],
    kind: [-0.068, 0.35, 0.098],
    öra: [-0.1, 0.375, 0.01],
    mun: [0, 0.333, 0.122],
    haka: [0, 0.287, 0.108],
    hals: [0, 0.22, 0.07],
    axel: [-0.16, 0.19, 0.06],
    bröst: [0, 0.06, 0.105],
    bröstsida: [-0.09, 0.07, 0.1],
    mage: [0, -0.16, 0.11],
    höft: [-0.17, -0.3, 0.06],         // B9: höftens framsida, samma sida som handen
    neutral: [-0.1, -0.02, 0.27],
    neutralmitt: [0, -0.02, 0.27],
    neutralhög: [-0.1, 0.12, 0.27],
    vila: [-0.215, -0.37, 0.07],
  };
  const LAGE0 = JSON.parse(JSON.stringify(LAGE));
  // D2: platser i rummet. En riktning (enhetsvektor ur tecknarens synvinkel, vänster = +x,
  // fram = +z) blir en punkt på armlängds avstånd runt bröstet, i neutralrummets höjd.
  const PLATS_RADIE = 0.34;
  function platsPunkt(riktning) {
    const r = V.norm(riktning);
    return [LAGE.bröst[0] + r[0] * PLATS_RADIE, LAGE.neutralmitt[1] + r[1] * PLATS_RADIE, LAGE.bröst[2] + r[2] * PLATS_RADIE];
  }
  const ANSIKTSLAGEN = ['hjässa', 'panna', 'pannsida', 'tinning', 'öga', 'näsa', 'kind', 'öra', 'mun', 'haka'];
  /**
   * Byt figurens mått. Olika kroppar har olika axelbredd, huvudstorlek,
   * handstorlek och bröstdjup, och lägena måste följa med för att händerna
   * ska hamna rätt. Tidslinjer måste kompileras om efter ett byte.
   */
  function sattFigur(m) {
    m = Object.assign({ axelbredd: 0.185, huvudSkala: 1, handSkala: 1.18, armSkala: 1, balBredd: 0.2, brostZ: 0.069, mageZ: 0.064, vilaX: 0.215 }, m || {});
    FIG.axel.H = [-m.axelbredd, 0.165, 0]; FIG.axel.V = [m.axelbredd, 0.165, 0];
    FIG.overarm = 0.275 * m.armSkala; FIG.underarm = 0.25 * m.armSkala;
    FIG.huvudSkala = m.huvudSkala; FIG.handskala = m.handSkala; FIG.balBredd = m.balBredd;
    for (const k of ANSIKTSLAGEN) LAGE[k] = V.add(FIG.huvud, V.mul(V.sub(LAGE0[k], FIG.huvud), m.huvudSkala));
    LAGE.bröst = [0, 0.06, m.brostZ]; LAGE.bröstsida = [-0.09, 0.07, m.brostZ - 0.004]; LAGE.mage = [0, -0.16, m.mageZ];
    LAGE.axel = [-(m.axelbredd - 0.025), 0.19, 0.06];
    LAGE.höft = [-(m.balBredd - 0.03), -0.3, m.mageZ - 0.004];
    LAGE.vila = [-m.vilaX, -0.37 * (0.4 + 0.6 * m.armSkala), 0.07];
  }

  // ------------------------------------------------------------------ handen
  // Mått i meter före handskalan. Ordning: pek-, lång-, ring- och lillfinger.
  const HAND = {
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
  const HANDFORM = {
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
    // B6 (sprint 64): tre handformer som är bland lexikonets vanligaste som saknar token i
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
    // B6 (sprint 65): två handformer till bland lexikonets vanligaste som saknar egen form i motorn
    // (räknat på den lokala dumpen 2026-12-20): tumvinkelhanden (387 tecken) och tupphanden (281).
    // I data/lexikon/symboler.json pekar de i dag på närmaste befintliga form (L respektive nyp).
    // Mappningen dit och närbildskontrollen görs i en senare sprint; tills dess är formerna ogranskade utkast.
    // Tumvinkelhanden (U+10C944): som vinkelhanden, fingrarna samlade och böjda i den inre knogen,
    // men med tummen utsträckt från handen som i L
    tumvinkel: { f: [[84, 4, 2, 1], [84, 4, 2, 0], [84, 4, 2, -1], [84, 4, 2, -2]], t: [72, 4, 0, 0] },
    // Tupphanden (U+10C92E): fingrarna samlade och jämnt böjda i alla leder så att topparna samlas mot
    // den motställda tummen som en spetsig näbb (mindre böjd i den inre knogen än böjda tupphanden)
    tupp: { f: [[52, 24, 8, 2], [54, 24, 8, 0], [54, 24, 8, -2], [52, 26, 8, -4]], t: [38, 84, 4, 4] },
    // B6 (sprint 66): tre handformer till ur handalfabetet (B11), de vanligaste handformssymbolerna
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
    // B6 (sprint 77): de två sista av lexikonets fyra vanligaste handformer som symboler.json pekar på en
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
    // B6/B11 (sprint 78): elva statiska handformer ur handalfabetet som saknades i data/handalfabet.json.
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
    storNyp: { f: [[34, 44, 22, 0], F.knuten, F.knuten, F.knuten], t: [46, 58, 8, 12] },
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
  function handform(namn) {
    if (typeof namn === 'object') return namn;
    const h = HANDFORM[namn];
    if (!h) throw new Error('Okänd handform: ' + namn);
    return h;
  }
  function blandaForm(a, b, t) {
    if (a === b || t <= 0) return a;
    if (t >= 1) return b;
    return {
      f: a.f.map((fa, i) => fa.map((x, j) => lerpN(x, b.f[i][j], t))),
      t: a.t.map((x, j) => lerpN(x, b.t[j], t)),
    };
  }

  // B34: handintern rörelse under förflyttning (fältet fingrar på för, båge och cirkel).
  // Fingrarnas vinklar är i grader: f[i] = [grundled, mellanled, ytterled, spretning], i = pek..lill.
  const FINGERARTER = ['spela', 'strö', 'vinka'];
  const SVING_AMP = 20;             // grader, ca 0,35 rad i grundleden
  // strö: slutet läge (fingrarna samlade, tummen mot fingertopparna) och öppet, spretat läge.
  const STRO_SLUTEN = { f: [[48, 58, 34, 0], [50, 60, 34, 0], [52, 60, 34, 0], [54, 58, 34, 0]], t: [30, 84, 20, 30] };
  const STRO_OPPEN = { f: [[4, 2, 0, 14], [2, 2, 0, 4], [4, 2, 0, -9], [6, 2, 0, -22]], t: [68, 6, 0, 0] };
  /**
   * B34: en kopia av handformen form med fingrarna i rörelse enligt art vid andelen u (0–1)
   * av stegets tid. takt = antal svängningar. Kuvertet sin(π·u) gör start och slut oförändrade.
   */
  function fingerSving(form, art, u, takt) {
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
   * vänd, sida +1 höger hand och -1 vänster.
   */
  function handGeom(W, d, n, sida, form) {
    const S = FIG.handskala;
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
  function handledFor(mal, del, d, n, sida, form) {
    const p = handGeom([0, 0, 0], d, n, sida, form).delar[del];
    if (!p) throw new Error('Okänd handdel: ' + del);
    return V.sub(mal, p);
  }

  // ------------------------------------------------------------------ armen
  /** Armbågens läge för svängvinkeln phi runt linjen axel -> handled. */
  function armbage(Sx, W, sida, phi) {
    const a = FIG.overarm, b = FIG.underarm;
    let v = V.sub(W, Sx), c = V.len(v);
    const cMax = a + b - 0.004, cMin = Math.abs(a - b) + 0.02;
    if (c > cMax) { W = V.mad(Sx, V.norm(v), cMax); v = V.sub(W, Sx); c = cMax; }
    if (c < cMin) { W = V.mad(Sx, V.norm(v), cMin); v = V.sub(W, Sx); c = cMin; }
    const al = V.mul(v, 1 / c);
    const x = (a * a - b * b + c * c) / (2 * c);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const pol = [-0.6 * sida, -0.76, -0.22];
    let p = V.sub(pol, V.mul(al, V.dot(pol, al)));
    if (V.len(p) < 1e-4) p = [-sida, 0, 0];
    p = rot(V.norm(p), al, phi * sida);
    return { E: V.mad(V.mad(Sx, al, x), p, h), W };
  }
  /** Den svängvinkel som ger minst bruten handled och en rimlig armbåge. */
  function valjPhi(Sx, W, d, sida) {
    let best = 0, bestK = 1e9;
    for (let g = -40; g <= 85; g += 5) {
      const phi = rad(g);
      const { E, W: W2 } = armbage(Sx, W, sida, phi);
      const boj = Math.acos(clamp(V.dot(V.norm(V.sub(W2, E)), d), -1, 1));
      let k = Math.pow(Math.max(0, boj - rad(15)), 2) * 0.5 + phi * phi * 0.5;
      if (E[1] > Sx[1] + 0.02) k += (E[1] - Sx[1] - 0.02) * 7;                 // armbågen högt
      if (E[2] < -0.1) k += (-0.1 - E[2]) * 8;                                  // bakom ryggen
      const inne = FIG.balBredd - Math.abs(E[0]);
      if (inne > 0 && E[2] < 0.1) k += inne * 10;                               // inne i bålen
      if (E[0] * sida > 0.02) k += E[0] * sida * 5;                             // över mittlinjen
      if (k < bestK) { bestK = k; best = phi; }
    }
    return best;
  }
  /**
   * Bekväm handled. Formbeskrivningens riktning är ett av sex håll, men en
   * riktig hand följer underarmen en bit på vägen. Vrid handen mot underarmen
   * i förhållande till hur bruten handleden annars blir.
   */
  function bekvam(p, sida, styrka) {
    const Sx = FIG.axel[sida > 0 ? 'H' : 'V'];
    let d = p.d, n = p.n, W = p.W, phi = 0;
    for (let varv = 0; varv < 4; varv++) {
      phi = valjPhi(Sx, W, d, sida);
      if (!styrka) break;
      const r = armbage(Sx, W, sida, phi);
      const u = V.norm(V.sub(r.W, r.E));
      const boj = Math.acos(clamp(V.dot(u, p.d), -1, 1));
      const a = clamp((boj - rad(10)) * styrka, 0, rad(50));
      let ax = V.cross(p.d, u);
      if (a < 1e-3 || V.len(ax) < 1e-4) { d = p.d; n = p.n; }
      else { ax = V.norm(ax); d = V.norm(rot(p.d, ax, a)); n = V.norm(rot(p.n, ax, a)); }
      W = p.los ? p.los(d, n, p.form) : p.W;
    }
    phi = valjPhi(Sx, W, d, sida);
    return { W, d, n, phi };
  }

  // ------------------------------------------------------------------ recept -> tidslinje
  /*
   * Ett recept:
   * {
   *   ord: 'bil',
   *   hander: 'höger' (förvalt) | 'båda' (vänsterhanden speglas),
   *   vaxelvis: true,                      // händerna går i motfas
   *   form: 'knuten', rikt: 'vänster', vrid: 'in',
   *   start: { lage: 'neutral', flytt: [x,y,z] }
   *        | { kontakt: 'mun', del: 'toppar', lyft: 0.04, lyftHall: 'fram' },
   *   steg: [ { typ: 'för', hall: 'fram', langd: 0.12, tid: 0.3 }, ... ],
   *        // B35: ett för-steg kan ha tvahand: 'konvergera' | 'divergera' | 'studs' (expanderaTvahand)
   *   V: { form, rikt, vrid, start }      // stilla vänsterhand i tvåhandstecken
   *   bekvam: 0.6                          // hur mycket handen får följa underarmen
   * }
   * Allt anges för höger hand. Vänsterhandens värden speglas.
   */
  const VILA = { form: 'avslappnad', d: [0.08, -1, 0.16], n: [1, 0, 0.25] };

  function vilaPose(sida) {
    const dn = ortho(VILA.d, VILA.n);
    let d = dn[0], n = dn[1], W = LAGE.vila;
    if (sida < 0) { d = spegla(d); n = spegla(n); W = spegla(W); }
    // Håll viloläget inom armlängd, på samma sätt som armbage gör vid ritning.
    const Sx = FIG.axel[sida > 0 ? 'H' : 'V'], v = V.sub(W, Sx), c = V.len(v), cMax = FIG.overarm + FIG.underarm - 0.004;
    if (c > cMax) W = V.mad(Sx, V.mul(v, 1 / c), cMax);
    return { W, d, n, form: handform(VILA.form) };
  }
  function lage(namn, sida) {
    const p = LAGE[namn];
    if (!p) throw new Error('Okänt läge: ' + namn);
    return sida < 0 ? spegla(p) : p;
  }
  /**
   * B9: lägen på den andra (passiva) armen. De är inga fasta punkter utan räknas ur armens
   * pose { W, d, n, form, phi } (som i spåren) och följer armen när den rör sig.
   * sida är den passiva armens sida (-1 vänster, 1 höger). Ger en punkt i världen.
   */
  const ARMLAGEN = ['överarm', 'armbåge', 'underarm', 'handled', 'handrygg'];
  function armLage(namn, pose, sida) {
    if (ARMLAGEN.indexOf(namn) < 0) throw new Error('Okänt armläge: ' + namn);
    const Sx = FIG.axel[sida > 0 ? 'H' : 'V'];
    const { E, W } = armbage(Sx, pose.W, sida, pose.phi || 0);
    // Punkt på armens yta mitt på ett segment, åt det håll som ligger närmast framåt.
    const yta = (A, B, r) => {
      const ax = V.norm(V.sub(B, A));
      let ut = V.sub([0, 0, 1], V.mul(ax, ax[2]));
      if (V.len(ut) < 1e-4) ut = V.sub([0, 1, 0], V.mul(ax, ax[1]));
      return V.mad(V.lerp(A, B, 0.5), V.norm(ut), r);
    };
    if (namn === 'överarm') return yta(Sx, E, 0.04);
    if (namn === 'underarm') return yta(E, W, 0.032);
    if (namn === 'armbåge') {
      const inat = V.add(V.norm(V.sub(Sx, E)), V.norm(V.sub(W, E)));
      return V.len(inat) < 1e-4 ? E : V.mad(E, V.norm(inat), -0.03);   // armbågsspetsen
    }
    const g = handGeom(W, pose.d, pose.n, sida, pose.form || handform('flat')).delar;
    return namn === 'handled' ? g.handled : g.rygg;
  }
  const vek = (h, sida) => { const v = hall(h); return sida < 0 ? spegla(v) : v; };
  const sidoFlytt = (f, sida) => (sida < 0 ? spegla(f) : f);
  const kopia = (p) => {
    const k = { W: p.W.slice(), d: p.d.slice(), n: p.n.slice(), form: p.form, los: p.los || null };
    if (p.ans) k.ans = true;        // C2: målet ligger i ansiktet och följer huvudet
    return k;
  };
  const iAnsiktet = (namn) => ANSIKTSLAGEN.includes(namn);

  /** Nyckelposer för en hand: [{t, W, d, n, form, los, mjuk}]. */
  function byggHand(r, sida, andra, passiv) {
    // B9: passiv(namn, tid) ger ett armläge (ARMLAGEN) på den andra armen vid tiden tid.
    const punkt = (namn, tid) => {
      if (ARMLAGEN.indexOf(namn) < 0) return lage(namn, sida);
      if (typeof passiv !== 'function') throw new Error('Armläget ' + namn + ' kräver den andra armen');
      return passiv(namn, tid || 0);
    };
    // tid: nyckelns tid (sekunder efter slagets start), så att kontakt mot 'andra'
    // kan följa en rörlig vänsterhand (B10).
    const malpunkt = (s, tid) => {
      // B10 (ovanpå): kontakt mot 'andra' med del och andraDel, t.ex. del 'flata' mot andraDel 'rygg',
      // lägger högerhandens del på vänsterhandens yta (rygg = -n, flata = +n) vid nyckelns tid,
      // både när vänsterhanden står still och när den har egna steg (stegV).
      let m;
      if ((s.kontakt || s.mot) === 'andra') {
        if (typeof andra !== 'function') throw new Error("Kontakt mot 'andra' kräver två händer (V eller hander: 'båda')");
        m = andra(s.andraDel || 'rygg', tid);
        if (!m) throw new Error('Okänd handdel på andra handen: ' + s.andraDel);
      } else m = punkt(s.kontakt || s.mot, tid);
      if (s.flytt) m = V.add(m, sidoFlytt(s.flytt, sida));
      if (s.lyft) m = V.mad(m, vek(s.lyftHall || 'fram', sida), s.lyft);
      return m;
    };
    // B33: relation mellan händerna i ett kontaktsteg mot 'andra'. Alla relationer kräver kontakt
    // mot 'andra' och en vänsterhand med pose, och använder samma kontaktlösning (handledFor) som B10.
    // 'kors': högerhanden vrids så att långaxlarna korsar varandra (ca 90° i vänsterhandens
    //   handflateplan) och ytorna vetter mot varandra. Kontaktpunkt: andraDel (standard 'rygg') och
    //   del (standard 'flata'), mitt på långaxlarna, så punkten ligger där axlarna korsar.
    // 'hakning': högerhanden får vänsterhandens riktning vriden 180° runt n (fingrarna pekar mot
    //   varandra) och flatorna vetter mot varandra (n = -v.n). Kontaktpunkt: toppar mot toppar som
    //   standard, så att de krokade fingertopparna möts.
    // 'flatas': vänsterhandens riktning vriden ca 90° runt n så att fingrarna korsar i fingerplanet,
    //   flatorna mot varandra. Kontaktpunkt: flata mot flata (mitt på fingrarna) som standard.
    const RELATIONER = ['kors', 'hakning', 'flatas'];
    const STANDARDDEL = {
      kors: { del: 'flata', andraDel: 'rygg' },
      hakning: { del: 'toppar', andraDel: 'toppar' },
      flatas: { del: 'flata', andraDel: 'flata' },
    };
    const relationsdelar = (s) => {
      const std = STANDARDDEL[s.relation];
      return { del: s.del || std.del, andraDel: s.andraDel || std.andraDel };
    };
    const relatera = (pose, s, tid) => {
      if (RELATIONER.indexOf(s.relation) < 0) throw new Error('Okänd relation: ' + s.relation + ' (giltiga: ' + RELATIONER.join(', ') + ')');
      if ((s.kontakt || s.mot) !== 'andra' || typeof andra !== 'function' || typeof andra.pose !== 'function') {
        throw new Error('relationen ' + s.relation + " kräver kontakt mot 'andra' och två händer (V eller hander: 'båda')");
      }
      const v = andra.pose(tid);
      const { del, andraDel } = relationsdelar(s);
      let n, d;
      if (s.relation === 'kors') {
        const sL = andraDel === 'flata' ? 1 : -1;   // vänsterytans utåtriktning längs n
        const sR = del === 'rygg' ? -1 : 1;         // högerdelens riktning längs n
        n = V.mul(v.n, -sL * sR);
        d = V.norm(V.cross(v.n, v.d));
        // Det håll som ligger närmast handens riktning, med framåt (+z, bort från kroppen) som
        // utslagsfråga så att handleden inte bryts bakåt mot kroppen.
        if (V.dot(d, pose.d) + 0.5 * d[2] < 0) d = V.mul(d, -1);
      } else if (s.relation === 'hakning') {
        n = V.mul(v.n, -1);
        d = rot(v.d, V.norm(v.n), Math.PI);            // fingrarna pekar mot varandra
      } else {                                         // flatas
        n = V.mul(v.n, -1);
        d = rot(v.d, V.norm(v.n), Math.PI / 2);        // fingrarna korsar i fingerplanet
        if (V.dot(d, pose.d) + 0.5 * d[2] < 0) d = V.mul(d, -1);
      }
      const dn = ortho(d, n);
      pose.d = dn[0]; pose.n = dn[1];
      return pose;
    };
    const medKontakt = (pose, s, tid) => {
      let sm = s, del = s.del || 'toppar';
      if (s.relation !== undefined) {
        relatera(pose, s, tid || 0);
        const delar = relationsdelar(s);
        sm = Object.assign({}, s, { andraDel: delar.andraDel });
        del = delar.del;
      }
      const m = malpunkt(sm, tid || 0);
      pose.los = (d, n, form) => handledFor(m, del, d, n, sida, form);
      if (iAnsiktet(s.kontakt || s.mot)) pose.ans = true; else delete pose.ans;
      pose.W = pose.los(pose.d, pose.n, pose.form);
      return pose;
    };
    const nyRikt = (nu, s) => {     // pose med eventuell ny riktning, vridning eller form
      const ny = kopia(nu);
      if (s.rikt || s.vrid) {
        const dn = ortho(s.rikt ? vek(s.rikt, sida) : nu.d, s.vrid ? vek(s.vrid, sida) : nu.n);
        ny.d = dn[0]; ny.n = dn[1];
      }
      if (s.form) ny.form = handform(s.form);
      return ny;
    };

    // startpose
    const dn0 = ortho(vek(r.rikt, sida), vek(r.vrid, sida));
    let nu = { W: [0, 0, 0], d: dn0[0], n: dn0[1], form: handform(r.form), los: null };
    const s0 = r.start || { lage: 'neutral' };
    if (s0.kontakt) medKontakt(nu, s0);
    else { nu.W = punkt(s0.lage || 'neutral', 0); if (s0.flytt) nu.W = V.add(nu.W, sidoFlytt(s0.flytt, sida)); if (iAnsiktet(s0.lage)) nu.ans = true; }

    const nycklar = [];
    let t = 0;
    const lagg = (pose, tid, mjuk) => { t += tid; nycklar.push(Object.assign(kopia(pose), { t, mjuk: mjuk || 'io' })); };
    nycklar.push(Object.assign(kopia(nu), { t: 0, mjuk: 'io' }));

    // B8: standardvärden för rörelsens storlek, skalade med f (1 utan krymp).
    // Samma funktion används när steget körs och när upprepa krymper stegen,
    // så att även standardlängder som inte står utskrivna krymper varv för varv.
    const medStandard = (x, f) => {
      const y = Object.assign({}, x);
      if (y.typ === 'för' && y.langd == null) y.langd = 0.1 * f;
      if (y.typ === 'för' && y.bage && y.bagHojd == null) y.bagHojd = 0.04 * f;
      if ((y.typ === 'cirkel' || y.typ === 'spiral') && y.radie == null) y.radie = 0.03 * f;
      if (y.typ === 'spiral' && y.fram && y.langd == null) y.langd = 0.05 * f;
      if (y.typ === 'sicksack' && y.bredd == null) y.bredd = 0.03 * f;
      if (y.typ === 'sicksack' && y.langd == null) y.langd = 0.1 * f;
      if (y.typ === 'båge' && y.langd == null && y.till == null) y.langd = 0.1 * f;
      if (y.typ === 'båge' && y.hojd == null) y.hojd = 0.04 * f;
      return y;
    };
    // Kopia av stegen där rörelsens storlek (langd, radie, slutradie, bredd, bagHojd, hojd
    // och slåstegets flytt) skalas med f. Standardvärden fylls i först och skalas också.
    const skalaSteg = (steg, f) => steg.map((x) => {
      const y = Object.assign({}, x);
      for (const k of ['langd', 'radie', 'slutradie', 'bredd', 'bagHojd', 'hojd']) if (typeof y[k] === 'number') y[k] *= f;
      if (y.typ === 'slå' && Array.isArray(y.flytt)) y.flytt = y.flytt.map((v) => v * f);
      const z = medStandard(y, f);
      if (Array.isArray(z.steg)) z.steg = skalaSteg(z.steg, f);
      return z;
    });
    const kor = (steg) => {
      for (const s of steg) {
        switch (s.typ) {
          case 'håll': lagg(nu, s.tid || 0.2); break;
          case 'för': {            // handen förs åt ett håll
            const v = V.mul(vek(s.hall, sida), s.langd == null ? 0.1 : s.langd);
            const ny = nyRikt(nu, s);
            const bas = nu.los;
            ny.W = V.add(nu.W, v); ny.los = bas ? (d, n, f) => V.add(bas(d, n, f), v) : null;
            if (s.fingrar) {
              // B34: fingrarna rör sig under förflyttningen. Mellanpunkter (minst 8 per svängning)
              // med samma bana som utan fingrar: positionen följer stegets easing, bågen en parabel.
              const takt = s.takt || 3, N = Math.max(8, Math.ceil(8 * takt));
              const mj = MJUK[s.bage ? 'io' : (s.mjuk || 'io')] || MJUK.io;
              const bv = s.bage ? V.mul(vek(s.bage, sida), s.bagHojd || 0.04) : null;
              const fore = nu;
              for (let i = 1; i <= N; i++) {
                const k = i / N;
                if (i === N) { nu = ny; lagg(nu, (s.tid || 0.3) / N, 'lin'); break; }
                const e = mj(k);
                const off = bv ? V.add(V.mul(v, e), V.mul(bv, 4 * e * (1 - e))) : V.mul(v, e);
                const p = kopia(fore);
                p.W = V.add(fore.W, off); p.los = bas ? (d, n, fm) => V.add(bas(d, n, fm), off) : null;
                p.d = slerp(fore.d, ny.d, e); p.n = ortho(p.d, slerp(fore.n, ny.n, e))[1];
                p.form = fingerSving(blandaForm(fore.form, ny.form, e), s.fingrar, k, takt);
                lagg(p, (s.tid || 0.3) / N, 'lin');
              }
            } else if (s.bage) {
              const mp = kopia(nu);
              const halv = V.add(V.mul(v, 0.5), V.mul(vek(s.bage, sida), s.bagHojd || 0.04));
              mp.W = V.add(nu.W, halv); mp.los = bas ? (d, n, f) => V.add(bas(d, n, f), halv) : null;
              mp.d = slerp(nu.d, ny.d, 0.5); mp.n = ortho(mp.d, slerp(nu.n, ny.n, 0.5))[1]; mp.form = blandaForm(nu.form, ny.form, 0.5);
              lagg(mp, (s.tid || 0.3) / 2, 'in');
              nu = ny; lagg(nu, (s.tid || 0.3) / 2, 'ut');
            } else { nu = ny; lagg(nu, s.tid || 0.3, s.mjuk); }
            break;
          }
          case 'kontakt': {        // en handdel förs till ett läge
            nu = medKontakt(nyRikt(nu, s), s, t + (s.tid || 0.25)); lagg(nu, s.tid || 0.25, s.mjuk); break;
          }
          case 'slå': {            // handen slås åt ett håll: vrids kring handleden
            const v = vek(s.hall, sida);
            let ax = V.cross(nu.d, v);
            if (V.len(ax) < 1e-3) break;
            ax = V.norm(ax);
            const ang = rad(s.grader == null ? 50 : s.grader);
            const ny = kopia(nu);
            ny.d = V.norm(rot(nu.d, ax, ang)); ny.n = V.norm(rot(nu.n, ax, ang)); ny.los = null;
            if (s.form) ny.form = handform(s.form);
            if (s.flytt) ny.W = V.add(ny.W, sidoFlytt(s.flytt, sida));
            nu = ny; lagg(nu, s.tid || 0.22, s.mjuk);
            break;
          }
          case 'vrid': {           // underarmen vrids: handflatan vänds åt ett nytt håll
            const ny = kopia(nu);
            ny.n = ortho(nu.d, vek(s.till, sida))[1];
            if (s.form) ny.form = handform(s.form);
            nu = ny; lagg(nu, s.tid || 0.25, s.mjuk);
            break;
          }
          case 'form': { const ny = kopia(nu); ny.form = handform(s.till); nu = ny; lagg(nu, s.tid || 0.2, s.mjuk); break; }
          // B7: formbytet under för, båge och cirkel ligger i byggHand och gäller därför både
          // högerhanden (steg) och vänsterhanden (stegV), som byggs med samma funktion.
          case 'cirkel': {         // cirklar: börjar åt u och går mot w
            const u = vek(s.u, sida), w = vek(s.w, sida);
            const rr = s.radie == null ? 0.03 : s.radie, varv = s.varv || 1;
            // B34: med fingrar tätas provpunkterna (minst 8 per fingersvängning); utan är det 10 per varv som förut.
            const takt = s.takt || 3, n8 = s.fingrar ? 10 * Math.max(1, Math.ceil((8 * takt) / (10 * varv))) : 10;
            const bas = nu.los, W0 = nu.W;
            // B7: med form byts handformen under rörelsen. Fingervinklarna blandas linjärt
            // (samma lin-easing som banan) från formen vid stegets start till målformen.
            const F0 = nu.form, Fmal = s.form ? handform(s.form) : null, N = n8 * varv;
            for (let i = 1; i <= N; i++) {
              const a = (i / n8) * 2 * Math.PI;
              const p = kopia(nu);
              if (Fmal) p.form = blandaForm(F0, Fmal, i / N);
              if (s.fingrar) p.form = fingerSving(p.form, s.fingrar, i / N, takt);
              const f = V.add(V.mul(u, (Math.cos(a) - 1) * rr), V.mul(w, Math.sin(a) * rr));
              p.W = V.add(W0, f); p.los = bas ? (d, n, fm) => V.add(bas(d, n, fm), f) : null;
              lagg(p, (s.tid || 0.5) / n8, 'lin');
              if (i === N) nu = p;
            }
            break;
          }
          case 'sicksack': {       // sicksack: framåt längs hall, växlar åt sidan längs tvär
            const h = vek(s.hall, sida), tv = vek(s.tvar !== undefined ? s.tvar : s['tvär'], sida);
            const antal = Math.max(1, Math.round(s.antal || 4));
            const L = s.langd == null ? 0.1 : s.langd, b = s.bredd == null ? 0.03 : s.bredd;
            const bas = nu.los, W0 = nu.W;
            for (let i = 1; i <= antal; i++) {
              // Hörnen växlar ±bredd/2 kring linjen; sista nyckeln landar på linjens slut.
              const sid = i === antal ? 0 : (i % 2 ? 0.5 : -0.5) * b;
              const f = V.add(V.mul(h, (L * i) / antal), V.mul(tv, sid));
              const p = kopia(nu);
              p.W = V.add(W0, f); p.los = bas ? (d, n, fm) => V.add(bas(d, n, fm), f) : null;
              lagg(p, (s.tid || 0.5) / antal, 'lin');
              if (i === antal) nu = p;
            }
            break;
          }
          case 'spiral': {         // spiral: som cirkel men radien går från radie till slutradie
            const u = vek(s.u, sida), w = vek(s.w, sida);
            const r0 = s.radie == null ? 0.03 : s.radie, r1 = s.slutradie == null ? r0 : s.slutradie;
            const fram = s.fram ? V.mul(vek(s.fram, sida), s.langd == null ? 0.05 : s.langd) : [0, 0, 0];
            const n8 = 10, steg = Math.max(1, Math.round(n8 * (s.varv || 1)));
            const bas = nu.los, W0 = nu.W;
            for (let i = 1; i <= steg; i++) {
              const a = (i / n8) * 2 * Math.PI, k = i / steg, rr = r0 + (r1 - r0) * k;
              // Mittpunkten ligger r0 bakåt längs u, så spiralen startar där handen är.
              const f = V.add(V.add(V.mul(u, Math.cos(a) * rr - r0), V.mul(w, Math.sin(a) * rr)), V.mul(fram, k));
              const p = kopia(nu);
              p.W = V.add(W0, f); p.los = bas ? (d, n, fm) => V.add(bas(d, n, fm), f) : null;
              lagg(p, (s.tid || 0.5) / n8, 'lin');
              if (i === steg) nu = p;
            }
            break;
          }
          case 'båge': {           // båge: från där handen står till ett mål, buktar åt bukt
            const sb = medStandard(s, 1);
            const W0 = nu.W, bas = sb.till == null ? nu.los : null;
            const mal = sb.till != null ? punkt(sb.till, t + (sb.tid || 0)) : V.add(W0, V.mul(vek(sb.hall, sida), sb.langd));
            const malAns = sb.till != null ? iAnsiktet(sb.till) : !!nu.ans;
            const korda = V.sub(mal, W0), kl = V.len(korda);
            // Buktens riktning görs vinkelrät mot kordan, så att hojd blir avståndet från den raka linjen.
            let b = vek(sb.bukt, sida);
            if (kl > 1e-9) {
              const kh = V.mul(korda, 1 / kl), vinkel = V.sub(b, V.mul(kh, V.dot(b, kh)));
              if (V.len(vinkel) > 1e-6) b = V.norm(vinkel);
            }
            // Kvadratisk Bézier: kontrollpunkten 2·hojd ut ger hojd mitt på banan.
            const kp = V.add(V.mul(korda, 0.5), V.mul(b, 2 * sb.hojd));
            // B34: med fingrar tätas provpunkterna (minst 8 per fingersvängning).
            const takt = s.takt || 3, n6 = s.fingrar ? Math.max(6, Math.ceil(8 * takt)) : 6;
            // B7: med form byts handformen under bågen, som i cirkel (lin-easing över stegets tid).
            const F0 = nu.form, Fmal = s.form ? handform(s.form) : null;
            for (let i = 1; i <= n6; i++) {
              const u = i / n6;
              const f = V.add(V.mul(kp, 2 * u * (1 - u)), V.mul(korda, u * u));
              const p = kopia(nu);
              if (Fmal) p.form = blandaForm(F0, Fmal, u);
              if (s.fingrar) p.form = fingerSving(p.form, s.fingrar, u, takt);
              p.W = V.add(W0, f); p.los = bas ? (d, n, fm) => V.add(bas(d, n, fm), f) : null;
              if (i === n6) { if (malAns) p.ans = true; else delete p.ans; }
              lagg(p, (sb.tid || 0.3) / n6, 'lin');
              if (i === n6) nu = p;
            }
            break;
          }
          case 'upprepa': {
            const krymp = s.krymp || 0;
            for (let i = 0; i < (s.n || 2); i++) kor(krymp ? skalaSteg(s.steg, Math.pow(1 - krymp, i)) : s.steg);
            break;
          }
          default: throw new Error('Okänt steg: ' + s.typ);
        }
      }
    };
    kor(r.steg || []);
    return nycklar;
  }

  // ------------------------------------------------------------------ munnen
  /*
   * Munformerna följer de tio synliga munsegment som Bergman och Wallin (2001)
   * beskriver för svenskt teckenspråk: tre slutna och sju öppna. En munrörelse
   * är oftast två segment, högst tre.
   * b bredd, o öppning, k fyllighet i mungiporna, le leende, ta tänder,
   * tu tunga, fv underläpp mot övertänderna, lt läpptjocklek, ki kinder,
   * up hur stor del av öppningen som ligger ovanför mungiporna.
   */
  const MUNFORM = {
    vila: { b: 0.82, o: 0, k: 0.6, le: 1, ta: 0, tu: 0, fv: 0, lt: 1, ki: 0, up: 0.2 },
    bilabial: { b: 0.7, o: 0, k: 0.6, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.5, ki: 0, up: 0.2 },      // läpparna spänt ihop
    kinder: { b: 0.62, o: 0, k: 0.6, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.5, ki: 1, up: 0.2 },        // uppblåsta kinder
    labiodental: { b: 0.78, o: 0.06, k: 0.6, le: 0, ta: 0, tu: 0, fv: 1, lt: 1, ki: 0, up: 0.2 },  // underläpp mot övertänderna
    utdragen: { b: 1.16, o: 0.3, k: 0.62, le: 0.3, ta: 0.85, tu: 0, fv: 0, lt: 1, ki: 0, up: 0.25 },
    framskjuten: { b: 0.44, o: 0.3, k: 1, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.9, ki: 0, up: 0.5 },
    rund: { b: 0.56, o: 0.6, k: 1, le: 0, ta: 0, tu: 0.2, fv: 0, lt: 1.5, ki: 0, up: 0.48 },
    snörpt: { b: 0.32, o: 0.1, k: 1, le: 0, ta: 0, tu: 0, fv: 0, lt: 2.1, ki: 0, up: 0.5 },
    öppen: { b: 0.84, o: 0.86, k: 0.95, le: 0, ta: 0.3, tu: 0.45, fv: 0, lt: 1, ki: 0, up: 0.36 },
    halvöppen: { b: 1.1, o: 0.52, k: 0.72, le: 0.2, ta: 0.62, tu: 0.25, fv: 0, lt: 1, ki: 0, up: 0.24 },  // utdragna läppar, halvöppen käke
    luftström: { b: 0.7, o: 0.2, k: 0.75, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.2, ki: 0, up: 0.4 },
    tunga: { b: 0.8, o: 0.42, k: 0.8, le: 0, ta: 0.2, tu: 1.6, fv: 0, lt: 1, ki: 0, up: 0.3 },
    glipa: { b: 0.84, o: 0.16, k: 0.65, le: 0.2, ta: 0.3, tu: 0, fv: 0, lt: 1, ki: 0, up: 0.3 },   // lätt öppen mun mellan segment
    // C6: munformer i teckenspråket som inte kommer från svenska ord. ki under 0 är insugna kinder.
    spända: { b: 0.98, o: 0, k: 0.5, le: 0.4, ta: 0, tu: 0, fv: 0, lt: 0.7, ki: 0, up: 0.2 },          // spända, utdragna läppar
    spetsade: { b: 0.4, o: 0.04, k: 1, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.8, ki: 0, up: 0.5 },          // läpparna spetsade framåt
    sammanpressade: { b: 0.76, o: 0, k: 0.6, le: -0.3, ta: 0, tu: 0, fv: 0, lt: 0.5, ki: 0, up: 0.2 }, // läpparna hårt ihop, smala
    tungspets: { b: 0.78, o: 0.14, k: 0.7, le: 0, ta: 0.5, tu: 1.15, fv: 0, lt: 1, ki: 0, up: 0.35 },  // tungspetsen mellan tänderna
    luftpust: { b: 0.5, o: 0.12, k: 0.9, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.6, ki: 0.5, up: 0.45 },    // kort pust genom smal öppning
    insugna: { b: 0.6, o: 0, k: 0.6, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.2, ki: -1, up: 0.2 },          // insugna kinder
  };
  /** 'öppen' eller { form: 'utdragen', styrka: 0.7 }: styrka under 1 ger en svagare form. */
  function munform(x) {
    const namn = typeof x === 'object' ? x.form : x, m = MUNFORM[namn];
    if (!m) throw new Error('Okänd munform: ' + namn);
    const st = typeof x === 'object' && x.styrka != null ? x.styrka : 1;
    if (st === 1) return m;
    const ut = {};
    for (const n in m) ut[n] = lerpN(MUNFORM.vila[n], m[n], st);
    return ut;
  }
  /**
   * Munspår ur receptets fält mun: ['bilabial', 'utdragen'] eller
   * { segment: [...], start: -0.2, langd: 0.7 }. Munnen börjar strax före slaget.
   */
  function byggMun(r, t0, slag) {
    const vila = MUNFORM.vila, spar = [{ t: 0, p: vila }];
    if (!r.mun) return spar;
    const m = Array.isArray(r.mun) ? { segment: r.mun } : r.mun;
    const start = t0 + (m.start == null ? -0.2 : m.start);
    const langd = m.langd == null ? Math.min(0.95, slag + 0.15) : m.langd;
    const vikt = m.segment.map((x) => (typeof x === 'object' && x.vikt) || 1), summa = vikt.reduce((a, b) => a + b, 0);
    const byte = 0.085;                                 // tiden mellan två munformer
    let t = start;
    spar.push({ t: Math.max(0.01, t - byte), p: vila });
    m.segment.forEach((x, i) => {
      const p = munform(x), d = langd * vikt[i] / summa;
      spar.push({ t, p }); spar.push({ t: t + Math.max(0.02, d - byte), p });
      t += d;
    });
    spar.push({ t: t + 0.03, p: vila });
    return spar;
  }
  function munVid(spar, t) {
    if (t <= spar[0].t) return spar[0].p;
    for (let i = 1; i < spar.length; i++) {
      const b = spar[i];
      if (t <= b.t) {
        const a = spar[i - 1], span = b.t - a.t;
        if (span < 1e-6 || a.p === b.p) return b.p;
        const k = MJUK.io((t - a.t) / span), ut = {};
        for (const n in a.p) ut[n] = lerpN(a.p[n], b.p[n], k);
        return ut;
      }
    }
    return spar[spar.length - 1].p;
  }

  // ------------------------------------------------------------------ brynen
  /*
   * C1: ögonbrynens lägen. l är lyft (-1 sänkt .. 1 lyft), i är hur mycket brynen
   * dras ihop mot mitten (0..1). Lägena är egna utkast och inte granskade.
   */
  const BRYNLAGE = {
    neutral: { l: 0, i: 0 },
    lyft: { l: 1, i: 0 },
    sank: { l: -1, i: 0 },
    ihop: { l: 0, i: 1 },
    'lyft+ihop': { l: 0.7, i: 0.8 },
    'sank+ihop': { l: -0.8, i: 1 },
  };
  /**
   * Brynspår ur receptets fält bryn: ['lyft'] eller { forlopp: ['lyft', 'ihop'] }.
   * Lägena delar slaget lika och tonas in och ut på 0,12 s. Neutralt före och efter.
   */
  function byggBryn(r, t0, slag) {
    const neutral = BRYNLAGE.neutral, spar = [{ t: 0, p: neutral }];
    if (!r.bryn) return spar;
    const forlopp = Array.isArray(r.bryn) ? r.bryn : r.bryn.forlopp;
    if (!Array.isArray(forlopp) || !forlopp.length) return spar;
    const rampa = 0.12, d = Math.max(0.05, slag) / forlopp.length, byte = Math.min(0.2, 0.6 * d);
    let t = t0;
    spar.push({ t: Math.max(0.01, t - rampa), p: neutral });
    forlopp.forEach((namn, i) => {
      const p = BRYNLAGE[namn];
      if (!p) throw new Error('Okänt brynläge: ' + namn);
      spar.push({ t: i === 0 ? t : t + byte, p });
      spar.push({ t: Math.max(t + (i === 0 ? 0.02 : byte + 0.02), t + d), p });
      t += d;
    });
    spar.push({ t: t + rampa, p: neutral });
    return spar;
  }
  /** Brynens läge vid tiden t: { lyft: -1..1, ihop: 0..1 }. Utan spår neutralt. */
  function brynVid(spar, t) {
    const ut = (p) => ({ lyft: p.l, ihop: p.i });
    if (!spar || !spar.length) return ut(BRYNLAGE.neutral);
    if (t <= spar[0].t) return ut(spar[0].p);
    for (let i = 1; i < spar.length; i++) {
      const b = spar[i];
      if (t <= b.t) {
        const a = spar[i - 1], span = b.t - a.t;
        if (span < 1e-6 || a.p === b.p) return ut(b.p);
        const k = MJUK.io((t - a.t) / span);
        return { lyft: lerpN(a.p.l, b.p.l, k), ihop: lerpN(a.p.i, b.p.i, k) };
      }
    }
    return ut(spar[spar.length - 1].p);
  }

  // ------------------------------------------------------------------ blinkningar
  /*
   * C4: ögonlocken. Naturliga blinkningar med 3–5 s mellanrum ur en fast följd (inte
   * slump, så att bilderna blir stabila) och alltid en blinkning vid frasens slut.
   */
  const BLINK = { tid: 0.15, forsta: 1.7, mellan: [3.6, 4.4, 3.1, 4.8, 3.9, 4.2, 3.4] };
  /** Starttiderna för blinkningarna i en fras som är total sekunder lång (eller öppen). */
  function blinkTider(total) {
    const slut = Number.isFinite(total) && total > 0 ? Math.max(0, total - BLINK.tid - 0.05) : null;
    return { slut, naturlig: (t) => {
      // senaste naturliga blinkstart <= t
      let s = BLINK.forsta, i = 0, forra = null;
      while (s <= t) { forra = s; s += BLINK.mellan[i++ % BLINK.mellan.length]; }
      return forra;
    } };
  }
  /** Hur stängda ögonlocken är vid tiden t, 0 (öppna) till 1 (stängda). tidslinje: { total } eller ett tal. */
  function blinkVid(tidslinje, t) {
    if (!Number.isFinite(t) || t < 0) return 0;
    const total = typeof tidslinje === 'number' ? tidslinje : tidslinje && tidslinje.total;
    const { slut, naturlig } = blinkTider(total);
    const form = (a) => (a === null || t < a || t > a + BLINK.tid) ? 0 : Math.sin(Math.PI * (t - a) / BLINK.tid);
    // C9: tidslinjens ogon (t.ex. känslan trött) är ögonlockens vilonivå.
    const bas = tidslinje && typeof tidslinje === 'object' && Number.isFinite(tidslinje.ogon) ? tidslinje.ogon : 0;
    let v = Math.max(bas, form(slut));
    const n = naturlig(t);
    // naturliga blinkningar som krockar med slutblinkningen hoppas över
    if (n !== null && (slut === null || Math.abs(n - slut) > 0.5)) v = Math.max(v, form(n));
    return Math.min(1, Math.max(0, v));
  }

  // ------------------------------------------------------------------ huvudet
  /*
   * C2: huvudets lägen och rörelser. nick (x, + nedåt), vrid (y), luta (z) i radianer
   * och fram (z) i meter. nick och skaka är upprepade rörelser (svängning) kring
   * neutralt läge. Lägena är egna utkast och inte granskade.
   */
  const HUVUDLAGE = {
    neutral: { nick: 0, vrid: 0, luta: 0, fram: 0 },
    nick: { nick: 0, vrid: 0, luta: 0, fram: 0, rorelse: 'nick' },
    skaka: { nick: 0, vrid: 0, luta: 0, fram: 0, rorelse: 'skaka' },
    'luta-vanster': { nick: 0, vrid: 0, luta: 0.22, fram: 0 },
    'luta-hoger': { nick: 0, vrid: 0, luta: -0.22, fram: 0 },
    fram: { nick: 0.06, vrid: 0, luta: 0, fram: 0.025 },
    // C7: huvudet fram med en lätt nick framåt, för ja/nej-frågans ansikte. Eget utkast.
    'fram-nick': { nick: 0.14, vrid: 0, luta: 0, fram: 0.025 },
    bak: { nick: -0.08, vrid: 0, luta: 0, fram: -0.015 },
  };
  const HUVUD_SVANG = { nick: { amp: 0.25, perioder: 2.5 }, skaka: { amp: 0.3, perioder: 2.5 } };
  /**
   * Huvudspår ur receptets fält huvud: ['nick'] eller { forlopp: ['luta-hoger', 'fram'] }.
   * Byggs som brynspåret. Segment med rörelse får { r: namn, a, b } för svängningen.
   */
  function byggHuvud(r, t0, slag) {
    const neutral = HUVUDLAGE.neutral, spar = [{ t: 0, p: neutral }];
    if (!r.huvud) return spar;
    const forlopp = Array.isArray(r.huvud) ? r.huvud : r.huvud.forlopp;
    if (!Array.isArray(forlopp) || !forlopp.length) return spar;
    const rampa = 0.12, d = Math.max(0.05, slag) / forlopp.length, byte = Math.min(0.2, 0.6 * d);
    let t = t0;
    spar.push({ t: Math.max(0.01, t - rampa), p: neutral });
    spar.svang = [];
    forlopp.forEach((namn, i) => {
      const p = HUVUDLAGE[namn];
      if (!p) throw new Error('Okänt huvudläge: ' + namn);
      spar.push({ t: i === 0 ? t : t + byte, p });
      spar.push({ t: Math.max(t + (i === 0 ? 0.02 : byte + 0.02), t + d), p });
      if (p.rorelse) spar.svang.push({ rorelse: p.rorelse, a: t, b: t + d });
      t += d;
    });
    spar.push({ t: t + rampa, p: neutral });
    return spar;
  }
  /** Huvudets läge vid tiden t: { nick, vrid, luta, fram }. Utan spår neutralt. */
  function huvudVid(spar, t) {
    const ut = (p) => ({ nick: p.nick, vrid: p.vrid, luta: p.luta, fram: p.fram });
    if (!spar || !spar.length) return ut(HUVUDLAGE.neutral);
    let v = ut(spar[spar.length - 1].p);
    if (t <= spar[0].t) v = ut(spar[0].p);
    else {
      for (let i = 1; i < spar.length; i++) {
        const b = spar[i];
        if (t <= b.t) {
          const a = spar[i - 1], span = b.t - a.t;
          if (span < 1e-6 || a.p === b.p) { v = ut(b.p); break; }
          const k = MJUK.io((t - a.t) / span);
          v = { nick: lerpN(a.p.nick, b.p.nick, k), vrid: lerpN(a.p.vrid, b.p.vrid, k), luta: lerpN(a.p.luta, b.p.luta, k), fram: lerpN(a.p.fram, b.p.fram, k) };
          break;
        }
      }
    }
    (spar.svang || []).forEach((s) => {
      if (t <= s.a || t >= s.b) return;
      const x = (t - s.a) / (s.b - s.a), sv = HUVUD_SVANG[s.rorelse];
      // tonas in och ut; C8: frasspår har egen perioder och tonar under s.ton sekunder
      const ton = s.ton ? Math.min(1, (t - s.a) / s.ton, (s.b - t) / s.ton) : Math.min(1, x / 0.2, (1 - x) / 0.2);
      const y = sv.amp * ton * Math.sin(2 * Math.PI * (s.perioder || sv.perioder) * x);
      if (s.rorelse === 'nick') v.nick += Math.abs(y);                // nedåtrörelser
      else v.vrid += y;
    });
    return v;
  }

  // ------------------------------------------------------------------ överkroppen
  /*
   * C5: överkroppens lägen. luta (z, + åt vänster som huvudets luta) och vrid (y) i radianer
   * kring höften, axlar 0..1 är axelryck (1 = fullt uppdragna axlar). Egna utkast, ogranskade.
   */
  const KROPPLAGE = {
    neutral: { luta: 0, vrid: 0, axlar: 0 },
    'luta-vanster': { luta: 0.1, vrid: 0, axlar: 0 },
    'luta-hoger': { luta: -0.1, vrid: 0, axlar: 0 },
    'vrid-vanster': { luta: 0, vrid: 0.25, axlar: 0 },
    'vrid-hoger': { luta: 0, vrid: -0.25, axlar: 0 },
    ryck: { luta: 0, vrid: 0, axlar: 1 },
  };
  const KROPP_HOFT = 0.45;   // höftens avstånd under axellinjen (vridpunkt)
  const KROPP_RYCK = 0.035;  // hur högt axlarna dras upp vid axlar = 1
  /** Kroppsspår ur receptets fält kropp, byggt som huvudspåret (utan svängning). */
  function byggKropp(r, t0, slag) {
    const neutral = KROPPLAGE.neutral, spar = [{ t: 0, p: neutral }];
    if (!r.kropp) return spar;
    const forlopp = Array.isArray(r.kropp) ? r.kropp : r.kropp.forlopp;
    if (!Array.isArray(forlopp) || !forlopp.length) return spar;
    const rampa = 0.12, d = Math.max(0.05, slag) / forlopp.length, byte = Math.min(0.2, 0.6 * d);
    let t = t0;
    spar.push({ t: Math.max(0.01, t - rampa), p: neutral });
    forlopp.forEach((namn, i) => {
      const p = KROPPLAGE[namn];
      if (!p) throw new Error('Okänt kroppsläge: ' + namn);
      spar.push({ t: i === 0 ? t : t + byte, p });
      spar.push({ t: Math.max(t + (i === 0 ? 0.02 : byte + 0.02), t + d), p });
      t += d;
    });
    spar.push({ t: t + rampa, p: neutral });
    return spar;
  }
  /** Kroppens läge vid tiden t: { luta, vrid, axlar }. tl är en tidslinje (tl.kropp) eller ett spår. */
  function kroppVid(tl, t) {
    const spar = Array.isArray(tl) ? tl : tl && tl.kropp;
    const ut = (p) => ({ luta: p.luta, vrid: p.vrid, axlar: p.axlar });
    if (!spar || !spar.length) return ut(KROPPLAGE.neutral);
    if (t <= spar[0].t) return ut(spar[0].p);
    for (let i = 1; i < spar.length; i++) {
      const b = spar[i];
      if (t <= b.t) {
        const a = spar[i - 1], span = b.t - a.t;
        if (span < 1e-6 || a.p === b.p) return ut(b.p);
        const k = MJUK.io((t - a.t) / span);
        return { luta: lerpN(a.p.luta, b.p.luta, k), vrid: lerpN(a.p.vrid, b.p.vrid, k), axlar: lerpN(a.p.axlar, b.p.axlar, k) };
      }
    }
    return ut(spar[spar.length - 1].p);
  }
  /** Axelpunkten (sida 1 = höger, -1 = vänster) flyttad efter kroppsläget kl. */
  function kroppAxel(sida, kl) {
    const S = FIG.axel[sida > 0 ? 'H' : 'V'];
    if (!kl) return S.slice();
    const P = [0, S[1] - KROPP_HOFT, 0];
    let [x, y, z] = V.sub(S, P);
    y += KROPP_RYCK * (kl.axlar || 0);
    const cz = Math.cos(kl.luta || 0), sz = Math.sin(kl.luta || 0);
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    const cy = Math.cos(kl.vrid || 0), sy = Math.sin(kl.vrid || 0);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    return V.add(P, [x, y, z]);
  }

  /**
   * C8: huvudspår över en hel fras. recepter spelas i följd, vart och ett under sin
   * kompilerade total (tecken i startar vid summan av de föregåendes total).
   * lage är ett rörelseläge ur HUVUDLAGE ('skaka' eller 'nick') som läggs från första
   * tecknets slagstart till sista tecknets slagslut. Tecknens egna huvudlägen (luta, fram ...)
   * behålls förskjutna i tid; deras egna svängningar behålls där frasrörelsen inte gäller.
   * Före och efter frasrörelsen är huvudet neutralt (om tecknen inte säger annat).
   * Returnerar spåret (för huvudVid) med spar.total och spar.delar = [{ start, slut }].
   */
  function frasHuvud(recepter, lage) {
    const p = HUVUDLAGE[lage];
    if (!p || !p.rorelse) throw new Error('Okänt huvudläge för fras: ' + lage);
    const neutral = HUVUDLAGE.neutral, spar = [{ t: 0, p: neutral }], egna = [];
    spar.svang = []; spar.delar = [];
    let off = 0, a = null, b = 0;
    (recepter || []).forEach((r) => {
      const tl = kompilera(r);
      spar.delar.push({ start: off, slut: off + tl.total });
      if (a === null) a = off + tl.slagStart;
      b = off + tl.slagSlut;
      (tl.huvud || []).slice(1).forEach((k) => spar.push({ t: off + k.t, p: k.p }));
      (tl.huvud.svang || []).forEach((s) => egna.push({ rorelse: s.rorelse, a: off + s.a, b: off + s.b }));
      off += tl.total;
    });
    spar.total = off;
    if (a === null || b <= a) return spar;
    const sv = HUVUD_SVANG[p.rorelse];
    const fart = sv.perioder / 0.8;                                  // ungefär som i ett tecken
    spar.svang.push({ rorelse: p.rorelse, a, b, perioder: Math.max(sv.perioder, Math.round((b - a) * fart) + 0.5), ton: 0.15 });
    // Egna svängningar: bara delarna utanför frasrörelsen.
    egna.forEach((s) => {
      if (s.a < a) spar.svang.push({ rorelse: s.rorelse, a: s.a, b: Math.min(s.b, a) });
      if (s.b > b) spar.svang.push({ rorelse: s.rorelse, a: Math.max(s.a, b), b: s.b });
    });
    spar.svang = spar.svang.filter((s) => s.b - s.a > 1e-6);
    return spar;
  }

  /**
   * C2: en punkt i ansiktet följer huvudet. Punkten roteras kring nacken
   * (huvudets mitt minus huvudradien i y) i samma ordning som render3d vrider
   * huvudgruppen (Euler XYZ: luta kring z först, sedan vrid kring y, sist nick kring x),
   * och flyttas sedan fram i z.
   */
  function nacke() { return [FIG.huvud[0], FIG.huvud[1] - FIG.huvudR[1] * (FIG.huvudSkala || 1), FIG.huvud[2]]; }
  function foljHuvud(punkt, hl) {
    if (!hl) return punkt.slice();
    const N = nacke();
    let [x, y, z] = V.sub(punkt, N);
    const cz = Math.cos(hl.luta || 0), sz = Math.sin(hl.luta || 0);
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    const cy = Math.cos(hl.vrid || 0), sy = Math.sin(hl.vrid || 0);
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    const cx = Math.cos(hl.nick || 0), sx = Math.sin(hl.nick || 0);
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    return [x + N[0], y + N[1], z + N[2] + (hl.fram || 0)];
  }

  // ------------------------------------------------------------------ blicken
  /*
   * C3 (del 1): ögonens blick som pupillförskjutning { x, y } i −1..1, där x > 0 är
   * åt figurens höger sett från betraktaren och y > 0 uppåt. betraktare är rakt fram.
   * Lägena är egna utkast och inte granskade.
   * C3 (del 2): 'hand-hoger', 'hand-vanster' och 'hander' (mitten av båda) följer den egna
   * handen. De räknas vid tiden t ur posen från poseVid (se blickVid). x och y här är
   * reservvärden när ingen pose skickas med, så att äldre anrop fungerar som förut.
   */
  const BLICKLAGE = {
    betraktare: { x: 0, y: 0 },
    upp: { x: 0, y: 0.8 },
    ner: { x: 0, y: -0.7 },
    vanster: { x: -0.85, y: 0 },
    hoger: { x: 0.85, y: 0 },
    'fram-vanster': { x: -0.5, y: -0.25 },
    'fram-hoger': { x: 0.5, y: -0.25 },
    // Höger hand ligger åt −x i världen (betraktarens vänster), därav reservvärdena.
    'hand-hoger': { hand: 'H', x: -0.5, y: -0.25 },
    'hand-vanster': { hand: 'V', x: 0.5, y: -0.25 },
    hander: { hand: 'bada', x: 0, y: -0.25 },
  };
  const klamp1 = (v) => Math.max(-1, Math.min(1, v));
  /**
   * C3: blickmålet för ett handläge. pose = { H, V } från poseVid (valfritt huvud: huvudläge).
   * Handens W minus ögonens mitt (huvudets mitt, flyttad med huvudspåret), i huvudets
   * koordinater: x = dx / 0,25 och y = dy / 0,2, begränsade till −1..1.
   */
  function handBlick(p, pose) {
    if (!p.hand || !pose) return { x: p.x, y: p.y };
    const W = (s) => (pose[s] && pose[s].W ? pose[s].W : null);
    let mal;
    if (p.hand === 'bada') {
      const a = W('H'), b = W('V');
      mal = a && b ? V.lerp(a, b, 0.5) : a || b;
    } else mal = W(p.hand);
    if (!mal) return { x: p.x, y: p.y };
    const oga = pose.huvud ? foljHuvud(FIG.huvud, pose.huvud) : FIG.huvud;
    let dx = mal[0] - oga[0], dy = mal[1] - oga[1], dz = mal[2] - oga[2];
    // I huvudets koordinater: vrid tillbaka huvudets nick, vridning och lutning (omvänt mot foljHuvud),
    // så att ett huvud som redan vänts mot handen ger mindre pupillförskjutning.
    const hl = pose.huvud;
    if (hl) {
      const cx = Math.cos(hl.nick || 0), sx = Math.sin(hl.nick || 0);
      [dy, dz] = [dy * cx + dz * sx, -dy * sx + dz * cx];
      const cy = Math.cos(hl.vrid || 0), sy = Math.sin(hl.vrid || 0);
      [dx, dz] = [dx * cy - dz * sy, dx * sy + dz * cy];
      const cz = Math.cos(hl.luta || 0), sz = Math.sin(hl.luta || 0);
      [dx, dy] = [dx * cz + dy * sz, -dx * sz + dy * cz];
    }
    return { x: klamp1(dx / 0.25), y: klamp1(dy / 0.2) };
  }
  /** Blickspår ur receptets fält blick: ['hoger'] eller { forlopp: [...] }, som brynspåret. */
  function byggBlick(r, t0, slag) {
    const bas = BLICKLAGE.betraktare, spar = [{ t: 0, p: bas }];
    if (!r.blick) return spar;
    const forlopp = Array.isArray(r.blick) ? r.blick : r.blick.forlopp;
    if (!Array.isArray(forlopp) || !forlopp.length) return spar;
    const rampa = 0.12, d = Math.max(0.05, slag) / forlopp.length, byte = Math.min(0.2, 0.6 * d);
    let t = t0;
    spar.push({ t: Math.max(0.01, t - rampa), p: bas });
    forlopp.forEach((namn, i) => {
      const p = BLICKLAGE[namn];
      if (!p) throw new Error('Okänt blickläge: ' + namn);
      spar.push({ t: i === 0 ? t : t + byte, p });
      spar.push({ t: Math.max(t + (i === 0 ? 0.02 : byte + 0.02), t + d), p });
      t += d;
    });
    spar.push({ t: t + rampa, p: bas });
    return spar;
  }
  /**
   * Blicken vid tiden t: { x, y } i −1..1. Utan spår mot betraktaren (0, 0).
   * pose (valfri) = { H, V } från poseVid vid samma t, för handlägena (C3).
   */
  function blickVid(spar, t, pose) {
    const ut = (p) => handBlick(p, pose);
    if (!spar || !spar.length) return ut(BLICKLAGE.betraktare);
    if (t <= spar[0].t) return ut(spar[0].p);
    for (let i = 1; i < spar.length; i++) {
      const b = spar[i];
      if (t <= b.t) {
        const a = spar[i - 1], span = b.t - a.t;
        if (span < 1e-6 || a.p === b.p) return ut(b.p);
        const k = MJUK.io((t - a.t) / span), pa = ut(a.p), pb = ut(b.p);
        return { x: lerpN(pa.x, pb.x, k), y: lerpN(pa.y, pb.y, k) };
      }
    }
    return ut(spar[spar.length - 1].p);
  }

  const TID = { paus: 0.22, fore: 0.44, hall: 0.34, efter: 0.5 };

  // ------------------------------------------------------------------ frågeansikten
  /*
   * C7 (AI-delen): förval för frågeansikten, byggda av bryn- och huvudspåren.
   * fraga-jn: ja/nej-fråga, bryn lyft och huvudet fram med en lätt nick framåt.
   * fraga-ord: frågeordsfråga, bryn sänkta och ihopdragna, huvudet fram.
   * Egna utkast, ogranskade tills döva granskare (F1) jämfört dem med källa och tecknare.
   */
  const ANSIKTE = {
    'fraga-jn': { bryn: ['lyft'], huvud: ['fram-nick'] },
    'fraga-ord': { bryn: ['sank+ihop'], huvud: ['fram'] },
  };
  /** Receptet med frågeansiktets spår ifyllda där egna bryn eller huvud saknas. */
  function medAnsikte(r) {
    if (!r || r.ansikte === undefined) return r;
    const namn = typeof r.ansikte === 'string' ? [r.ansikte] : r.ansikte && Array.isArray(r.ansikte.forlopp) ? r.ansikte.forlopp : null;
    if (!namn || !namn.length) throw new Error('Okänt frågeansikte: ' + JSON.stringify(r.ansikte));
    const forval = namn.map((n) => {
      if (!Object.prototype.hasOwnProperty.call(ANSIKTE, n)) throw new Error('Okänt frågeansikte: ' + n);
      return ANSIKTE[n];
    });
    const ut = Object.assign({}, r);
    if (!r.bryn) ut.bryn = { forlopp: [].concat(...forval.map((a) => a.bryn)) };
    if (!r.huvud) ut.huvud = { forlopp: [].concat(...forval.map((a) => a.huvud)) };
    return ut;
  }

  // ------------------------------------------------------------------ C9: känslor
  /*
   * Sex känsloansikten byggda av befintliga lägen: bryn ur BRYNLAGE, mun ur MUNFORM och
   * huvud ur HUVUDLAGE. ogon (0..1) är hur stängda ögonlocken är i vila och läggs på
   * blinkläget (blinkVid), så trött får halvstängda ögon. Egna utkast, ogranskade.
   */
  const KANSLA = {
    glad: { bryn: 'lyft', mun: 'utdragen', huvud: 'luta-hoger', ogon: 0 },
    ledsen: { bryn: 'lyft+ihop', mun: 'snörpt', huvud: 'fram', ogon: 0 },
    arg: { bryn: 'sank+ihop', mun: 'bilabial', huvud: 'fram', ogon: 0 },
    'förvånad': { bryn: 'lyft', mun: 'öppen', huvud: 'bak', ogon: 0 },
    'trött': { bryn: 'sank', mun: 'glipa', huvud: 'luta-vanster', ogon: 0.5 },
    'rädd': { bryn: 'lyft+ihop', mun: 'halvöppen', huvud: 'bak', ogon: 0 },
  };
  /** Receptet med känslans bryn, mun och huvud ifyllda där receptet saknar egna. */
  function medKansla(r) {
    if (!r || r.kansla === undefined) return r;
    if (typeof r.kansla !== 'string' || !Object.prototype.hasOwnProperty.call(KANSLA, r.kansla)) throw new Error('Okänd känsla: ' + JSON.stringify(r.kansla));
    const k = KANSLA[r.kansla], ut = Object.assign({}, r);
    if (!r.bryn) ut.bryn = [k.bryn];
    if (!r.mun) ut.mun = [k.mun];
    if (!r.huvud) ut.huvud = [k.huvud];
    return ut;
  }

  // ------------------------------------------------------------------ B35: tvåhandssteg
  // Ett för-steg i steg (högerhanden) kan ha tvahand: 'konvergera' | 'divergera' | 'studs'.
  // Vänsterhanden får då ett speglat för-steg med samma tid och varaktighet. Vänsterhandens
  // steg byggs med sida -1 i byggHand, som negerar x-komponenten i hall (vek), så en kopia av
  // steget med samma hall rör vänsterhanden spegelvänt kring kroppens mittlinje.
  // Saknas hall: konvergera går mot mittlinjen ('vänster' för högerhanden), divergera bort
  // ('höger'). studs delas i två halva för-steg, in (hall) och ut (motsatt hall), med samma
  // totala tid. Utan tvahand returneras receptet orört (samma objekt).
  const TVAHAND = ['divergera', 'konvergera', 'studs'];
  const STEGTID = { 'håll': 0.2, 'för': 0.3, 'kontakt': 0.25, 'slå': 0.22, 'vrid': 0.25, 'form': 0.2, 'cirkel': 0.5, 'sicksack': 0.5, 'spiral': 0.5, 'båge': 0.3 };
  /** Ett stegs varaktighet i sekunder (samma standardtider som byggHand). */
  function stegTid(s) {
    if (!s || typeof s !== 'object') return 0;
    if (s.typ === 'upprepa') return (s.n || 2) * (Array.isArray(s.steg) ? s.steg.reduce((a, x) => a + stegTid(x), 0) : 0);
    return typeof s.tid === 'number' ? s.tid : (STEGTID[s.typ] || 0.3);
  }
  /** Högerhandens för-steg med tvahand som en lista av vanliga för-steg (studs blir två). */
  function tvahandDelar(s) {
    const y = Object.assign({}, s); delete y.tvahand;
    const tid = stegTid(s);
    if (s.tvahand === 'studs') {
      const h = s.hall == null ? 'vänster' : s.hall, mot = V.mul(hall(h), -1);
      return [Object.assign({}, y, { hall: h, tid: tid / 2 }), Object.assign({}, y, { hall: mot, tid: tid / 2 })];
    }
    if (y.hall == null) y.hall = s.tvahand === 'konvergera' ? 'vänster' : 'höger';
    y.tid = tid;
    return [y];
  }
  /**
   * Lägg in steget ny i listan lista vid tiden a (sekunder). Bara håll-steg får överlappa
   * [a, a + tid]; de delas vid a och slutet. Ger null vid krock med ett eget steg.
   */
  function laggInVid(lista, a, ny) {
    const b = a + stegTid(ny), eps = 1e-9, ut = [];
    let t = 0, lagd = false;
    for (const s of lista) {
      const d = stegTid(s), s0 = t, s1 = t + d;
      t = s1;
      if (s1 <= a + eps || s0 >= b - eps) {
        if (!lagd && s0 >= b - eps) { ut.push(ny); lagd = true; }
        ut.push(s); continue;
      }
      if (s.typ !== 'håll') return null;           // krock med ett eget steg i vänsterhanden
      if (s0 < a - eps) ut.push(Object.assign({}, s, { tid: a - s0 }));
      if (!lagd) { ut.push(ny); lagd = true; }
      if (s1 > b + eps) ut.push(Object.assign({}, s, { tid: s1 - b }));
    }
    if (!lagd) {
      if (a > t + eps) ut.push({ typ: 'håll', tid: a - t });
      ut.push(ny);
    }
    return ut;
  }
  /**
   * B35: förbehandling av tvåhandssteg. Ger { recept, krockar } där krockar är index i steg
   * vars speglade steg inte kunde läggas in (vänsterhanden har ett eget steg samtidigt).
   */
  function tvahandAnalys(r) {
    const steg = r && Array.isArray(r.steg) ? r.steg : null;
    if (!steg || !steg.some((s) => s && s.tvahand != null)) return { recept: r, krockar: [] };
    const nyaSteg = [], speglade = [], krockar = [];
    let t = 0;
    steg.forEach((s, i) => {
      if (s && s.typ === 'för' && TVAHAND.includes(s.tvahand)) {
        let tt = t;
        for (const d of tvahandDelar(s)) { nyaSteg.push(d); speglade.push({ i, t: tt, steg: Object.assign({}, d) }); tt += d.tid; }
      } else nyaSteg.push(s);
      t += stegTid(s);
    });
    const ut = Object.assign({}, r, { steg: nyaSteg });
    // Vilken lista vänsterhanden läser: stegV (hander 'båda') eller V.steg (V).
    // hander 'båda' utan stegV speglar redan hela steg, så där behövs ingen egen lista.
    let lista = null, satt = null;
    if (r.hander === 'båda' && Array.isArray(r.stegV)) { lista = r.stegV; satt = (l) => { ut.stegV = l; }; }
    else if (r.hander !== 'båda' && r.V && typeof r.V === 'object') {
      lista = Array.isArray(r.V.steg) ? r.V.steg : [];
      satt = (l) => { ut.V = Object.assign({}, r.V, { steg: l }); };
    }
    if (lista) {
      for (const sp of speglade) {
        const ny = laggInVid(lista, sp.t, sp.steg);
        if (ny) lista = ny; else if (!krockar.includes(sp.i)) krockar.push(sp.i);
      }
      satt(lista);
    }
    return { recept: ut, krockar };
  }
  /** B35: receptet med tvåhandsstegen utbyggda (se tvahandAnalys). */
  function expanderaTvahand(r) { return tvahandAnalys(r).recept; }

  // B15: receptets tempo. faktor skalar slagets tider, paus (s) läggs först i slaget,
  // stopp är easingen in i sista nyckeln ('in' = full fart in i stoppet) och hall skalar hållningen.
  const TEMPO = {
    lugn: { faktor: 1.3, paus: 0, stopp: null, hall: 1 },
    snabb: { faktor: 0.75, paus: 0, stopp: null, hall: 1 },
    betonad: { faktor: 1, paus: 0.08, stopp: 'in', hall: 1.5 },
  };

  /** Kompilera ett recept till en tidslinje för båda händerna. */
  function kompilera(r) {
    const kansla = r && r.kansla;
    r = expanderaTvahand(medKansla(medAnsikte(r)));
    const styrka = r.bekvam == null ? 0.62 : r.bekvam;
    let vanR = null;
    if (r.hander === 'båda') vanR = Object.assign({}, r, { steg: r.stegV || r.steg, start: r.startV || r.start });
    else if (r.V) vanR = r.V;

    // Den stilla handen byggs först, så att den rörliga kan ta kontakt med den.
    let vanNycklar = null, andra = null;
    // B9: armlägen räknas på den andra armen. Vänsterhanden siktar på högerarmen i vila;
    // högerhanden på vänsterarmens pose vid nyckelns tid (vila om vänsterhanden saknas).
    const iVila = (sida) => { const v = vilaPose(sida); return Object.assign({}, v, bekvam(v, sida, 0)); };
    let passiv = (namn) => armLage(namn, iVila(-1), -1);
    if (vanR) {
      vanNycklar = byggHand(vanR, -1, null, (namn) => armLage(namn, iVila(1), 1));
      const vStyrka = vanR.bekvam == null ? styrka : vanR.bekvam;
      const v0 = Object.assign({}, vanNycklar[0], bekvam(vanNycklar[0], -1, vStyrka));
      if (r.hander === 'båda' && Array.isArray(r.stegV) && !r.vaxelvis) {
        // B10: vänsterhanden har egna steg (stegV) och rör sig. Kontakt mot 'andra' räknas mot
        // vänsterhandens pose vid högernyckelns tid, på samma sätt som spar() lägger ut den.
        const vSpar = vanNycklar.map((k, i) => {
          const b = bekvam(k, -1, vStyrka);
          return { t: k.t, W: b.W, d: b.d, n: b.n, form: k.form, phi: b.phi, mjuk: i === 0 ? 'io' : k.mjuk || 'io' };
        });
        andra = (del, tid) => { const p = poseVid(vSpar, tid || 0); return handGeom(p.W, p.d, p.n, -1, p.form).delar[del]; };
        andra.pose = (tid) => poseVid(vSpar, tid || 0);     // B33: vänsterhandens riktning för relation
        passiv = (namn, tid) => armLage(namn, poseVid(vSpar, tid || 0), -1);
      } else {
        andra = (del) => handGeom(v0.W, v0.d, v0.n, -1, v0.form).delar[del];
        andra.pose = () => v0;
        passiv = (namn) => armLage(namn, v0, -1);
      }
    }
    let hogNycklar = byggHand(r, 1, andra, passiv);

    if (r.hander === 'båda' && r.vaxelvis) {          // vänsterhanden i motfas
      const h0 = hogNycklar[0], v0 = vanNycklar[0];
      vanNycklar = hogNycklar.map((k) => {
        const f = V.sub(k.W, h0.W);
        return Object.assign(kopia(v0), { t: k.t, mjuk: k.mjuk, W: V.add(v0.W, [f[0], -f[1], -f[2]]) });
      });
    }
    // B15: tempo skalar slagets tid (lugn, snabb) eller betonar det (paus, hårt stopp, längre hållning).
    let hallTid = TID.hall;
    if (r.tempo != null) {
      if (!Object.prototype.hasOwnProperty.call(TEMPO, r.tempo)) throw new Error('Okänt tempo: ' + r.tempo);
      const tp = TEMPO[r.tempo];
      const omTempo = (n) => {
        if (!n) return n;
        let ut = n.map((k) => Object.assign({}, k, { t: k.t * tp.faktor }));
        if (tp.paus) ut = [ut[0], Object.assign({}, ut[0], { t: tp.paus, mjuk: 'io' })].concat(ut.slice(1).map((k) => Object.assign(k, { t: k.t + tp.paus })));
        if (tp.stopp && ut.length > 2) ut[ut.length - 1].mjuk = tp.stopp;
        return ut;
      };
      hogNycklar = omTempo(hogNycklar);
      vanNycklar = omTempo(vanNycklar);
      hallTid = TID.hall * tp.hall;
    }
    const sistaT = (n) => (n && n.length ? n[n.length - 1].t : 0);
    const slag = Math.max(sistaT(hogNycklar), sistaT(vanNycklar));
    const t0 = TID.paus + TID.fore;
    const total = t0 + slag + hallTid + TID.efter + TID.paus;

    // C2: handmål i ansiktet följer huvudspåret. Utan huvudspår rörs ingenting.
    const huvudSpar = r.huvud ? byggHuvud(r, t0, slag) : null;
    const spar = (nycklar, sida, st) => {
      const ut = [];
      const med = (p, t, mjuk, k) => {
        const b = bekvam(p, sida, k);
        const W = huvudSpar && p.ans ? foljHuvud(b.W, huvudVid(huvudSpar, t)) : b.W;
        ut.push({ t, W, d: b.d, n: b.n, form: p.form, phi: b.phi, mjuk: mjuk || 'io' });
      };
      const vila = vilaPose(sida);
      med(vila, 0, 'io', 0); med(vila, TID.paus, 'io', 0);
      if (nycklar) {
        nycklar.forEach((k, i) => med(k, t0 + k.t, i === 0 ? 'io' : k.mjuk, st));
        med(nycklar[nycklar.length - 1], t0 + slag + hallTid, 'io', st);
        med(vila, t0 + slag + hallTid + TID.efter, 'io', 0);
      }
      med(vila, total, 'io', 0);
      return ut;
    };
    // C5: med kroppsspår får handspåren det och sin sida, så att poseVid kan flytta axeln.
    const kroppSpar = byggKropp(r, t0, slag);
    const H = spar(hogNycklar, 1, styrka), Vs = spar(vanNycklar, -1, vanR && vanR.bekvam != null ? vanR.bekvam : styrka);
    if (r.kropp) { H.kropp = kroppSpar; H.sida = 1; Vs.kropp = kroppSpar; Vs.sida = -1; }
    const tl = {
      ord: r.ord, total, slagStart: t0, slagSlut: t0 + slag,
      H, V: Vs,
      mun: byggMun(r, t0, slag),
      bryn: byggBryn(r, t0, slag),
      huvud: huvudSpar || byggHuvud(r, t0, slag),
      blick: byggBlick(r, t0, slag),
    };
    // Kroppsspåret finns bara när receptet har kropp, så att recept utan kropp ger samma
    // tidslinje som före C5 (snapshoten och nyckelfixturerna). kroppVid ger neutralt utan spår.
    if (r.kropp) tl.kropp = kroppSpar;
    // C9: känslans vilonivå för ögonlocken (bara när den inte är 0, så att övriga tidslinjer är oförändrade).
    if (kansla !== undefined && KANSLA[kansla].ogon) tl.ogon = KANSLA[kansla].ogon;
    return tl;
  }

  const MJUK = {
    lin: (x) => x,
    io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    in: (x) => x * x,
    ut: (x) => 1 - (1 - x) * (1 - x),
  };
  /**
   * Handens pose vid tiden t. C5: har spåret ett kroppsspår (spar.kropp) får posen
   * även S, axelpunkten flyttad efter kroppens luta, vrid och axelryck.
   */
  function poseVid(spar, t) {
    const p = poseUtanKropp(spar, t);
    if (!spar.kropp) return p;
    return Object.assign({}, p, { S: kroppAxel(spar.sida || 1, kroppVid(spar.kropp, t)) });
  }
  function poseUtanKropp(spar, t) {
    if (t <= spar[0].t) return spar[0];
    for (let i = 1; i < spar.length; i++) {
      const b = spar[i];
      if (t <= b.t) {
        const a = spar[i - 1], span = b.t - a.t;
        if (span < 1e-6) return b;
        const k = (MJUK[b.mjuk] || MJUK.io)((t - a.t) / span);
        const d = slerp(a.d, b.d, k);
        return { W: V.lerp(a.W, b.W, k), d, n: ortho(d, slerp(a.n, b.n, k))[1], form: blandaForm(a.form, b.form, k), phi: lerpN(a.phi, b.phi, k) };
      }
    }
    return spar[spar.length - 1];
  }
  /**
   * B13: kompilera flera recept till en tidslinje där tecknen glider ihop. Händerna går direkt
   * från ett tecknens sista pose till nästa tecknens första under val.overgang sekunder
   * (standard 0,2, begränsat till 0,15–0,25). Vila finns bara i början och slutet.
   * Ett enda recept ger samma tidslinje som kompilera(r).
   */
  function kedja(recept, val) {
    const tl = kedjaUtanPlats(recept, val);
    const platser = val && val.platser;
    if (!platser) return tl;
    // D2: val.platser[i] = riktning för tecken i. Högerhandens slag flyttas så att hållet
    // hamnar i platsens punkt och fingrarna pekar ut mot den.
    const H = tl.H.map((n) => Object.assign({}, n));
    if (tl.H.kropp) { H.kropp = tl.H.kropp; H.sida = tl.H.sida; }
    tl.delar.forEach((del, i) => {
      const r = platser[i];
      if (!Array.isArray(r)) return;
      const mal = platsPunkt(r);
      const a = del.slagStart, b = del.slagSlut + TID.hall;
      const slut = poseUtanKropp(tl.H, del.slagSlut);
      const flytt = V.sub(mal, slut.W);
      const d = V.norm(V.sub(mal, LAGE.bröst));
      for (const n of H) {
        if (n.t < a - 1e-6 || n.t > b + 1e-6) continue;
        n.W = V.add(n.W, flytt);
        n.d = d;
        n.n = ortho(d, n.n)[1];
      }
      del.platsPunkt = mal;
    });
    return Object.assign({}, tl, { H });
  }
  function kedjaUtanPlats(recept, val) {
    let lista = (Array.isArray(recept) ? recept : [recept]).filter(Boolean);
    if (!lista.length) throw new Error('kedja: inga recept');
    // C9: val.kansla ger hela meningen en känsla. Tecken med egen kansla behåller sin.
    if (val && val.kansla !== undefined) lista = lista.map((r) => (r.kansla === undefined ? Object.assign({}, r, { kansla: val.kansla }) : r));
    const ov = Math.min(0.25, Math.max(0.15, val && typeof val.overgang === 'number' ? val.overgang : 0.2));
    const delarK = lista.map(kompilera);
    if (delarK.length === 1) return Object.assign({}, delarK[0], { delar: [{ ord: delarK[0].ord, start: 0, slagStart: delarK[0].slagStart, slagSlut: delarK[0].slagSlut }] });
    const ut = { H: [], V: [], mun: [], bryn: [], huvud: [], blick: [], kropp: [] }, delar = [];
    const sist = delarK.length - 1;
    let slut = 0;
    delarK.forEach((k, i) => {
      const a = i === 0 ? 0 : k.slagStart;
      const b = i === sist ? k.total : k.slagSlut + TID.hall;
      const forskj = i === 0 ? 0 : slut + ov - a;
      for (const hand of ['H', 'V']) {
        const spar = k[hand];
        const kant = (t, mjuk) => Object.assign({}, poseUtanKropp(spar, t), { t: t + forskj, mjuk });
        ut[hand].push(kant(a, 'io'));
        for (const n of spar) if (n.t > a + 1e-6 && n.t < b - 1e-6) ut[hand].push(Object.assign({}, n, { t: n.t + forskj }));
        ut[hand].push(kant(b, 'io'));
      }
      for (const falt of ['mun', 'bryn', 'huvud', 'blick', 'kropp']) {
        const spar = k[falt];
        if (!spar || !spar.length) continue;
        let fore = spar[0];
        for (const n of spar) if (n.t <= a) fore = n;
        ut[falt].push({ t: a + forskj, p: fore.p });
        for (const n of spar) if (n.t > a + 1e-6 && n.t <= b) ut[falt].push(Object.assign({}, n, { t: n.t + forskj }));
      }
      delar.push({ ord: k.ord, start: a + forskj, slagStart: k.slagStart + forskj, slagSlut: k.slagSlut + forskj });
      slut = b + forskj;
    });
    const medKropp = lista.some((r) => r.kropp);
    if (medKropp) { ut.H.kropp = ut.kropp; ut.H.sida = 1; ut.V.kropp = ut.kropp; ut.V.sida = -1; }
    // C9: ögonlockens vilonivå gäller meningen bara när alla tecken har samma.
    const ogon = delarK[0].ogon;
    const sammaOgon = ogon !== undefined && delarK.every((k) => k.ogon === ogon);
    return {
      ...(medKropp ? { kropp: ut.kropp } : {}),
      ...(sammaOgon ? { ogon } : {}),
      ord: delarK.map((k) => k.ord).join(' '), total: slut,
      slagStart: delar[0].slagStart, slagSlut: delar[sist].slagSlut, overgang: ov, delar,
      H: ut.H, V: ut.V, mun: ut.mun, bryn: ut.bryn, huvud: ut.huvud, blick: ut.blick,
    };
  }
  /** Spegelvänd pose (för vänsterhänt visning). */
  function speglaPose(p) {
    const ut = { W: spegla(p.W), d: spegla(p.d), n: spegla(p.n), form: p.form, phi: p.phi };
    if (p.S) ut.S = spegla(p.S);
    return ut;
  }

  // B20: lägen som ett steg kan ta kontakt mot (alla LAGE-nycklar plus den andra handen).
  const kontaktNycklar = Object.freeze(Object.keys(LAGE).concat('andra'));
  root.Tecken = { ARMLAGEN, armLage, fingerSving, FINGERARTER, kontaktNycklar, kompilera, TEMPO: Object.keys(TEMPO), kedja, platsPunkt, PLATS_RADIE, expanderaTvahand, tvahandAnalys, TVAHAND, sattFigur, poseVid, speglaPose, munVid, munform, brynVid, BRYNLAGE, blinkVid, BLINK, huvudVid, frasHuvud, HUVUDLAGE, foljHuvud, kroppVid, KROPPLAGE, kroppAxel, blickVid, BLICKLAGE, ANSIKTE, KANSLA, handGeom, handform, armbage, HANDFORM, MUNFORM, HAND, LAGE, FIG, V, ortho, hall };
})(typeof window !== 'undefined' ? window : globalThis);
