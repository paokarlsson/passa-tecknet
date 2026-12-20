// Lexikonläsare (B23): läser en CSV-dump av Svenskt teckenspråkslexikon och gör utdrag.
// Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se),
// CC BY-NC-SA 4.0. Dumpen (lexicon-data.csv) checkas aldrig in; bara använda rader
// hamnar i data/lexikon/. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.
//
// Dumpens format: ingen rubrikrad, fält inom citattecken med komma mellan.
//   kolumn 1      id (femsiffrigt)
//   kolumn 2      transkription (privata Unicode-tecken)
//   kolumn 3      grundord
//   kolumn 4–13   fler ord och böjningsformer
//   kolumn 14     ämne
//   kolumn 15     formbeskrivning
//   kolumn 16–19  övrigt
//
// Användning:
//   node verktyg/lexikon.mjs utdrag hej,tack,kaffe [--csv SÖKVÄG]
//   node verktyg/lexikon.mjs urval hej,tack,kaffe [--csv SÖKVÄG] --ut UTFIL [--datum ÅÅÅÅ-MM-DD]
//   node verktyg/lexikon.mjs urval pilot --csv SÖKVÄG --ut data/lexikon/urval.csv
// Ordlistan 'pilot' betyder RECEPTORD + igen, förlåt + PILOTORD (utan dubbletter).
// urval skriver en CSV (semikolon) med käll-, licens-, datum- och variantrader överst
// och en rad per använt ord: id;ord;regel;varianter;formbeskrivning. Saknade ord står
// i raden '# Saknas:' och på stderr. Datumet är som standard dagens datum.
// Utan --csv används sökvägen i miljövariabeln LEXIKON_CSV.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

// Orden i de 6 recepten i data/tecken.json.
export const RECEPTORD = Object.freeze(['hej', 'tack', 'bil', 'äta', 'dricka', 'kaffe']);
// Pilotens ord (E3) för räddning och samtal: vanliga ord för att klara ett första samtal.
export const PILOTORD = Object.freeze([
  'hej', 'tack', 'förlåt', 'igen', 'ja', 'nej', 'hjälp', 'förstå', 'inte', 'långsam',
  'vad', 'namn', 'döv', 'hörande', 'teckenspråk', 'bra', 'varsågod', 'hejdå', 'vem', 'var',
]);
// Hela pilotens ordlista: receptorden, igen och förlåt, sedan pilotorden, utan dubbletter.
export const PILOTLISTA = Object.freeze([...new Set([...RECEPTORD, 'igen', 'förlåt', ...PILOTORD])]);

// Variantval (A8): har ordet flera träffar väljs den första (grundordet först) med
// regeln tydlig-3d. Teamets val, ogranskat, kan ändras av produktägaren.
export const VARIANTREGEL = 'tydlig-3d';
const VARIANTRAD = '# Variantval: teamets val 2026-12-20 enligt docs/varianter.md, ogranskat, kan ändras av produktägaren';

const ORDKOLUMNER = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; // 0-baserat: kolumn 3–13
const AMNE = 13;
const FORMBESKRIVNING = 14;

// Delar upp CSV-text i rader av fält. Hanterar citattecken, "" inuti citat,
// komma och radbrytning inuti citat. Hoppar över tomma rader och rader som
// börjar med '#' (kommentarer), men inte '#' inne i ett citerat fält.
export function lasCsv(text) {
  const rader = [];
  let rad = [];
  let falt = '';
  let iCitat = false;
  let radStart = true;
  let kommentar = false;
  const n = text.length;
  const avslutaRad = () => {
    rad.push(falt);
    if (!(rad.length === 1 && rad[0] === '')) rader.push(rad);
    rad = [];
    falt = '';
    radStart = true;
  };
  for (let i = 0; i < n; i++) {
    const c = text[i];
    if (kommentar) {
      if (c === '\n') { kommentar = false; radStart = true; }
      continue;
    }
    if (iCitat) {
      if (c === '"') {
        if (text[i + 1] === '"') { falt += '"'; i++; } else iCitat = false;
      } else falt += c;
      continue;
    }
    if (radStart) {
      radStart = false;
      if (c === '#') { kommentar = true; continue; }
      if (c === '\uFEFF') { radStart = true; continue; }
    }
    if (c === '"') iCitat = true;
    else if (c === ',') { rad.push(falt); falt = ''; }
    else if (c === '\n') avslutaRad();
    else if (c === '\r') { /* CRLF: hoppa över */ }
    else falt += c;
  }
  if (falt !== '' || rad.length > 0) avslutaRad();
  return rader;
}

