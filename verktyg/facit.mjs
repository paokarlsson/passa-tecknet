// Facit för teckenmotorn och tecknen: vad figuren faktiskt gör, sparat som siffror.
//
//   npm run facit            skriver om test/fixtur/facit/*.json och säger vad som ändrades
//   npm run facit -- --kolla jämför bara (som testerna) och skriver ingenting
//
// Facit är skyddsnätet inför omskrivningar av motor/ och data/. Det låser beteendet, inte
// koden: varje tecken, provrecept och mening spelas upp och det som ritaren behöver i varje
// bildruta sparas (axel, armbåge, handled, fingertoppar, handform, mun, bryn, huvud, blick,
// blinkning och kropp). test/facit-*.test.js spelar upp allt igen och jämför med en tolerans
// på 0,1 mm, så att flyttalsbrus från omflyttad kod inte ger utslag men en ändrad rörelse gör det.
//
// Byter motorn gränssnitt under en omskrivning ändras bara adaptern här (laddaMotor, bildruta,
// spela*), inte fixturerna. Ändras en rörelse med flit: kör npm run facit och granska diffen.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
export const ROT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MAPP = path.join(ROT, 'test', 'fixtur', 'facit');
export const FILER = ['tecken', 'prov', 'meningar', 'motor', 'kontroll', 'validering', 'scen', 'data'];
export const filFor = (namn) => path.join(MAPP, namn + '.json');

// Värden sparas som heltal i enheten 0,0001 (0,1 mm, 0,0001 rad). Jämförelsen tål en enhet.
export const ENHET = 1e-4;
export const TOLERANS = 1;
const hel = (x) => Math.round(x / ENHET) || 0;

// ------------------------------------------------------------------ motorn (adaptern)
const las = (...delar) => JSON.parse(fs.readFileSync(path.join(ROT, ...delar), 'utf8'));

let MOTOR = null;
/** Laddar motorn som webbläsaren gör (modulerna sätter globaler) och läser datat. */
export function laddaMotor() {
  if (MOTOR) return MOTOR;
  for (const m of ['engine', 'signs', 'validera', 'utseende', 'kontroll', 'munbild', 'tal', 'bokstavera', 'mening']) {
    require(path.join(ROT, 'motor', m + '.js'));
  }
  const g = globalThis;
  const prov = las('test', 'fixtur', 'provrecept.json');
  delete prov._;
  MOTOR = {
    Tecken: g.Tecken, Utseende: g.TeckenUtseende, Kontroll: g.TeckenKontroll, Validering: g.ReceptValidering,
    Mening: g.Mening, Bokstavera: g.Bokstavera, Munbild: g.Munbild, Tal: g.Tal, Arv: g.TeckenArv,
    recept: las('data', 'tecken.json'),
    meningar: las('data', 'meningar.json').meningar,
    alfabet: las('data', 'handalfabet.json'),
    prov,
  };
  return MOTOR;
}

/** Tecknarens val: 'standard' är grundfiguren, annars namnet på ett förval. */
export function tecknarVal(M, namn) {
  if (namn === 'standard') return {};
  const u = M.Utseende.FORVAL.find((f) => f.namn === namn);
  if (!u) throw new Error('facit: okänd tecknare ' + namn);
  return u;
}
/** Ställer motorns figurmått efter tecknaren. Tidslinjer måste kompileras efter bytet. */
export function sattTecknare(M, namn) {
  const L = M.Utseende.los(tecknarVal(M, namn));
  M.Tecken.sattFigur(L.matt);
  return L;
}

// ------------------------------------------------------------------ en bildruta
const MUNFALT = ['b', 'o', 'k', 'le', 'ta', 'tu', 'fv', 'lt', 'ki', 'up'];
const HANDFALT = ['armbåge', 'handled', 'pektopp', 'långtopp', 'ringtopp', 'lilltopp', 'tumtopp'];
/** Namn på värdena i varje kanal, för begripliga felmeddelanden. */
export const KANALER = {
  H: [...HANDFALT.flatMap((n) => ['x', 'y', 'z'].map((a) => `${n}.${a}`)), 'handform'],
  V: [...HANDFALT.flatMap((n) => ['x', 'y', 'z'].map((a) => `${n}.${a}`)), 'handform'],
  axlar: ['höger.x', 'höger.y', 'höger.z', 'vänster.x', 'vänster.y', 'vänster.z'],
  mun: MUNFALT,
  bryn: ['lyft', 'ihop'],
  huvud: ['nick', 'vrid', 'luta', 'fram'],
  blick: ['x', 'y'],
  blink: ['stängt'],
  kropp: ['luta', 'vrid', 'axlar'],
};
// Kanaler som utelämnas ur fixturen när alla rutor är noll (de flesta tecken saknar spåren).
const NOLLKANALER = ['bryn', 'huvud', 'blick', 'kropp'];

/** Handformen som ett tal: viktad summa av de tjugo vinklarna (grader / 100). */
function formTal(form) {
  let s = 0, i = 0;
  for (const f of form.f) for (const v of f) s += v * (1 + 0.1 * i++);
  for (const v of form.t) s += v * (1 + 0.1 * i++);
  return s / 100;
}

/**
 * Allt ritaren behöver vid tiden t, som render3d.visa räknar fram det: poserna ur poseVid,
 * armbågen ur armbage, handens leder ur handGeom och ansiktets spår. val.spegel ger
 * vänsterhänt visning. Returnerar { kanal: [tal …] } i meter och radianer.
 */
export function bildruta(M, tl, t, val = {}) {
  const T = M.Tecken;
  let H = T.poseVid(tl.H, t), V = T.poseVid(tl.V, t);
  let huvud = tl.huvud ? T.huvudVid(tl.huvud, t) : { nick: 0, vrid: 0, luta: 0, fram: 0 };
  const blickPose = { H, V };
  if (tl.huvud) blickPose.huvud = huvud;
  const blick = tl.blick ? T.blickVid(tl.blick, t, blickPose) : { x: 0, y: 0 };
  let kropp = tl.kropp ? T.kroppVid(tl, t) : null;
  if (val.spegel) {
    const h2 = T.speglaPose(V); V = T.speglaPose(H); H = h2;
    huvud = Object.assign({}, huvud, { vrid: -huvud.vrid, luta: -huvud.luta });
    if (kropp) kropp = Object.assign({}, kropp, { vrid: -kropp.vrid, luta: -kropp.luta });
  }
  // Axelpunkterna som poseVid ger dem (S finns bara när tidslinjen har ett kroppsspår).
  const axlar = [...(H.S || T.FIG.axel.H), ...(V.S || T.FIG.axel.V)];
  const hand = (pose, sida) => {
    const S = kropp ? T.kroppAxel(sida, kropp) : T.FIG.axel[sida > 0 ? 'H' : 'V'];
    const { E, W } = T.armbage(S, pose.W, sida, pose.phi);
    const g = T.handGeom(W, pose.d, pose.n, sida, pose.form);
    return [...E, ...W, ...g.fingrar.flatMap((f) => f.pts[3]), ...g.tumme.pts[3], formTal(pose.form)];
  };
  const mun = tl.mun ? T.munVid(tl.mun, t) : T.MUNFORM.vila;
  const bryn = tl.bryn ? T.brynVid(tl.bryn, t) : { lyft: 0, ihop: 0 };
  const kl = kropp || { luta: 0, vrid: 0, axlar: 0 };
  return {
    H: hand(H, 1), V: hand(V, -1), axlar,
    mun: MUNFALT.map((k) => mun[k]),
    bryn: [bryn.lyft, bryn.ihop],
    huvud: [huvud.nick, huvud.vrid, huvud.luta, huvud.fram],
    blick: [blick.x * (val.spegel ? -1 : 1), blick.y],
    blink: [T.blinkVid(tl, t)],
    kropp: [kl.luta, kl.vrid, kl.axlar],
  };
}

