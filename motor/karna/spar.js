/* Spåren vid sidan av händerna: mun, bryn, huvud, blick, blinkningar och överkropp.
 *
 * Ett spår är en lista nycklar [{ t, p }] där p är ett läge ur en av tabellerna nedan.
 * Mellan två nycklar glider läget mjukt. Lägena i tabellerna är egna utkast och inte granskade.
 * Huvudspåret kan dessutom ha svängningar (nick, skaka) i spar.svang = [{ rorelse, a, b }].
 */
import { V, lerpN, MJUK } from './matte.js';
import { GRUNDFIGUR, foljHuvud } from './figur.js';

/** Läget i spåret vid tiden t. ut(p) gör om ett läge ur tabellen till det som lämnas ut. */
function vidTid(spar, t, ut) {
  if (t <= spar[0].t) return ut(spar[0].p);
  for (let i = 1; i < spar.length; i++) {
    const b = spar[i];
    if (t <= b.t) {
      const a = spar[i - 1], span = b.t - a.t;
      if (span < 1e-6 || a.p === b.p) return ut(b.p);
      const k = MJUK.io((t - a.t) / span), pa = ut(a.p), pb = ut(b.p), mellan = {};
      for (const n in pa) mellan[n] = lerpN(pa[n], pb[n], k);
      return mellan;
    }
  }
  return ut(spar[spar.length - 1].p);
}

/**
 * Ett spår ur ett receptfält av formen ['lyft'] eller { forlopp: ['lyft', 'ihop'] }.
 * Lägena delar slaget lika och tonas in och ut på 0,12 s, med neutralt läge före och efter.
 * vidLage(p, a, b) anropas för varje läge med dess tid i slaget.
 */