const normal = (s) => String(s).trim().toLocaleLowerCase('sv');

// Dumpen skiljer flera värden i ett fält med gruppseparatorn U+001D
// (t.ex. ämnena "Hälsningsfras" och "Interjektion"). Vi gör om dem till "; ".
const varden = (s) => String(s ?? '').split('\u001D').map((v) => v.trim()).filter((v) => v !== '').join('; ');

function post(rad, ord) {
  return {
    ord,
    id: rad[0],
    transkription: rad[1] ?? '',
    formbeskrivning: varden(rad[FORMBESKRIVNING]),
    amne: varden(rad[AMNE]),
  };
}

// Söker upp orden i lexikonraderna. Matchar grundordet och alla ordkolumner utan
// hänsyn till stora och små bokstäver. Ger en träff per ord: en rad där ordet är
// grundord går före en där det bara är böjningsform, annars gäller filordningen.
// Övriga träffar ligger i varianter (id-lista). Variantval enligt A8 görs senare.
// Returnerar { traffar: [{ ord, id, transkription, formbeskrivning, amne, varianter }], saknas: [ord] }.
export function utdrag(rader, ord) {
  const sokta = ord.map((o) => normal(o)).filter((o) => o !== '');
  const grund = new Map();
  const ovriga = new Map();
  for (const o of sokta) { grund.set(o, []); ovriga.set(o, []); }
  for (const rad of rader) {
    const g = normal(rad[2] ?? '');
    if (grund.has(g)) { grund.get(g).push(rad); continue; }
    for (const k of ORDKOLUMNER.slice(1)) {
      const v = normal(rad[k] ?? '');
      if (v !== '' && ovriga.has(v)) { ovriga.get(v).push(rad); break; }
    }
  }
  const traffar = [];
  const saknas = [];
  for (const o of sokta) {
    const alla = [...grund.get(o), ...ovriga.get(o)];
    if (alla.length === 0) { saknas.push(o); continue; }
    traffar.push({ ...post(alla[0], o), varianter: alla.slice(1).map((r) => r[0]) });
  }
  return { traffar, saknas };
}

// Täckning (B39): andelen tecken där varje symbol i transkriptionen har en rad i
// symboltabellen (data/lexikon/symboler.json) som inte är en lucka. Bara lexikonets egna
// symboler (U+10C900 och uppåt) räknas; tecken utan sådana symboler (t.ex. bokstaverade,
// där transkriptionen börjar med '#') räknas inte alls. tecken är en lista med
// transkriptioner (strängar) eller poster med fältet transkription; dumpens rader
// (fältlistor) går också, då är transkriptionen fält 2. Ren funktion.
// Returnerar { antal, tackta, andel, saknas } där andel är 0–1 och saknas är en lista
// [kod, antal tecken] för symboler utan rad (eller med lucka), vanligast först.
export const FORSTA_SYMBOL = 0x10C900;
export function tackning(tecken, symboler) {
  const ok = new Set((symboler?.rader ?? []).filter((r) => r.token && !('lucka' in r)).map((r) => r.kod));
  let antal = 0;
  let tackta = 0;
  const saknade = new Map();
  for (const t of tecken ?? []) {
    const text = String((Array.isArray(t) ? t[1] : typeof t === 'string' ? t : t?.transkription) ?? '');
    if (text.startsWith('#')) continue;
    const koder = [...text].map((c) => c.codePointAt(0)).filter((cp) => cp >= FORSTA_SYMBOL)
      .map((cp) => 'U+' + cp.toString(16).toUpperCase());
    if (koder.length === 0) continue;
    antal++;
    const fattas = [...new Set(koder.filter((k) => !ok.has(k)))];
    if (fattas.length === 0) tackta++;
    for (const k of fattas) saknade.set(k, (saknade.get(k) ?? 0) + 1);
  }
  const saknas = [...saknade].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  return { antal, tackta, andel: antal > 0 ? tackta / antal : 0, saknas };
}

// Texten som npm run tecken skriver, t.ex. 'Täckning: 9212 av 19297 (47,7 %)'.
export function tackningsrad({ antal, tackta, andel }) {
  return `Täckning: ${tackta} av ${antal} (${(andel * 100).toFixed(1).replace('.', ',')} %)`;
}