/** Provtiderna: n rutor jämnt över tidslinjen, förskjutna så att ingen hamnar exakt på en nyckel. */
export const provtider = (total, n) => Array.from({ length: n }, (_, i) => (total * (i + 0.37)) / n);

/** Spelar upp en tidslinje i n rutor. Ger { tid, kanaler: { namn: [ruta][värde] } } i flyttal. */
export function spela(M, tl, n, val = {}) {
  const tid = [tl.total, tl.slagStart, tl.slagSlut];
  for (const d of (tl.delar && tl.delar.length > 1 ? tl.delar : [])) tid.push(d.start, d.slagStart, d.slagSlut);
  const kanaler = {};
  for (const k of Object.keys(KANALER)) kanaler[k] = [];
  for (const t of provtider(tl.total, n)) {
    const b = bildruta(M, tl, t, val);
    for (const k of Object.keys(KANALER)) kanaler[k].push(b[k]);
  }
  return { tid, kanaler };
}

// ------------------------------------------------------------------ fallen
// FNV-1a över id: ger varje tecken en fast tecknare som inte flyttas när nya tecken läggs till.
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
const RUTOR = { tecken: 12, andra: 6, prov: 14, provAndra: 6 };
const PROVTECKNARE = ['Tage', 'Jonas'];                       // ett barn och en vuxen med rund kropp
const SPEGLADE = ['tva-stilla', 'tva-stegv', 'huvud-forlopp', 'kropp', 'blick-hand'];

/** Alla tecken i data/tecken.json: grundfiguren och en förvald tecknare per tecken. */
export function fallTecken(M) {
  const F = M.Utseende.FORVAL, ut = [];
  for (const id of Object.keys(M.recept).sort()) {
    ut.push({ nyckel: `${id}@standard`, tecknare: 'standard', n: RUTOR.tecken, bygg: () => M.Tecken.kompilera(M.recept[id]) });
    const namn = F[hash(id) % F.length].namn;
    ut.push({ nyckel: `${id}@${namn}`, tecknare: namn, n: RUTOR.andra, bygg: () => M.Tecken.kompilera(M.recept[id]) });
  }
  return ut;
}

// Kedjor, frashuvud och bokstavering byggda av provrecepten, så att de inte beror på datat.
const KEDJOR = {
  'kedja:två': { recept: ['for-rak', 'cirkel'] },
  'kedja:övergång': { recept: ['kontakt-ansikte', 'tva-bada', 'sla'], val: { overgang: 0.25 } },
  'kedja:kort-övergång': { recept: ['form', 'vrid'], val: { overgang: 0.05 } },
  'kedja:känsla': { recept: ['for-rak', 'kansla-arg', 'hall'], val: { kansla: 'trött' } },
  'kedja:spår': { recept: ['bryn', 'huvud-skaka', 'kropp', 'blick-hand', 'mun'] },
  'kedja:platser': { recept: ['for-rak', 'hall', 'for-rak'], val: { platser: { 0: [Math.SQRT1_2, 0, Math.SQRT1_2], 2: [-1, 0, 0] } } },
};
const BOKSTAVERADE = {
  'bokstavera:ABCDEFGH': {}, 'bokstavera:IJKLMNOP': {}, 'bokstavera:QRSTUVWXYZ': {}, 'bokstavera:ÅÄÖ': {},
  'bokstavera:ALLA': {}, 'bokstavera:JAZZ': { tid: 0.35 },
};

/** Provrecepten (varje stegtyp och receptfält), speglade varianter, kedjor och bokstavering. */
export function fallProv(M) {
  const T = M.Tecken, ut = [];
  for (const id of Object.keys(M.prov)) {
    const bygg = () => T.kompilera(M.prov[id]);
    ut.push({ nyckel: `${id}@standard`, tecknare: 'standard', n: RUTOR.prov, bygg });
    for (const namn of PROVTECKNARE) ut.push({ nyckel: `${id}@${namn}`, tecknare: namn, n: RUTOR.provAndra, bygg });
    if (SPEGLADE.includes(id)) ut.push({ nyckel: `${id}@standard#spegel`, tecknare: 'standard', n: RUTOR.provAndra, val: { spegel: true }, bygg });
  }
  for (const [nyckel, k] of Object.entries(KEDJOR)) {
    ut.push({ nyckel: `${nyckel}@standard`, tecknare: 'standard', n: 6 + 5 * k.recept.length, bygg: () => T.kedja(k.recept.map((id) => M.prov[id]), k.val) });
  }
  for (const [nyckel, val] of Object.entries(BOKSTAVERADE)) {
    const ord = nyckel.split(':')[1];
    ut.push({ nyckel: `${nyckel}@standard`, tecknare: 'standard', n: 4 + 3 * ord.length, bygg: () => M.Bokstavera.bokstavera(ord, M.alfabet, val) });
  }
  // C8: huvudspår över en fras. Bara huvudkanalen är intressant, resten är första tecknets.
  ut.push({ nyckel: 'fras:skaka@standard', tecknare: 'standard', n: 24, bygg: () => {
    const lista = ['for-rak', 'huvud-forlopp', 'huvud-nick'].map((id) => M.prov[id]);
    const huvud = T.frasHuvud(lista, 'skaka');
    return Object.assign({}, T.kompilera(lista[0]), { huvud, total: huvud.total });
  } });
  return ut;
}

/** Alla meningar i data/meningar.json genom Mening.tidslinje. */
export function fallMeningar(M) {
  return M.meningar.map((m) => ({
    nyckel: `${m.id}@standard`, tecknare: 'standard', n: Math.min(30, 6 + 4 * m.tecken.length),
    bygg: () => M.Mening.tidslinje(m, { recept: M.recept, alfabet: M.alfabet }),
  }));
}

export const FALL = { tecken: fallTecken, prov: fallProv, meningar: fallMeningar };

