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
// urval skriver en CSV (semikolon) med käll-, licens- och datumrader överst och en rad
// per använt ord: id;ord;formbeskrivning. Datumet är som standard dagens datum.
// Utan --csv används sökvägen i miljövariabeln LEXIKON_CSV.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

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
// Överst kommer kommentarsrader med källa, licens och hämtdatum, sedan rubrikraden
// och en rad per träff. Returnerar texten.
export function urvalCsv(traffar, { hamtad = idag() } = {}) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(hamtad) ? new Date(hamtad + 'T00:00:00Z') : null;
  const giltigt = d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === hamtad;
  if (!giltigt) throw new Error(`Ogiltigt datum: ${hamtad} (ange ÅÅÅÅ-MM-DD)`);
  const rader = [
    '# Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se)',
    '# Licens: CC BY-NC-SA 4.0, maskinellt omvandlat, ogranskade utkast',
    `# Hämtad: ${hamtad}`,
    'id;ord;formbeskrivning',
    ...traffar.map((t) => [t.id, t.ord, t.formbeskrivning].map(csvFalt).join(';')),
  ];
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
  const { traffar, saknas } = utdrag(rader, ordlista.split(','));
  if (kommando === 'urval') {
    let text;
    try {
      text = urvalCsv(traffar, { hamtad: flagga(resten, '--datum') ?? idag() });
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
  if (saknas.length > 0) console.log(`Saknas: ${saknas.join(', ')}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = huvud(process.argv.slice(2));
}