export function lasFil(sokvag) {
  return lasCsv(readFileSync(sokvag, 'utf8'));
}

// Citerar ett fält om det innehåller semikolon, citattecken eller radbrytning.
function csvFalt(v) {
  const s = String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const idag = () => new Date().toISOString().slice(0, 10);

// Gör urvalsfilen (data/lexikon/urval.csv) av träffarna från utdrag().
// Överst kommer kommentarsrader med källa, licens, hämtdatum, variantval och saknade
// ord, sedan rubrikraden och en rad per ord (högst en rad per ord). regel är '-' när
// ordet bara har en träff, annars VARIANTREGEL; varianter är de övriga id:na.
// Returnerar texten.
export function urvalCsv(traffar, { hamtad = idag(), saknas = [] } = {}) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(hamtad) ? new Date(hamtad + 'T00:00:00Z') : null;
  const giltigt = d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === hamtad;
  if (!giltigt) throw new Error(`Ogiltigt datum: ${hamtad} (ange ÅÅÅÅ-MM-DD)`);
  const rader = [
    '# Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se)',
    '# Licens: CC BY-NC-SA 4.0, maskinellt omvandlat, ogranskade utkast',
    `# Hämtad: ${hamtad}`,
    VARIANTRAD,
  ];
  if (saknas.length > 0) rader.push(`# Saknas: ${saknas.join(', ')}`);
  rader.push('id;ord;regel;varianter;formbeskrivning');
  const sedda = new Set();
  for (const t of traffar) {
    const o = normal(t.ord);
    if (sedda.has(o)) continue;
    sedda.add(o);
    const varianter = t.varianter ?? [];
    const regel = varianter.length > 0 ? VARIANTREGEL : '-';
    rader.push([t.id, t.ord, regel, varianter.join(','), t.formbeskrivning].map(csvFalt).join(';'));
  }
  return rader.join('\n') + '\n';
}

const ANVANDNING = 'Användning: node verktyg/lexikon.mjs utdrag ord1,ord2 [--csv SÖKVÄG]\n' +
  '       node verktyg/lexikon.mjs urval ord1,ord2 [--csv SÖKVÄG] --ut UTFIL [--datum ÅÅÅÅ-MM-DD]';

function flagga(resten, namn) {
  const i = resten.indexOf(namn);
  return i >= 0 ? resten[i + 1] : undefined;
}

function huvud(argv) {
  const [kommando, ordlista, ...resten] = argv;
  if (!['utdrag', 'urval'].includes(kommando) || !ordlista) {
    console.error(ANVANDNING);
    return 1;
  }
  const sokvag = flagga(resten, '--csv') ?? process.env.LEXIKON_CSV;
  if (!sokvag) {
    console.error('Fel: ange --csv SÖKVÄG eller miljövariabeln LEXIKON_CSV.');
    return 1;
  }
  const utfil = flagga(resten, '--ut');
  if (kommando === 'urval' && !utfil) {
    console.error('Fel: urval kräver --ut UTFIL.\n' + ANVANDNING);
    return 1;
  }
  let rader;
  try {
    rader = lasFil(resolve(sokvag));
  } catch (e) {
    console.error(`Fel: kunde inte läsa ${sokvag}: ${e.message}`);
    return 1;
  }
  const ord = ordlista === 'pilot' ? [...PILOTLISTA] : ordlista.split(',');
  const { traffar, saknas } = utdrag(rader, [...new Set(ord.map(normal))]);
  if (kommando === 'urval') {
    let text;
    try {
      text = urvalCsv(traffar, { hamtad: flagga(resten, '--datum') ?? idag(), saknas });
    } catch (e) {
      console.error(`Fel: ${e.message}`);
      return 1;
    }
    const ut = resolve(utfil);
    mkdirSync(dirname(ut), { recursive: true });
    writeFileSync(ut, text);
    console.log(`Skrev ${traffar.length} ord till ${utfil}`);
  } else {
    for (const t of traffar) console.log(`${t.id}\t${t.ord}\t${t.formbeskrivning}`);
  }
  if (saknas.length > 0) {
    if (kommando === 'urval') console.error(`Saknas: ${saknas.join(', ')}`);
    else console.log(`Saknas: ${saknas.join(', ')}`);
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = huvud(process.argv.slice(2));
}