/** Spelar ett fall med rätt tecknare. Ger { tecknare, n, tid, kanaler } i flyttal. */
export function spelaFall(M, fall) {
  sattTecknare(M, fall.tecknare);
  const s = spela(M, fall.bygg(), fall.n, fall.val);
  return { tecknare: fall.tecknare, n: fall.n, tid: s.tid, kanaler: s.kanaler };
}

// ------------------------------------------------------------------ fixturformatet
/** Packar ett spelat fall: heltal, en ruta som är lik den förra blir 0, nollkanaler utelämnas. */
export function packa(spelat) {
  const ut = { tecknare: spelat.tecknare, n: spelat.n, tid: spelat.tid.map(hel) };
  for (const [k, rutor] of Object.entries(spelat.kanaler)) {
    const h = rutor.map((r) => r.map(hel));
    if (NOLLKANALER.includes(k) && h.every((r) => r.every((x) => x === 0))) continue;
    ut[k] = h.map((r, i) => (i > 0 && r.every((x, j) => x === h[i - 1][j]) ? 0 : r));
  }
  return ut;
}
/** Packar upp ett fall ur fixturen till { tid, kanaler } i heltal. */
export function packaUpp(f) {
  const kanaler = {};
  for (const k of Object.keys(KANALER)) {
    if (!f[k]) { kanaler[k] = Array.from({ length: f.n }, () => KANALER[k].map(() => 0)); continue; }
    let forra = null;
    kanaler[k] = f[k].map((r) => (forra = r === 0 ? forra : r));
  }
  return { tid: f.tid, kanaler };
}

/**
 * Jämför ett spelat fall (flyttal) med fixturens (heltal). Ger avvikelserna, störst först:
 * [{ var, facit, fick, skillnad }] där skillnad är i enheter om 0,1 mm.
 */
export function jamforFall(facit, spelat) {
  const fel = [];
  if (facit.n !== spelat.n) return [{ var: 'antal rutor', facit: facit.n, fick: spelat.n, skillnad: Infinity }];
  const f = packaUpp(facit);
  const TID = ['total', 'slagStart', 'slagSlut'];
  if (f.tid.length !== spelat.tid.length) fel.push({ var: 'antal tider', facit: f.tid.length, fick: spelat.tid.length, skillnad: Infinity });
  else f.tid.forEach((v, i) => {
    const d = Math.abs(spelat.tid[i] / ENHET - v);
    if (!(d <= TOLERANS)) fel.push({ var: `tid ${TID[i] || 'del ' + Math.floor((i - 3) / 3) + ' ' + ['start', 'slagStart', 'slagSlut'][(i - 3) % 3]}`, facit: v * ENHET, fick: spelat.tid[i], skillnad: d });
  });
  const tider = provtider(spelat.tid[0], spelat.n);
  for (const k of Object.keys(KANALER)) {
    for (let r = 0; r < facit.n; r++) {
      const a = f.kanaler[k][r], b = spelat.kanaler[k][r];
      for (let j = 0; j < a.length; j++) {
        const d = Math.abs(b[j] / ENHET - a[j]);
        if (!(d <= TOLERANS)) fel.push({ var: `${k}.${KANALER[k][j]} vid ${tider[r].toFixed(2)} s`, facit: a[j] * ENHET, fick: b[j], skillnad: d });
      }
    }
  }
  return fel.sort((x, y) => y.skillnad - x.skillnad);
}

/** Jämför en hel fixtur med motorn. Ger { saknas, extra, avvikelser: [{ nyckel, fel }] }. */
export function jamforFallen(M, facit, fall) {
  const nycklar = new Set(fall.map((f) => f.nyckel));
  const saknas = fall.filter((f) => !facit[f.nyckel]).map((f) => f.nyckel);
  const extra = Object.keys(facit).filter((k) => k !== '_' && !nycklar.has(k));
  const avvikelser = [];
  for (const f of fall) {
    if (!facit[f.nyckel]) continue;
    let fel;
    try { fel = jamforFall(facit[f.nyckel], spelaFall(M, f)); }
    catch (e) { fel = [{ var: 'kastade ett fel', facit: 'en tidslinje', fick: e.message, skillnad: Infinity }]; }
    if (fel.length) avvikelser.push({ nyckel: f.nyckel, fel });
  }
  return { saknas, extra, avvikelser };
}

const tal = (x) => (typeof x === 'number' ? (Math.round(x * 1e4) / 1e4).toString() : String(x));
/** En läsbar rapport av jamforFallen, högst max fall. Tom sträng när allt stämmer. */
export function rapport(res, max = 12) {
  const rader = [];
  if (res.saknas.length) rader.push(`Saknas i facit (${res.saknas.length}): ${res.saknas.slice(0, 8).join(', ')}${res.saknas.length > 8 ? ' …' : ''}`);
  if (res.extra.length) rader.push(`Finns i facit men inte längre i datat (${res.extra.length}): ${res.extra.slice(0, 8).join(', ')}${res.extra.length > 8 ? ' …' : ''}`);
  if (res.avvikelser.length) {
    rader.push(`${res.avvikelser.length} fall avviker från facit. Störst avvikelse per fall:`);
    const sort = res.avvikelser.slice().sort((a, b) => b.fel[0].skillnad - a.fel[0].skillnad);
    for (const a of sort.slice(0, max)) {
      const f = a.fel[0];
      rader.push(`  ${a.nyckel}: ${f.var}: facit ${tal(f.facit)}, fick ${tal(f.fick)} (${a.fel.length} värden avviker)`);
    }
    if (sort.length > max) rader.push(`  … och ${sort.length - max} fall till`);
  }
  if (rader.length) rader.push('Är ändringen avsedd: kör npm run facit och granska diffen i test/fixtur/facit/.');
  return rader.join('\n');
}

// ------------------------------------------------------------------ motorns tabeller och mått
const kopia = (x) => JSON.parse(JSON.stringify(x));
// Avrundar flyttal i en fri struktur till sex decimaler, så att fixturen inte bär flyttalsbrus.
const runda = (v) => {
  if (typeof v === 'number') return Math.round(v * 1e6) / 1e6 || 0;
  if (Array.isArray(v)) return v.map(runda);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, runda(x)]));
  return v;
};
// En riktning och en handflatenormal som inte ligger längs någon axel.
const PROV_D = [0.36, 0.8, 0.48], PROV_N = [0.64, -0.6, 0.48];

/** Hela handens geometri för en handform: alla leder, riktningar, normaler, vecket och handdelarna. */
function handBild(T, form, sida) {
  const g = T.handGeom([0.01, 0.02, 0.03], PROV_D, T.ortho(PROV_D, PROV_N)[1], sida, form);
  const summa = (lista) => lista.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]);
  return {
    leder: [...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts].flat().map(hel),
    riktningar: summa([...g.fingrar.flatMap((f) => f.rikt), ...g.tumme.rikt]).map(hel),
    normaler: summa([...g.fingrar.flatMap((f) => f.nrm), ...g.tumme.nrm]).map(hel),
    veck: g.veck.map(hel),
    delar: Object.keys(g.delar).sort().flatMap((k) => g.delar[k]).map(hel),
  };
}