function forloppsspar(falt, tabell, neutral, vad, t0, slag, vidLage) {
  const spar = [{ t: 0, p: neutral }];
  if (!falt) return spar;
  const forlopp = Array.isArray(falt) ? falt : falt.forlopp;
  if (!Array.isArray(forlopp) || !forlopp.length) return spar;
  const rampa = 0.12, d = Math.max(0.05, slag) / forlopp.length, byte = Math.min(0.2, 0.6 * d);
  let t = t0;
  spar.push({ t: Math.max(0.01, t - rampa), p: neutral });
  forlopp.forEach((namn, i) => {
    const p = tabell[namn];
    if (!p) throw new Error('Okänt ' + vad + ': ' + namn);
    spar.push({ t: i === 0 ? t : t + byte, p });
    spar.push({ t: Math.max(t + (i === 0 ? 0.02 : byte + 0.02), t + d), p });
    if (vidLage) vidLage(p, t, t + d);
    t += d;
  });
  spar.push({ t: t + rampa, p: neutral });
  return spar;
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
export const MUNFORM = {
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
  // Munformer i teckenspråket som inte kommer från svenska ord. ki under 0 är insugna kinder.
  spända: { b: 0.98, o: 0, k: 0.5, le: 0.4, ta: 0, tu: 0, fv: 0, lt: 0.7, ki: 0, up: 0.2 },          // spända, utdragna läppar
  spetsade: { b: 0.4, o: 0.04, k: 1, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.8, ki: 0, up: 0.5 },          // läpparna spetsade framåt
  sammanpressade: { b: 0.76, o: 0, k: 0.6, le: -0.3, ta: 0, tu: 0, fv: 0, lt: 0.5, ki: 0, up: 0.2 }, // läpparna hårt ihop, smala
  tungspets: { b: 0.78, o: 0.14, k: 0.7, le: 0, ta: 0.5, tu: 1.15, fv: 0, lt: 1, ki: 0, up: 0.35 },  // tungspetsen mellan tänderna
  luftpust: { b: 0.5, o: 0.12, k: 0.9, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.6, ki: 0.5, up: 0.45 },    // kort pust genom smal öppning
  insugna: { b: 0.6, o: 0, k: 0.6, le: 0, ta: 0, tu: 0, fv: 0, lt: 1.2, ki: -1, up: 0.2 },          // insugna kinder
};
/** 'öppen' eller { form: 'utdragen', styrka: 0.7 }: styrka under 1 ger en svagare form. */
export function munform(x) {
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
export function byggMun(r, t0, slag) {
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
/** Munformen vid tiden t. */
export function munVid(spar, t) {
  return vidTid(spar, t, (p) => p);
}

// ------------------------------------------------------------------ brynen
/*
 * Ögonbrynens lägen. l är lyft (-1 sänkt .. 1 lyft), i är hur mycket brynen
 * dras ihop mot mitten (0..1). Lägena är egna utkast och inte granskade.
 */
export const BRYNLAGE = {
  neutral: { l: 0, i: 0 },
  lyft: { l: 1, i: 0 },
  sank: { l: -1, i: 0 },
  ihop: { l: 0, i: 1 },
  'lyft+ihop': { l: 0.7, i: 0.8 },
  'sank+ihop': { l: -0.8, i: 1 },
};
/** Brynspår ur receptets fält bryn. */
export function byggBryn(r, t0, slag) {
  return forloppsspar(r.bryn, BRYNLAGE, BRYNLAGE.neutral, 'brynläge', t0, slag);
}
/** Brynens läge vid tiden t: { lyft: -1..1, ihop: 0..1 }. Utan spår neutralt. */
export function brynVid(spar, t) {
  const ut = (p) => ({ lyft: p.l, ihop: p.i });
  return spar && spar.length ? vidTid(spar, t, ut) : ut(BRYNLAGE.neutral);
}

// ------------------------------------------------------------------ blinkningar
/*
 * Ögonlocken. Naturliga blinkningar med 3–5 s mellanrum ur en fast följd (inte
 * slump, så att bilderna blir stabila) och alltid en blinkning vid frasens slut.
 */
export const BLINK = { tid: 0.15, forsta: 1.7, mellan: [3.6, 4.4, 3.1, 4.8, 3.9, 4.2, 3.4] };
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
export function blinkVid(tidslinje, t) {
  if (!Number.isFinite(t) || t < 0) return 0;
  const total = typeof tidslinje === 'number' ? tidslinje : tidslinje && tidslinje.total;
  const { slut, naturlig } = blinkTider(total);
  const form = (a) => (a === null || t < a || t > a + BLINK.tid) ? 0 : Math.sin(Math.PI * (t - a) / BLINK.tid);
  // Tidslinjens ogon (t.ex. känslan trött) är ögonlockens vilonivå.
  const bas = tidslinje && typeof tidslinje === 'object' && Number.isFinite(tidslinje.ogon) ? tidslinje.ogon : 0;
  let v = Math.max(bas, form(slut));
  const n = naturlig(t);
  // naturliga blinkningar som krockar med slutblinkningen hoppas över
  if (n !== null && (slut === null || Math.abs(n - slut) > 0.5)) v = Math.max(v, form(n));
  return Math.min(1, Math.max(0, v));
}

// ------------------------------------------------------------------ huvudet
/*
 * Huvudets lägen och rörelser. nick (x, + nedåt), vrid (y), luta (z) i radianer
 * och fram (z) i meter. nick och skaka är upprepade rörelser (svängning) kring
 * neutralt läge. Lägena är egna utkast och inte granskade.
 */
export const HUVUDLAGE = {
  neutral: { nick: 0, vrid: 0, luta: 0, fram: 0 },
  nick: { nick: 0, vrid: 0, luta: 0, fram: 0, rorelse: 'nick' },
  skaka: { nick: 0, vrid: 0, luta: 0, fram: 0, rorelse: 'skaka' },
  'luta-vanster': { nick: 0, vrid: 0, luta: 0.22, fram: 0 },
  'luta-hoger': { nick: 0, vrid: 0, luta: -0.22, fram: 0 },
  fram: { nick: 0.06, vrid: 0, luta: 0, fram: 0.025 },
  // Huvudet fram med en lätt nick framåt, för ja/nej-frågans ansikte. Eget utkast.
  'fram-nick': { nick: 0.14, vrid: 0, luta: 0, fram: 0.025 },
  bak: { nick: -0.08, vrid: 0, luta: 0, fram: -0.015 },
};
export const HUVUD_SVANG = { nick: { amp: 0.25, perioder: 2.5 }, skaka: { amp: 0.3, perioder: 2.5 } };
/**
 * Huvudspår ur receptets fält huvud. Lägen med rörelse (nick, skaka) får en svängning
 * { rorelse, a, b } i spar.svang.
 */
export function byggHuvud(r, t0, slag) {
  const svang = [];
  const spar = forloppsspar(r.huvud, HUVUDLAGE, HUVUDLAGE.neutral, 'huvudläge', t0, slag,
    (p, a, b) => { if (p.rorelse) svang.push({ rorelse: p.rorelse, a, b }); });
  if (spar.length > 1) spar.svang = svang;
  return spar;
}
/** Huvudets läge vid tiden t: { nick, vrid, luta, fram }. Utan spår neutralt. */
export function huvudVid(spar, t) {
  const ut = (p) => ({ nick: p.nick, vrid: p.vrid, luta: p.luta, fram: p.fram });
  if (!spar || !spar.length) return ut(HUVUDLAGE.neutral);
  const v = vidTid(spar, t, ut);
  (spar.svang || []).forEach((s) => {
    if (t <= s.a || t >= s.b) return;
    const x = (t - s.a) / (s.b - s.a), sv = HUVUD_SVANG[s.rorelse];
    // tonas in och ut; en frasrörelse (frasHuvud) har egen perioder och tonar under s.ton sekunder
    const ton = s.ton ? Math.min(1, (t - s.a) / s.ton, (s.b - t) / s.ton) : Math.min(1, x / 0.2, (1 - x) / 0.2);
    const y = sv.amp * ton * Math.sin(2 * Math.PI * (s.perioder || sv.perioder) * x);
    if (s.rorelse === 'nick') v.nick += Math.abs(y);                // nedåtrörelser
    else v.vrid += y;
  });
  return v;
}

// ------------------------------------------------------------------ överkroppen
/*
 * Överkroppens lägen. luta (z, + åt vänster som huvudets luta) och vrid (y) i radianer
 * kring höften, axlar 0..1 är axelryck (1 = fullt uppdragna axlar). Egna utkast, ogranskade.
 */
export const KROPPLAGE = {
  neutral: { luta: 0, vrid: 0, axlar: 0 },
  'luta-vanster': { luta: 0.1, vrid: 0, axlar: 0 },
  'luta-hoger': { luta: -0.1, vrid: 0, axlar: 0 },
  'vrid-vanster': { luta: 0, vrid: 0.25, axlar: 0 },
  'vrid-hoger': { luta: 0, vrid: -0.25, axlar: 0 },
  ryck: { luta: 0, vrid: 0, axlar: 1 },
};
/** Kroppsspår ur receptets fält kropp. */
export function byggKropp(r, t0, slag) {
  return forloppsspar(r.kropp, KROPPLAGE, KROPPLAGE.neutral, 'kroppsläge', t0, slag);
}
/** Kroppens läge vid tiden t: { luta, vrid, axlar }. tl är en tidslinje (tl.kropp) eller ett spår. */
export function kroppVid(tl, t) {
  const spar = Array.isArray(tl) ? tl : tl && tl.kropp;
  const ut = (p) => ({ luta: p.luta, vrid: p.vrid, axlar: p.axlar });
  return spar && spar.length ? vidTid(spar, t, ut) : ut(KROPPLAGE.neutral);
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
export const BLICKLAGE = {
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
 * Blickmålet för ett handläge. pose = { H, V } från poseVid (valfritt huvud: huvudläge).
 * Handens W minus ögonens mitt (huvudets mitt, flyttad med huvudspåret), i huvudets
 * koordinater: x = dx / 0,25 och y = dy / 0,2, begränsade till −1..1.
 */
function handBlick(p, pose, figur) {
  if (!p.hand || !pose) return { x: p.x, y: p.y };
  const W = (s) => (pose[s] && pose[s].W ? pose[s].W : null);
  let mal;
  if (p.hand === 'bada') {
    const a = W('H'), b = W('V');
    mal = a && b ? V.lerp(a, b, 0.5) : a || b;
  } else mal = W(p.hand);
  if (!mal) return { x: p.x, y: p.y };
  const oga = pose.huvud ? foljHuvud(figur.huvud, pose.huvud, figur) : figur.huvud;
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
/** Blickspår ur receptets fält blick. */
export function byggBlick(r, t0, slag) {
  return forloppsspar(r.blick, BLICKLAGE, BLICKLAGE.betraktare, 'blickläge', t0, slag);
}
/**
 * Blicken vid tiden t: { x, y } i −1..1. Utan spår mot betraktaren (0, 0).
 * pose (valfri) = { H, V, huvud } vid samma t, för lägena som följer handen.
 */
export function blickVid(spar, t, pose, figur = GRUNDFIGUR) {
  const ut = (p) => handBlick(p, pose, figur);
  return spar && spar.length ? vidTid(spar, t, ut) : ut(BLICKLAGE.betraktare);
}

// ------------------------------------------------------------------ frågeansikten
/*
 * C7 (AI-delen): förval för frågeansikten, byggda av bryn- och huvudspåren.
 * fraga-jn: ja/nej-fråga, bryn lyft och huvudet fram med en lätt nick framåt.
 * fraga-ord: frågeordsfråga, bryn sänkta och ihopdragna, huvudet fram.
 * Egna utkast, ogranskade tills döva granskare (F1) jämfört dem med källa och tecknare.
 */
export const ANSIKTE = {
  'fraga-jn': { bryn: ['lyft'], huvud: ['fram-nick'] },
  'fraga-ord': { bryn: ['sank+ihop'], huvud: ['fram'] },
};
/** Receptet med frågeansiktets spår ifyllda där egna bryn eller huvud saknas. */
export function medAnsikte(r) {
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

// ------------------------------------------------------------------ Känslor
/*
 * Sex känsloansikten byggda av befintliga lägen: bryn ur BRYNLAGE, mun ur MUNFORM och
 * huvud ur HUVUDLAGE. ogon (0..1) är hur stängda ögonlocken är i vila och läggs på
 * blinkläget (blinkVid), så trött får halvstängda ögon. Egna utkast, ogranskade.
 */
export const KANSLA = {
  glad: { bryn: 'lyft', mun: 'utdragen', huvud: 'luta-hoger', ogon: 0 },
  ledsen: { bryn: 'lyft+ihop', mun: 'snörpt', huvud: 'fram', ogon: 0 },
  arg: { bryn: 'sank+ihop', mun: 'bilabial', huvud: 'fram', ogon: 0 },
  'förvånad': { bryn: 'lyft', mun: 'öppen', huvud: 'bak', ogon: 0 },
  'trött': { bryn: 'sank', mun: 'glipa', huvud: 'luta-vanster', ogon: 0.5 },
  'rädd': { bryn: 'lyft+ihop', mun: 'halvöppen', huvud: 'bak', ogon: 0 },
};
/** Receptet med känslans bryn, mun och huvud ifyllda där receptet saknar egna. */
export function medKansla(r) {
  if (!r || r.kansla === undefined) return r;
  if (typeof r.kansla !== 'string' || !Object.prototype.hasOwnProperty.call(KANSLA, r.kansla)) throw new Error('Okänd känsla: ' + JSON.stringify(r.kansla));
  const k = KANSLA[r.kansla], ut = Object.assign({}, r);
  if (!r.bryn) ut.bryn = [k.bryn];
  if (!r.mun) ut.mun = [k.mun];
  if (!r.huvud) ut.huvud = [k.huvud];
  return ut;
}