/** Motorns tabeller, handformernas geometri och tecknarnas mått. Heltal där tolerans behövs. */
export function byggMotor(M) {
  const { Tecken: T, Utseende: U } = M;
  sattTecknare(M, 'standard');
  const ut = {};
  // Tabellerna är motorns egna data: handformer, munformer och ansiktets lägen.
  ut.tabeller = kopia({
    HANDFORM: T.HANDFORM, MUNFORM: T.MUNFORM, BRYNLAGE: T.BRYNLAGE, HUVUDLAGE: T.HUVUDLAGE, KROPPLAGE: T.KROPPLAGE,
    BLICKLAGE: T.BLICKLAGE, ANSIKTE: T.ANSIKTE, KANSLA: T.KANSLA, HAND: T.HAND, BLINK: T.BLINK, TEMPO: T.TEMPO,
    TVAHAND: T.TVAHAND, FINGERARTER: T.FINGERARTER, ARMLAGEN: T.ARMLAGEN, PLATS_RADIE: T.PLATS_RADIE,
    kontaktNycklar: T.kontaktNycklar,
    mening: { PLATSER: M.Mening.PLATSER, PAUS: M.Mening.PAUS, SLUT: M.Mening.SLUT, RAMP: M.Mening.RAMP, MAXPAUS: M.Mening.MAXPAUS, MAXSLUT: M.Mening.MAXSLUT },
    bokstavera: { TAKT: M.Bokstavera.TAKT, STUDS: M.Bokstavera.STUDS },
    munbild: M.Munbild.MUNFORM_FOR_BOKSTAV,
    kontroll: M.Kontroll.GRANS,
    utseende: { HUD: U.HUD, HARFARG: U.HARFARG, TYG: U.TYG, VAL: U.VAL, STANDARD: U.STANDARD, FORVAL: U.FORVAL, HATT: U.HATT, ALDER: U.ALDER },
  });
  // Handens geometri för varje handform och båda händerna.
  ut['~handformer'] = {};
  for (const namn of Object.keys(T.HANDFORM)) ut['~handformer'][namn] = { H: handBild(T, T.HANDFORM[namn], 1), V: handBild(T, T.HANDFORM[namn], -1) };
  // Fingrar i rörelse: formens vinklar vid fem lägen i steget.
  ut['~fingrar'] = {};
  for (const art of T.FINGERARTER) {
    for (const takt of [2, 3]) {
      ut['~fingrar'][`${art}-${takt}`] = [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => {
        const f = T.fingerSving('spret', art, u, takt);
        return [...f.f.flat(), ...f.t].map(hel);
      });
    }
  }
  // Munformer med styrka och munbild ur ord.
  ut['~munstyrka'] = {};
  for (const namn of Object.keys(T.MUNFORM)) ut['~munstyrka'][namn] = MUNFALT.map((k) => hel(T.munform({ form: namn, styrka: 0.6 })[k]));
  ut.munbild = {};
  for (const ord of ['mamma', 'pappa', 'fika', 'sjö', 'öl', 'ja', 'schack', 'tjugotvå', 'kyckling', 'år', 'whisky', 'xylofon', 'i', 'och', 'Älg', '7', '',
    'teckenspråk', 'adoptera', 'elefant', 'universitet', 'lillasyster', 'abba', 'aaa', 'vattenfall', 'sommarlov', 'stuva', 'intervju', 'aba', 'apa']) {
    ut.munbild[ord] = M.Munbild.franOrd(ord);
  }
  // Tecknarna: valen omräknade till mått, former och färger, och motorns lägen för de måtten.
  ut.tecknare = {};
  for (const namn of ['standard', ...U.FORVAL.map((f) => f.namn)]) {
    const L = sattTecknare(M, namn);
    const lagen = {};
    for (const k of Object.keys(T.LAGE)) lagen[k] = T.LAGE[k].map(hel);
    const vila = [1, -1].flatMap((sida) => bildrutaVila(M, sida));
    ut.tecknare[namn] = {
      '~matt': Object.fromEntries(Object.entries(L.matt).map(([k, v]) => [k, hel(v)])),
      skala: L.skala, rullstol: L.rullstol, overdelNamn: L.overdelNamn, '~handkontrast': hel(L.handkontrast),
      '~kropp': Object.fromEntries(Object.entries(L.kropp).map(([k, v]) => [k, hel(v)])),
      ansikte: runda(L.ansikte), plagg: L.plagg, farg: L.farg,
      '~figur': { axel: [...T.FIG.axel.H, ...T.FIG.axel.V].map(hel), overarm: hel(T.FIG.overarm), underarm: hel(T.FIG.underarm), huvudSkala: hel(T.FIG.huvudSkala), handskala: hel(T.FIG.handskala), balBredd: hel(T.FIG.balBredd) },
      '~lagen': lagen, '~vila': vila,
      kapslar: runda(U.tillbehorKapslar(tecknarVal(M, namn))),
    };
  }
  // Val som förvalen inte har: skägg på barn och tonåring, auto-färg på mörk hud, extrema kroppar.
  const EXTRA = {
    'barn-skägg': { alder: 'barn', skagg: 'skägg', kon: 'man', kropp: 'rund' },
    'tonåring-skägg': { alder: 'tonåring', skagg: 'skägg', kon: 'kvinna', kropp: 'kraftig', hud: 5 },
    'äldre-smal': { alder: 'äldre', kropp: 'smal', kon: 'neutral', hud: 5, harfarg: 'blond', skorFarg: 'svart' },
    'okända-val': { kon: 'x', kropp: 'x', alder: 'x', hud: 9, overdelFarg: 'x', harfarg: 'x' },
    kroppsmall: { kroppsmall: 'Tage', kon: 'man', kropp: 'rund' },
  };
  ut.extra = {};
  for (const [namn, u] of Object.entries(EXTRA)) {
    const L = U.los(u);
    ut.extra[namn] = { '~matt': Object.fromEntries(Object.entries(L.matt).map(([k, v]) => [k, hel(v)])), skala: L.skala, overdelNamn: L.overdelNamn, ansikte: runda(L.ansikte), '~kropp': Object.fromEntries(Object.entries(L.kropp).map(([k, v]) => [k, hel(v)])), farg: L.farg };
  }
  ut.autofarg = U.HUD.map((_, i) => U.autoFarg(i));
  // Slumpade tecknare: samma frö ska ge samma tecknare och samma mått.
  ut.slumpnycklar = Array.from({ length: 60 }, (_, i) => { const u = U.slumpa(1000 + i); return [U.tecknarNyckel(u), u.kon, u.kropp, u.skagg, u.glasogon ? 'glasögon' : '', u.skor, u.huvudbonad, u.kroppsmall].join('|'); });
  ut.slumpade = {};
  for (const fro of [1, 7, 42, 2024, 123456789, 4294967295]) {
    const u = U.slumpa(fro);
    ut.slumpade[fro] = { val: u, '~matt': Object.fromEntries(Object.entries(U.los(u).matt).map(([k, v]) => [k, hel(v)])), nyckel: U.tecknarNyckel(u) };
  }
  const slump = U.mulberry32(99);
  ut.slumpfoljd = Array.from({ length: 6 }, () => Math.round(slump() * 1e9));
  // Tal som glosor och arv mellan recept.
  ut.tal = Object.fromEntries([0, 7, 10, 13, 20, 21, 30, 45, 99, 100, 101, 110, 305, 999, 1000, 2024, 9999].map((n) => [n, M.Tal.talTillDelar(n)]));
  ut.arv = M.Arv.losUppArv({
    a: { ord: 'a', form: 'flat', start: { lage: 'neutral', flytt: [0, 0.1, 0] }, steg: [{ typ: 'håll' }], mun: { segment: ['öppen'] } },
    b: { arver: 'a', ord: 'b', form: 'pek', start: { lage: 'panna' } },
    c: { arver: 'b', steg: [{ typ: 'för', hall: 'fram' }], mun: null },
    d: { arver: 'saknas', ord: 'd' },
  });
  sattTecknare(M, 'standard');
  return ut;
}
// Viloposen för en hand (armbåge, handled, långfingertopp), som ritaren visar den.
function bildrutaVila(M, sida) {
  const T = M.Tecken;
  const tl = T.kompilera({ ord: '', form: 'flat', rikt: 'upp', vrid: 'fram', steg: [] });
  const p = T.poseVid(sida > 0 ? tl.H : tl.V, 0);
  const { E, W } = T.armbage(T.FIG.axel[sida > 0 ? 'H' : 'V'], p.W, sida, p.phi);
  const g = T.handGeom(W, p.d, p.n, sida, p.form);
  return [...E, ...W, ...g.fingrar[1].pts[3]].map(hel);
}

export const KONTROLLER = ['rackvidd', 'handled', 'fart', 'kollision', 'bild', 'kontaktfel'];
/** Kontrollens mått per tecken för grundfiguren: värsta värdet per kontroll och vilka fel den ger. */
export function byggKontroll(M) {
  sattTecknare(M, 'standard');
  const ut = {};
  const rad = (r) => {
    const k = M.Kontroll.kontrolleraTecken(r, { dt: 1 / 30 });
    return { '~varst': KONTROLLER.map((n) => (Number.isFinite(k[n].varst) ? hel(k[n].varst) : null)), fel: k.fel.map((f) => f.typ).sort() };
  };
  for (const id of Object.keys(M.recept).sort()) ut[id] = rad(M.recept[id]);
  for (const id of Object.keys(M.prov)) ut['prov:' + id] = rad(M.prov[id]);
  return ut;
}

/**
 * Tecknens och meningarnas uppgifter utöver rörelsen: glosa, synonymer, lexikon-id, variant,
 * kategori, nivå och granskningsstatus. Rörelsefacit är nycklat på id, så utan det här skulle
 * två tecken kunna byta glosa med varandra utan att något test märker det.
 */
export function byggData(M) {
  const omfang = las('data', 'omfang.json'), granskning = las('data', 'granskning.json').tecken;
  const kategori = {}, niva = {};
  for (const k of omfang.kategorier) for (const id of k.tecken) kategori[id] = k.id;
  for (const n of omfang.nivaer) for (const k of n.kategorier) niva[k] = n.niva;
  const ut = { tecken: {}, meningar: {}, bokstaver: {} };
  for (const id of Object.keys(M.recept).sort()) {
    const r = M.recept[id];
    ut.tecken[id] = { ord: r.ord, lex: r.lex, synonymer: r.synonymer || [], variant: r.variant || null, munKalla: r.munKalla || null,
      kategori: kategori[id] || null, niva: niva[kategori[id]] || null, granskning: granskning[id] ? granskning[id].status : null };
  }
  for (const m of M.meningar) ut.meningar[m.id] = { svenska: m.svenska, niva: m.niva, tecken: m.tecken };
  for (const [b, h] of Object.entries(M.alfabet.bokstaver)) ut.bokstaver[b] = { form: h.form, rikt: h.rikt, vrid: h.vrid, rorelse: h.rorelse ? h.rorelse.length : 0 };
  ut.omfang = { nivaer: omfang.nivaer };
  for (const k of omfang.kategorier) ut.omfang[`kategori ${k.ordning} ${k.id} (${k.namn})`] = k.tecken;
  return ut;
}

// ------------------------------------------------------------------ valideringen
/** Alla sätt att förstöra ett recept med en enda ändring: ta bort ett fält, ge det ett okänt eller
 *  orimligt värde eller fel typ, eller lägg till ett okänt fält. Ger [{ vad, recept }]. */
function trasigaVarianter(recept) {
  const ut = [];
  const ga = (nod, vag, satt) => {
    if (Array.isArray(nod)) {
      nod.forEach((x, i) => ga(x, `${vag}[${i}]`, (ny) => satt(nod.map((y, j) => (j === i ? ny : y)))));
      ut.push({ vad: `${vag} = []`, recept: satt([]) });
    } else if (nod && typeof nod === 'object') {
      for (const k of Object.keys(nod)) {
        const med = (ny) => satt(Object.assign({}, nod, { [k]: ny }));
        const utan = Object.assign({}, nod); delete utan[k];
        ut.push({ vad: `${vag}.${k} borta`, recept: satt(utan) });
        ga(nod[k], `${vag}.${k}`, med);
      }
      ut.push({ vad: `${vag}.hittepa`, recept: satt(Object.assign({}, nod, { hittepa: 1 })) });
    } else {
      const nya = typeof nod === 'string' ? ['¤', 7] : typeof nod === 'number' ? [-7, 60, 0, 'x'] : ['x'];
      for (const ny of nya) ut.push({ vad: `${vag} = ${JSON.stringify(ny)}`, recept: satt(ny) });
    }
  };
  ga(recept, '', (ny) => ny);
  return ut;
}

/**
 * Valideringens facit: varje provrecept förstörs på alla sätt (se trasigaVarianter) och felen
 * och varningarna räknas per meddelande. luckor är varianter som valideringen godkänner men
 * som motorn inte kan kompilera.
 */
export function byggValidering(M) {
  sattTecknare(M, 'standard');
  const antal = {}, luckor = [];
  let varianter = 0, godkanda = 0;
  const rakna = (text) => {
    const n = text.replace(/^x: /, '').replace(/\[\d+\]/g, '[#]');
    antal[n] = (antal[n] || 0) + 1;
  };
  for (const [id, r] of Object.entries(M.prov)) {
    for (const v of trasigaVarianter(r)) {
      varianter++;
      const { fel, varningar } = M.Validering.valideraReceptFull('x', v.recept);
      fel.forEach(rakna);
      varningar.forEach((w) => rakna('varning: ' + w));
      if (fel.length) continue;
      godkanda++;
      try { M.Tecken.kompilera(v.recept); } catch (e) { luckor.push(`${id}${v.vad}: ${e.message}`); }
    }
  }
  const meddelanden = Object.fromEntries(Object.keys(antal).sort().map((k) => [k, antal[k]]));
  // Gränsfall som förstörelsen ovan inte når: trösklar och format där nästan rätt ska skiljas från rätt.
  const grund = { ord: 'prov', form: 'flat', rikt: 'upp', vrid: 'fram' };
  const medSteg = (steg) => Object.assign({}, grund, { steg: [Object.assign({ typ: 'för', hall: 'fram', langd: 0.1 }, steg)] });
  const medLex = (lex) => Object.assign({}, grund, { lex, steg: [{ typ: 'håll', tid: 0.4 }] });
  const GRANSFALL = {
    'lex fyra siffror': medLex('1234'), 'lex fem siffror': medLex('12345'), 'lex sex siffror': medLex('123456'), 'lex som tal': medLex(12345),
    'rikt och vrid lika': medSteg({ rikt: 'fram', vrid: 'fram' }),
    'rikt och vrid motsatta': medSteg({ rikt: 'fram', vrid: 'in' }),
    'rikt och vrid 6 grader isär': medSteg({ rikt: [0.1, 0, 1], vrid: 'fram' }),
    'rikt och vrid 17 grader isär': medSteg({ rikt: [0.3, 0, 1], vrid: 'fram' }),
    'rikt och vrid 45 grader isär': medSteg({ rikt: ['fram', 'upp'], vrid: 'fram' }),
    'rikt och vrid vinkelräta': medSteg({ rikt: 'upp', vrid: 'fram' }),
  };
  const granser = {};
  for (const [namn, r] of Object.entries(GRANSFALL)) {
    const { fel, varningar } = M.Validering.valideraReceptFull('x', r);
    granser[namn] = [...fel, ...varningar.map((w) => 'varning: ' + w)];
  }
  return { summa: { varianter, godkanda }, luckor, granser, meddelanden };
}

// ------------------------------------------------------------------ ritaren (render3d utan WebGL)
let SCEN = null;
/** Laddar motor/render3d.js med three ur node_modules, en inspelande 2d-duk och en tom renderare. */
export async function laddaScen() {
  if (SCEN) return SCEN;
  laddaMotor();
  const threeUrl = pathToFileURL(path.join(ROT, 'node_modules', 'three', 'build', 'three.module.js')).href;
  const kalla = fs.readFileSync(path.join(ROT, 'motor', 'render3d.js'), 'utf8').replace('./vendor/three.module.min.js', threeUrl);
  const fil = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'facit-')), 'render3d.mjs');
  fs.writeFileSync(fil, kalla);
  // Duken spelar in alla 2d-anrop, så att det som ritas på munnen och ansiktet går att jämföra.
  const logg = [];
  const nyDuk = () => {
    const ctx = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : (...a) => { logg.push([String(k), ...a.filter((x) => typeof x === 'number')]); return { addColorStop() {} }; }),
      set: (o, k, v) => { o[k] = v; logg.push([String(k) + '=', v]); return true; },
    });
    return { width: 0, height: 0, getContext: () => ctx, addEventListener() {} };
  };
  globalThis.window = globalThis;
  globalThis.document = { createElement: nyDuk };
  const THREE = await import(threeUrl);
  const modul = await import(pathToFileURL(fil).href);
  fs.rmSync(path.dirname(fil), { recursive: true, force: true });
  const renderer = { render() {}, setPixelRatio() {}, setSize() {}, dispose() {} };
  const nyScen = (utseende) => new modul.TeckenScen(nyDuk(), { renderer, utseende, bredd: 360, hojd: 360 });
  SCEN = { THREE, modul, nyScen, logg };
  return SCEN;
}

/** Var varje del av figuren står efter visa(): armar, händer, fingrar, ansikte, huvud, bål och kamera. */
function scenRuta(THREE, s) {
  // En dels vridning som två riktningar (delens y- och z-axel), entydigt till skillnad från en kvaternion.
  const y = new THREE.Vector3(), z = new THREE.Vector3();
  const axlar = (o) => [...y.set(0, 1, 0).applyQuaternion(o.quaternion).toArray(), ...z.set(0, 0, 1).applyQuaternion(o.quaternion).toArray()];
  const arm = (h) => {
    const delar = [h.overarm, h.underarm, h.handled, h.veck, h.flata, ...h.finger.flat(), ...h.tum];
    return { '~plats': delar.flatMap((o) => o.position.toArray()).map(hel), '~vridning': delar.flatMap(axlar).map(hel), '~veck': hel(h.veck.scale.y), syns: h.grupp.visible };
  };
  const a = s.huvud.ansikte, hv = s.huvud.grupp, ov = s.kropp.ov, u = hv.userData;
  const stalle = (o) => (o ? [...o.position.toArray(), ...axlar(o)].map(hel) : null);
  return {
    H: arm(s.H), V: arm(s.Vh),
    '~bryn': a.bryn.flatMap((b) => [b.position.x, b.position.y, b.rotation.z]).map(hel),
    '~ogon': a.ogon.flatMap(([oga, , pupill]) => [oga.scale.y, pupill ? pupill.position.x : 0, pupill ? pupill.position.y : 0]).map(hel),
    ogonSyns: a.ogon.map(([, blank, pupill]) => [blank.visible, pupill ? pupill.visible : null]),
    '~huvud': stalle(hv), '~bal': stalle(ov), '~faste': stalle(s.huvud.fast),
    // K4: brättet, kepsens skärm och långt hår flyttas undan när handen är vid huvudet.
    '~undan': [u.bratte ? u.bratte.scale.x : 0, ...(u.skarm ? [u.skarm.position.y, u.skarm.position.z, u.skarm.rotation.x] : [0, 0, 0]), ...(u.harBak || []).map((g) => g.position.z)].map(hel),
    bratteSyns: u.bratte ? u.bratte.visible : null,
    mun: a.mun.nyckel,
    '~kamera': [...s.kamera.position.toArray(), ...s.kamera.getWorldDirection(new THREE.Vector3()).toArray(), s.kamera.zoom].map(hel),
  };
}

/** Den byggda figuren del för del: antal hörn, lådans mitt och storlek i världen, färg och om delen syns. */
function figurBild(THREE, s) {
  s.figur.updateMatrixWorld(true);
  const ut = { horn: [], '~lador': [], farger: [], syns: [] };
  const box = new THREE.Box3(), mitt = new THREE.Vector3(), stor = new THREE.Vector3();
  s.figur.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    box.getCenter(mitt); box.getSize(stor);
    const m = o.material;
    ut.horn.push(o.geometry.attributes.position.count);
    ut['~lador'].push(...[...mitt.toArray(), ...stor.toArray()].map(hel));
    ut.farger.push(m && m.color ? '#' + m.color.getHexString() : null);
    ut.syns.push(o.visible ? 1 : 0);
  });
  return ut;
}

// Sammanfattar en inspelad följd av 2d-anrop: antal per metod, summan av alla tal och de
// färger och andra texter som sattes (fillStyle, strokeStyle, lineCap …).
function ritBild(logg) {
  const antal = {}, texter = new Set();
  let summa = 0, i = 0;
  for (const [namn, ...varden] of logg) {
    antal[namn] = (antal[namn] || 0) + 1;
    // Vikten växlar med talets plats, så att två tal som ändras åt var sitt håll inte tar ut varandra.
    for (const x of varden) { if (typeof x === 'number') summa += x * (1 + 0.37 * (i++ % 7)); else if (typeof x === 'string') texter.add(x); }
  }
  return { antal, '~summa': hel(summa / 100), texter: [...texter].sort() };
}

const SCENFALL = [
  { nyckel: 'tva-stilla', prov: 'tva-stilla', tider: [0.3, 0.6, 0.9] },
  { nyckel: 'tva-stilla#spegel', prov: 'tva-stilla', tider: [0.5], val: { spegel: true } },
  { nyckel: 'kropp', prov: 'kropp', tider: [0.3, 0.5, 0.7] },
  { nyckel: 'kropp#spegel', prov: 'kropp', tider: [0.5], val: { spegel: true } },
  { nyckel: 'huvud-forlopp', prov: 'huvud-forlopp', tider: [0.3, 0.5, 0.7] },
  { nyckel: 'huvud-skaka#spegel', prov: 'huvud-skaka', tider: [0.45, 0.55], val: { spegel: true } },
  { nyckel: 'blick-hand', prov: 'blick-hand', tider: [0.4, 0.6] },
  { nyckel: 'blick#spegel', prov: 'blick', tider: [0.4, 0.6], val: { spegel: true } },
  { nyckel: 'bryn', prov: 'bryn', tider: [0.35, 0.5, 0.65] },
  { nyckel: 'mun', prov: 'mun', tider: [0.3, 0.5] },
  { nyckel: 'kansla-trott', prov: 'kansla-trott', tider: [0.5, 0.97] },
  { nyckel: 'for-spela', prov: 'for-spela', tider: [0.5] },
  { nyckel: 'cirkel#vy', prov: 'cirkel', tider: [0.5], val: { vy: 35, zoom: 1.4 } },
  { nyckel: 'cirkel#helfigur', prov: 'cirkel', tider: [0.5], val: { helfigur: true } },
  { nyckel: 'mun#baraMunnen', prov: 'mun', tider: [0.5], val: { baraMunnen: true } },
  { nyckel: 'mun#val', prov: 'mun', tider: [0.5], val: { sikte: [0.1, 0.2, 0], munAv: true, blinkLage: 0.5, bryn: 0.4, brynIhop: 0.3 } },
  // Huvudläget begränsas till 25° och 4 cm framåt; blicken till ögonvitan.
  { nyckel: 'hall#gränser', prov: 'hall', tider: [0.5], val: { huvudLage: { nick: 0.6, vrid: -0.5, luta: 0.3, fram: 0.1 }, blickLage: { x: 1.4, y: -0.6 }, kroppLage: { luta: 0.1, vrid: 0.2, axlar: 0.5 }, blinkLage: 0.95 } },
  { nyckel: 'huvud-forlopp#spegel', prov: 'huvud-forlopp', tider: [0.3, 0.6], val: { spegel: true } },
  { nyckel: 'huvud-forlopp@Tage', prov: 'huvud-forlopp', tecknare: 'Tage', tider: [0.3, 0.6] },
  { nyckel: 'tva-bada@Tage', prov: 'tva-bada', tecknare: 'Tage', tider: [0.5] },
  { nyckel: 'kontakt-ansikte@Olle#undan', prov: 'kontakt-ansikte', tecknare: 'Olle', tider: [0.5], val: { huvudUndan: { bratte: 0.6, skarm: 'upp', harBak: 0.02 } } },
  { nyckel: 'kontakt-ansikte@hatt#undan', prov: 'kontakt-ansikte', utseende: 'hatt', tider: [0.5], val: { huvudUndan: { bratte: 0.6, skarm: 'fram', harBak: 0.02 } } },
  { nyckel: 'kontakt-ansikte@hatt', prov: 'kontakt-ansikte', utseende: 'hatt', tider: [0.5] },
];
// Val som inget förval har: hatt, turban, pannband och barfota.
const EXTRAFIGURER = {
  hatt: { huvudbonad: 'hatt', har: 'långt', skor: 'barfota', huvudbonadFarg: 'grön' },
  turban: { huvudbonad: 'turban', kon: 'man', skagg: 'skägg', hud: 4, underdel: 'shorts' },
  pannband: { huvudbonad: 'pannband', har: 'hästsvans', kon: 'kvinna', alder: 'tonåring', underdel: 'kjol' },
};

/** Ritarens facit: figurerna del för del, scenen vid valda rutor och det som ritas på munnen. */
export async function byggScen(M) {
  const { THREE, nyScen, logg } = await laddaScen();
  const T = M.Tecken, U = M.Utseende, ut = { figurer: {}, rutor: {}, munnar: {}, ansikten: {} };
  const figurer = [...['standard', ...U.FORVAL.map((f) => f.namn)].map((namn) => [namn, tecknarVal(M, namn)]),
    ...Object.entries(EXTRAFIGURER).map(([namn, u]) => ['extra:' + namn, u]),
    ...[7, 2024].map((fro) => ['slump:' + fro, U.slumpa(fro)])];
  for (const [namn, u] of figurer) {
    logg.length = 0;
    const s = nyScen(u);
    ut.ansikten[namn] = ritBild(logg);
    s.visaVila();
    ut.figurer[namn] = figurBild(THREE, s);
    s.stang();
  }
  for (const f of SCENFALL) {
    const s = nyScen(f.utseende ? EXTRAFIGURER[f.utseende] : tecknarVal(M, f.tecknare || 'standard'));   // sätter också motorns figurmått
    const tl = T.kompilera(M.prov[f.prov]);
    ut.rutor[f.nyckel] = f.tider.map((andel) => { s.visa(tl, tl.total * andel, f.val || {}); return scenRuta(THREE, s); });
    s.stang();
  }
  const s = nyScen({});
  for (const namn of Object.keys(T.MUNFORM)) {
    logg.length = 0;
    s.visaPoser({ H: T.poseVid(T.kompilera(M.prov.hall).H, 0), V: T.poseVid(T.kompilera(M.prov.hall).V, 0) }, { mun: T.MUNFORM[namn] });
    ut.munnar[namn] = ritBild(logg);
  }
  s.stang();
  sattTecknare(M, 'standard');
  return ut;
}

// ------------------------------------------------------------------ jämförelse av tabellfixturer
/**
 * Jämför två JSON-värden och ger sökvägarna som avviker: ['~handformer.flat.H.leder[3]: facit 12, fick 15'].
 * Under en nyckel som börjar med ~ ligger avrundade mått (heltal i 0,1 mm): de får skilja en enhet.
 * Allt annat ska vara lika (flyttal inom en miljondel).
 */
export function jamforVarde(facit, fick, vag = '', ut = [], matt = false, max = 40) {
  if (ut.length >= max) return ut;
  const visa = (v) => { const s = JSON.stringify(v); return s === undefined ? 'inget' : s.length > 60 ? s.slice(0, 57) + '…' : s; };
  const objekt = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (Array.isArray(facit) && Array.isArray(fick)) {
    if (facit.length !== fick.length) ut.push(`${vag}: facit har ${facit.length} värden, fick ${fick.length}`);
    else facit.forEach((v, i) => jamforVarde(v, fick[i], `${vag}[${i}]`, ut, matt, max));
  } else if (objekt(facit) && objekt(fick)) {
    for (const k of new Set([...Object.keys(facit), ...Object.keys(fick)])) {
      const v = vag ? `${vag}.${k}` : k;
      if (!(k in facit)) ut.push(`${v}: finns inte i facit, fick ${visa(fick[k])}`);
      else if (!(k in fick)) ut.push(`${v}: facit ${visa(facit[k])}, saknas nu`);
      else jamforVarde(facit[k], fick[k], v, ut, matt || k.startsWith('~'), max);
    }
  } else if (typeof facit === 'number' && typeof fick === 'number') {
    if (!(Math.abs(facit - fick) <= (matt ? TOLERANS : 1e-6))) ut.push(`${vag}: facit ${facit}, fick ${fick}`);
  } else if (facit !== fick) {
    ut.push(`${vag}: facit ${visa(facit)}, fick ${visa(fick)}`);
  }
  return ut;
}

// ------------------------------------------------------------------ skriv och läs
const RUBRIK = {
  tecken: 'Rörelsefacit för alla tecken i data/tecken.json. Skrivs av npm run facit (verktyg/facit.mjs). Värdena är heltal i 0,1 mm.',
  prov: 'Rörelsefacit för provrecepten i test/fixtur/provrecept.json, kedjor och bokstavering. Skrivs av npm run facit.',
  meningar: 'Rörelsefacit för alla meningar i data/meningar.json. Skrivs av npm run facit.',
  motor: 'Motorns tabeller, handformernas geometri och tecknarnas mått. Skrivs av npm run facit.',
  kontroll: 'Kontrollens mått per tecken för grundfiguren: räckvidd, handled, fart, kollision, bild, kontaktfel och antal fel. Skrivs av npm run facit.',
  validering: 'Valideringens facit: varje provrecept förstört på alla sätt, med antal fel och varningar per meddelande. Skrivs av npm run facit.',
  scen: 'Ritarens facit: figurerna del för del, scenen vid valda bildrutor och det som ritas på munnen. Skrivs av npm run facit.',
  data: 'Tecknens och meningarnas uppgifter utöver rörelsen: glosa, synonymer, lexikon-id, variant, kategori, nivå och granskning. Skrivs av npm run facit.',
};
/** En post per rad, så att git visar vilka tecken en ändring rör. */
function somText(namn, obj, djup = 1) {
  const rader = [`"_": ${JSON.stringify(RUBRIK[namn])}`];
  const lagg = (o, d, prefix) => {
    for (const [k, v] of Object.entries(o)) {
      if (d > 1 && v && typeof v === 'object' && !Array.isArray(v)) lagg(v, d - 1, `${prefix}${k}/`);
      else rader.push(`${JSON.stringify(prefix + k)}: ${JSON.stringify(v)}`);
    }
  };
  lagg(obj, djup, '');
  return '{\n' + rader.join(',\n') + '\n}\n';
}
/** Läser en fixtur. Tvåledade nycklar ('handformer/flat') blir nästlade objekt igen. */
export function lasFacit(namn) {
  const platt = JSON.parse(fs.readFileSync(filFor(namn), 'utf8'));
  delete platt._;
  if (!DJUP[namn] || DJUP[namn] === 1) return platt;
  const ut = {};
  for (const [k, v] of Object.entries(platt)) {
    const i = k.indexOf('/');
    if (i < 0) { ut[k] = v; continue; }
    (ut[k.slice(0, i)] = ut[k.slice(0, i)] || {})[k.slice(i + 1)] = v;
  }
  return ut;
}
const DJUP = { tecken: 1, prov: 1, meningar: 1, motor: 2, kontroll: 1, validering: 2, scen: 2, data: 2 };

/** Bygger alla fixturer ur motorn som den är nu. */
export async function byggAllt(M = laddaMotor()) {
  const ut = {};
  for (const namn of ['tecken', 'prov', 'meningar']) {
    ut[namn] = {};
    for (const f of FALL[namn](M)) ut[namn][f.nyckel] = packa(spelaFall(M, f));
  }
  ut.motor = byggMotor(M);
  ut.kontroll = byggKontroll(M);
  ut.validering = byggValidering(M);
  ut.scen = await byggScen(M);
  ut.data = byggData(M);
  return ut;
}

async function main() {
  const kolla = process.argv.includes('--kolla');
  const nytt = await byggAllt();
  let andrat = 0;
  for (const namn of FILER) {
    const text = somText(namn, nytt[namn], DJUP[namn]);
    const fore = fs.existsSync(filFor(namn)) ? fs.readFileSync(filFor(namn), 'utf8') : null;
    if (fore === text) { console.log(`${namn}: oförändrad`); continue; }
    andrat++;
    const f = fore ? JSON.parse(fore) : {}, n = JSON.parse(text);
    const poster = [...new Set([...Object.keys(f), ...Object.keys(n)])].filter((k) => JSON.stringify(f[k]) !== JSON.stringify(n[k]));
    console.log(`${namn}: ${fore ? poster.length + ' poster ändrade' : 'ny'}${poster.length && fore ? ' (' + poster.slice(0, 10).join(', ') + (poster.length > 10 ? ' …' : '') + ')' : ''}`);
    if (!kolla) { fs.mkdirSync(MAPP, { recursive: true }); fs.writeFileSync(filFor(namn), text); }
  }
  if (kolla && andrat) { console.error('Facit stämmer inte med motorn.'); process.exit(1); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
